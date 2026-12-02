const ViewModel = require('../models/search')
const schema = require('../schemas/request-editor/enrich')
const { getPaymentRequest } = require('../../request-editor/payment-request')
const { parsePaginationParams, withPagination, redirectWithFilters } = require('../../helpers')
const { REQUEST_EDITOR_PATHS } = require('../../constants/paths')
const { REQUEST_EDITOR_VIEWS } = require('../../constants/views')
const { DEFAULT_PAGE, DEFAULT_PER_PAGE } = require('../../constants/default-pagination-values')
const { applicationAdmin, debtDataViewer } = require('../../auth/permissions')
const { BAD_REQUEST } = require('../../constants/http-status-codes')
const { GET, POST } = require('../../constants/api-methods')

const viewModelDetails = { labelText: 'FRN (Firm Reference Number)' }

const buildEnrichViewData = withPagination(async ({ page, perPage, frn }) => {
  const result = await getPaymentRequest(page, perPage, true, frn)
  return { data: result.rows, count: result.count }
})

module.exports = [{
  method: GET,
  path: REQUEST_EDITOR_PATHS.ENRICH,
  options: {
    auth: { scope: [applicationAdmin, debtDataViewer] },
    handler: async (request, h) => {
      const { page, perPage } = parsePaginationParams(request.query, DEFAULT_PER_PAGE)
      const { frn } = request.query
      const { data: enrichData, count, totalPages, paginationItems } = await buildEnrichViewData({ page, perPage, frn })
      return h.view(REQUEST_EDITOR_VIEWS.ENRICH, {
        enrichData,
        count,
        page,
        perPage,
        totalPages,
        paginationItems,
        frn,
        debtAdded: request.query?.debtAdded,
        ...new ViewModel({ ...viewModelDetails, value: frn })
      })
    }
  }
},
{
  method: POST,
  path: REQUEST_EDITOR_PATHS.ENRICH,
  options: {
    auth: { scope: [applicationAdmin, debtDataViewer] },
    validate: {
      payload: schema,
      failAction: async (request, h, error) => {
        const { data: enrichData, count, totalPages, paginationItems } = await buildEnrichViewData({
          page: DEFAULT_PAGE,
          perPage: DEFAULT_PER_PAGE
        })
        return h.view(REQUEST_EDITOR_VIEWS.ENRICH, {
          enrichData,
          count,
          totalPages,
          paginationItems,
          page: DEFAULT_PAGE,
          perPage: DEFAULT_PER_PAGE,
          errors: error.details,
          ...new ViewModel({ ...viewModelDetails, value: request.payload.frn }, error)
        }).code(BAD_REQUEST).takeover()
      }
    },
    handler: async (request, h) => redirectWithFilters(h, REQUEST_EDITOR_PATHS.ENRICH, DEFAULT_PER_PAGE, request.payload)
  }
}]
