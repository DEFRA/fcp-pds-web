const { getSchemeNames } = require('ffc-pay-schemes')
const Joi = require('joi')
const config = require('../../config')
const schema = require('../schemas/request-editor/capture-by-frn-or-scheme')
const ViewModel = require('../models/search-combined')
const { getDebts, deleteDebt, mapExtract } = require('../../request-editor/debt')
const { convertToCSV, parsePaginationParams, redirectWithFilters, withPagination } = require('../../helpers')
const { REQUEST_EDITOR_PATHS } = require('../../constants/paths')
const { REQUEST_EDITOR_VIEWS } = require('../../constants/views')
const { GET, POST } = require('../../constants/api-methods')
const { applicationAdmin, debtDataViewer } = require('../../auth/permissions')
const { DEFAULT_PAGE, DEFAULT_PER_PAGE } = require('../../constants/default-pagination-values')
const { BAD_REQUEST } = require('../../constants/http-status-codes')

const options = Object.values(getSchemeNames())
const frnSearchLabelText = 'FRN (Firm Reference Number)'
const schemeSearchLabelText = 'Scheme'

const buildCaptureViewData = withPagination(async ({ page, perPage, frn, scheme }) => {
  const result = await getDebts({
    includeAttached: true,
    page,
    pageSize: perPage,
    usePagination: true,
    frn,
    scheme
  })
  return { data: result.rows, count: result.count }
})

module.exports = [{
  method: GET,
  path: REQUEST_EDITOR_PATHS.CAPTURE,
  options: {
    auth: { scope: [applicationAdmin, debtDataViewer] },
    handler: async (request, h) => {
      const { page, perPage } = parsePaginationParams(request.query, DEFAULT_PER_PAGE)
      const { frn, scheme } = request.query

      const { data: captureData, count, totalPages, paginationItems } = await buildCaptureViewData({ page, perPage, frn, scheme })

      return h.view(REQUEST_EDITOR_VIEWS.CAPTURE, {
        captureData,
        count,
        page,
        perPage,
        totalPages,
        paginationItems,
        frn,
        scheme,
        debtAdded: request.query?.debtAdded,
        debtDeleted: request.query?.debtDeleted,
        ...new ViewModel(
          {
            id: 'user-search-frn',
            labelText: frnSearchLabelText,
            value: frn
          },
          {
            labelText: schemeSearchLabelText,
            options,
            value: scheme
          }
        )
      })
    }
  }
},
{
  method: POST,
  path: REQUEST_EDITOR_PATHS.CAPTURE,
  options: {
    auth: { scope: [applicationAdmin, debtDataViewer] },
    validate: {
      payload: schema,
      failAction: async (request, h, error) => {
        const { data: captureData, count, totalPages, paginationItems } = await buildCaptureViewData({
          page: DEFAULT_PAGE,
          perPage: DEFAULT_PER_PAGE
        })

        const frnError = error.details.find(e => e.context.key === 'frn')
        const schemeError = error.details.find(e => e.context.key === 'scheme')
        const generalMessage = frnError?.message || schemeError?.message || ''

        return h.view(REQUEST_EDITOR_VIEWS.CAPTURE, {
          captureData,
          count,
          totalPages,
          paginationItems,
          page: DEFAULT_PAGE,
          perPage: DEFAULT_PER_PAGE,
          frn: request.payload.frn,
          scheme: request.payload.scheme,
          errors: error.details,
          ...new ViewModel(
            { labelText: frnSearchLabelText, value: request.payload.frn, error: frnError },
            { labelText: schemeSearchLabelText, options, value: request.payload.scheme, error: schemeError },
            { message: generalMessage }
          )
        }).code(BAD_REQUEST).takeover()
      }
    },
    handler: async (request, h) => redirectWithFilters(h, REQUEST_EDITOR_PATHS.CAPTURE, DEFAULT_PER_PAGE, request.payload)
  }
},
{
  method: POST,
  path: REQUEST_EDITOR_PATHS.CAPTURE_DELETE_CONFIRM,
  options: {
    auth: { scope: [applicationAdmin, debtDataViewer] },
    handler: async (request, h) => {
      const { debtdataid, frn, scheme } = request.payload
      return h.view(REQUEST_EDITOR_VIEWS.CAPTURE_DELETE_CONFIRM, { debtdataid, frn, scheme })
    }
  }
},
{
  method: POST,
  path: REQUEST_EDITOR_PATHS.CAPTURE_DELETE,
  options: {
    auth: { scope: [applicationAdmin, debtDataViewer] },
    validate: {
      payload: Joi.object({
        debtDataId: Joi.number().integer().required()
      }),
      failAction: async (_request, h, error) => {
        const { data: captureData, count, totalPages, paginationItems } = await buildCaptureViewData({
          page: DEFAULT_PAGE,
          perPage: DEFAULT_PER_PAGE
        })

        const generalMessage = error.details?.[0]?.message || 'Unable to delete dataset'

        return h.view(REQUEST_EDITOR_VIEWS.CAPTURE, {
          totalPages,
          captureData,
          count,
          paginationItems,
          page: DEFAULT_PAGE,
          perPage: DEFAULT_PER_PAGE,
          ...new ViewModel(
            { labelText: frnSearchLabelText },
            { labelText: schemeSearchLabelText, options },
            { message: generalMessage }
          )
        }).code(BAD_REQUEST).takeover()
      }
    },
    handler: async (request, h) => {
      await deleteDebt(request.payload.debtDataId)
      return h.redirect(`${REQUEST_EDITOR_PATHS.CAPTURE}?debtDeleted=true`)
    }
  }
}, {
  method: GET,
  path: REQUEST_EDITOR_PATHS.CAPTURE_EXTRACT,
  options: {
    auth: { scope: [applicationAdmin, debtDataViewer] },
    handler: async (_request, h) => {
      const result = await getDebts({
        includeAttached: true,
        page: DEFAULT_PAGE,
        pageSize: DEFAULT_PER_PAGE,
        usePagination: false
      })

      if (result.rows) {
        const extractData = mapExtract(result.rows)
        const res = convertToCSV(extractData)
        if (res) {
          // Ensure that the £ symbol is properly encoded in UTF-8
          const utf8BOM = '\uFEFF'
          const csvContent = utf8BOM + res
          return h.response(csvContent)
            .type('text/csv; charset=utf-8')
            .header('Connection', 'keep-alive')
            .header('Cache-Control', 'no-cache')
            .header('Content-Disposition', `attachment;filename=${config.debtsReportName}`)
        }
      }
      return h.view(REQUEST_EDITOR_VIEWS.DEBTS_REPORT_UNAVAILABLE)
    }
  }
}]
