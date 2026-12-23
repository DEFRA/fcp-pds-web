const Boom = require('@hapi/boom')
const Path = require('node:path')
const { getStatusReportResults, getStatusReportTypeItems } = require('../statements')
const { getStatusReport } = require('../storage')

const { GET } = require('../constants/api-methods')
const { STATEMENT_PATHS } = require('../constants/paths')
const { applicationAdmin, statementViewer } = require('../auth/permissions')
const { NO_STATUS_REPORT_FILENAME_ERROR, NO_STATUS_REPORT_SCHEME_ERROR } = require('../constants/validation-errors')
const { STATEMENT_VIEWS } = require('../constants/views')

const AUTH_SCOPE = { scope: [applicationAdmin, statementViewer] }
const DEFAULT_SCHEME_NAME = 'Selected scheme'

const getRequiredFileName = (request) => {
  const fullPath = request.query['file-name']
  if (!fullPath) {
    throw Boom.badRequest(NO_STATUS_REPORT_FILENAME_ERROR)
  }
  return fullPath
}

module.exports = [
  {
    method: GET,
    path: STATEMENT_PATHS.STATUS_REPORT,
    options: {
      auth: AUTH_SCOPE,
      handler: (_request, h) => h.view(STATEMENT_VIEWS.STATUS_REPORT, { reportTypeItems: getStatusReportTypeItems() })
    }
  },
  {
    method: GET,
    path: STATEMENT_PATHS.STATUS_REPORT_SEARCH,
    options: {
      auth: AUTH_SCOPE,
      handler: async (request, h) => {
        const { 'select-type': type } = request.query

        if (!type) {
          throw Boom.badRequest(NO_STATUS_REPORT_SCHEME_ERROR)
        }

        return h.view(STATEMENT_VIEWS.STATUS_REPORT_RESULTS, await getStatusReportResults(type))
      }
    }
  },
  {
    method: GET,
    path: STATEMENT_PATHS.STATUS_REPORT_DOWNLOAD_PREPARE,
    options: {
      auth: AUTH_SCOPE,
      handler: (request, h) => {
        const fullPath = getRequiredFileName(request)

        return h.view(STATEMENT_VIEWS.STATUS_REPORT_DOWNLOAD, {
          filename: Path.basename(fullPath),
          schemeName: request.query.scheme || DEFAULT_SCHEME_NAME,
          downloadUrl: `${STATEMENT_PATHS.STATUS_REPORT_DOWNLOAD}?file-name=${encodeURIComponent(fullPath)}`,
          startNewSearchUrl: STATEMENT_PATHS.STATUS_REPORT
        })
      }
    }
  },
  {
    method: GET,
    path: STATEMENT_PATHS.STATUS_REPORT_DOWNLOAD,
    options: {
      auth: AUTH_SCOPE,
      handler: async (request, h) => {
        const fullPath = getRequiredFileName(request)
        const filename = Path.basename(fullPath)

        try {
          const response = await getStatusReport(fullPath)

          if (!response) {
            return h.view(STATEMENT_VIEWS.PAYMENT_REPORT_UNAVAILABLE)
          }

          return h.response(response.readableStreamBody)
            .type('text/csv')
            .header('Connection', 'keep-alive')
            .header('Cache-Control', 'no-cache')
            .header('Content-Disposition', `attachment;filename=${filename}`)
        } catch (error) {
          console.error('Error handling stream response:', error)
          return h.view(STATEMENT_VIEWS.PAYMENT_REPORT_UNAVAILABLE)
        }
      }
    }
  }
]
