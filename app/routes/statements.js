const Boom = require('@hapi/boom')
const { downloadStatement, getStatementResults, sendRequestsLog } = require('../statements')
const { getSearchFilters } = require('../statements/search-criteria')
const { getStatementSchemes, redirectWithFilters } = require('../helpers')
const schema = require('./schemas/download-statements')

const { applicationAdmin, statementViewer } = require('../auth/permissions')
const { GET, POST } = require('../constants/api-methods')
const { DEFAULT_PER_PAGE } = require('../constants/default-pagination-values')
const { BAD_REQUEST, FORBIDDEN, NOT_FOUND } = require('../constants/http-status-codes')
const { STATEMENT_PATHS } = require('../constants/paths')
const { STATEMENT_REQUEST_TYPES } = require('../constants/statement-request-types')
const { STATEMENT_VIEWS } = require('../constants/views')

const AUTH_SCOPE = { scope: [applicationAdmin, statementViewer] }

const getUsername = (request) => {
  const account = request.auth?.credentials?.account
  return account?.name || account?.username || account?.email
}

const isNotFound = err => err.statusCode === NOT_FOUND || err.code === 'BlobNotFound'

module.exports = [
  {
    method: GET,
    path: STATEMENT_PATHS.DOWNLOAD_STATEMENTS,
    options: {
      auth: AUTH_SCOPE,
      handler: async (_request, h) => {
        const schemes = await getStatementSchemes()
        return h.view(STATEMENT_VIEWS.DOWNLOAD_STATEMENTS, { schemes })
      }
    }
  },
  {
    method: POST,
    path: STATEMENT_PATHS.DOWNLOAD_STATEMENTS,
    options: {
      auth: AUTH_SCOPE,
      validate: {
        payload: schema,
        failAction: async (request, h, error) => {
          const schemes = await getStatementSchemes()
          return h
            .view(STATEMENT_VIEWS.DOWNLOAD_STATEMENTS, {
              schemes,
              ...getSearchFilters(request.payload),
              errors: error
            })
            .code(BAD_REQUEST)
            .takeover()
        }
      },
      handler: (request, h) => {
        return redirectWithFilters(h, STATEMENT_PATHS.STATEMENT_RESULTS, DEFAULT_PER_PAGE, getSearchFilters(request.payload))
      }
    }
  },
  {
    method: GET,
    path: STATEMENT_PATHS.STATEMENT_RESULTS,
    options: {
      auth: AUTH_SCOPE,
      validate: {
        query: schema,
        failAction: (request, h, error) => {
          return h
            .view(STATEMENT_VIEWS.STATEMENT_RESULTS, {
              ...getSearchFilters(request.query),
              errors: error
            })
            .code(BAD_REQUEST)
            .takeover()
        }
      },
      handler: async (request, h) => {
        const viewModel = await getStatementResults(request.query, getUsername(request))
        return h.view(STATEMENT_VIEWS.STATEMENT_RESULTS, viewModel)
      }
    }
  },
  {
    method: GET,
    path: STATEMENT_PATHS.DOWNLOAD_STATEMENT_FILE,
    options: {
      auth: AUTH_SCOPE,
      handler: async (request, h) => {
        const { filename } = request.params

        try {
          await sendRequestsLog({
            username: getUsername(request),
            searchTerms: { filename },
            type: STATEMENT_REQUEST_TYPES.DOWNLOAD,
            timestamp: new Date().toISOString()
          })

          const download = await downloadStatement(filename)
          return h.response(download.readableStreamBody)
            .type('application/pdf')
            .header('Content-Disposition', `attachment; filename="${filename}"`)
        } catch (err) {
          if (isNotFound(err)) {
            throw Boom.notFound(`Statement ${filename} not found`)
          }
          if (err.statusCode === FORBIDDEN) {
            throw Boom.forbidden('Access to the statement was denied')
          }
          console.error(`Error downloading statement ${filename}:`, err)
          throw Boom.internal('Unable to download the statement')
        }
      }
    }
  }
]
