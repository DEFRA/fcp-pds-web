const ViewModel = require('../models/search')
const schema = require('../schemas/request-editor/manual-ledger')
const { getManualLedgers } = require('../../request-editor/ledger')
const { parsePaginationParams, withPagination, redirectWithFilters } = require('../../helpers')
const { REQUEST_EDITOR_PATHS } = require('../../constants/paths')
const { REQUEST_EDITOR_VIEWS } = require('../../constants/views')
const { applicationAdmin, ledgerViewer } = require('../../auth/permissions')
const { GET, POST } = require('../../constants/api-methods')
const { NOT_READY, FAILED } = require('../../constants/request-editor/statuses')
const { BAD_REQUEST } = require('../../constants/http-status-codes')
const { DEFAULT_PAGE, DEFAULT_PER_PAGE } = require('../../constants/default-pagination-values')

const viewModelDetails = { labelText: 'FRN (Firm Reference Number)' }
const statuses = [NOT_READY, FAILED]

const buildLedgerViewData = withPagination(async ({ page, perPage, frn }) => {
  const result = await getManualLedgers(statuses, page, perPage, true, frn)
  return { data: result.rows, count: result.count }
})

module.exports = [{
  method: GET,
  path: REQUEST_EDITOR_PATHS.MANUAL_LEDGER,
  options: {
    auth: { scope: [applicationAdmin, ledgerViewer] },
    handler: async (request, h) => {
      const { page, perPage } = parsePaginationParams(request.query, DEFAULT_PER_PAGE)
      const { frn } = request.query
      const { data: ledgerData, count, totalPages, paginationItems } = await buildLedgerViewData({ page, perPage, frn })

      return h.view(REQUEST_EDITOR_VIEWS.MANUAL_LEDGER, {
        ledgerData,
        count,
        page,
        perPage,
        totalPages,
        paginationItems,
        frn,
        checkComplete: request.query?.checkComplete,
        ...new ViewModel({ ...viewModelDetails, value: frn })
      })
    }
  }
},
{
  method: POST,
  path: REQUEST_EDITOR_PATHS.MANUAL_LEDGER,
  options: {
    auth: { scope: [applicationAdmin, ledgerViewer] },
    validate: {
      payload: schema,
      failAction: async (request, h, error) => {
        const { data: ledgerData, count, totalPages, paginationItems } = await buildLedgerViewData({
          page: DEFAULT_PAGE,
          perPage: DEFAULT_PER_PAGE
        })

        return h.view(REQUEST_EDITOR_VIEWS.MANUAL_LEDGER, {
          ledgerData,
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
    handler: async (request, h) =>
      redirectWithFilters(h, REQUEST_EDITOR_PATHS.MANUAL_LEDGER, DEFAULT_PER_PAGE, request.payload)
  }
}]
