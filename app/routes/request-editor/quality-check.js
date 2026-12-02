const ViewModel = require('../models/search')
const schema = require('../schemas/request-editor/quality-check')
const { getQualityChecks, getChangedQualityChecks } = require('../../request-editor/quality-check')
const { getUser } = require('../../auth')
const { parsePaginationParams, withPagination, redirectWithFilters } = require('../../helpers')
const { REQUEST_EDITOR_PATHS } = require('../../constants/paths')
const { REQUEST_EDITOR_VIEWS } = require('../../constants/views')
const { applicationAdmin, ledgerViewer } = require('../../auth/permissions')
const { BAD_REQUEST } = require('../../constants/http-status-codes')
const { DEFAULT_PAGE, DEFAULT_PER_PAGE } = require('../../constants/default-pagination-values')
const { GET, POST } = require('../../constants/api-methods')

const viewModelDetails = { labelText: 'FRN (Firm Reference Number)' }

const buildQualityCheckViewData = withPagination(async ({ page, perPage, frn }) => {
  const result = await getQualityChecks(page, perPage, true, frn)
  const data = await getChangedQualityChecks(result.rows)
  return { data, count: result.count }
})

module.exports = [{
  method: GET,
  path: REQUEST_EDITOR_PATHS.QUALITY_CHECK,
  options: {
    auth: { scope: [applicationAdmin, ledgerViewer] },
    handler: async (request, h) => {
      const { page, perPage } = parsePaginationParams(request.query, DEFAULT_PER_PAGE)
      const { frn } = request.query
      const { userId } = getUser(request)
      const { data: qualityCheckData, count, totalPages, paginationItems } = await buildQualityCheckViewData({ page, perPage, frn })
      return h.view(REQUEST_EDITOR_VIEWS.QUALITY_CHECK, {
        qualityCheckData,
        count,
        userId,
        page,
        perPage,
        totalPages,
        paginationItems,
        frn,
        checkComplete: request.query?.checkComplete,
        status: request.query?.status,
        ...new ViewModel({ ...viewModelDetails, value: frn })
      })
    }
  }
},
{
  method: POST,
  path: REQUEST_EDITOR_PATHS.QUALITY_CHECK,
  options: {
    auth: { scope: [applicationAdmin, ledgerViewer] },
    validate: {
      payload: schema,
      failAction: async (request, h, error) => {
        const { data: qualityCheckData, count, totalPages, paginationItems } = await buildQualityCheckViewData({
          page: DEFAULT_PAGE,
          perPage: DEFAULT_PER_PAGE
        })
        const { userId } = getUser(request)
        return h.view(REQUEST_EDITOR_VIEWS.QUALITY_CHECK, {
          qualityCheckData,
          count,
          userId,
          totalPages,
          paginationItems,
          page: DEFAULT_PAGE,
          perPage: DEFAULT_PER_PAGE,
          errors: error.details,
          ...new ViewModel({ ...viewModelDetails, value: request.payload.frn }, error)
        }).code(BAD_REQUEST).takeover()
      }
    },
    handler: async (request, h) => redirectWithFilters(h, REQUEST_EDITOR_PATHS.QUALITY_CHECK, DEFAULT_PER_PAGE, request.payload)
  }
}]
