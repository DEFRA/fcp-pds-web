const Joi = require('joi')
const ViewModel = require('../models/manual-ledger-review')
const getUser = require('../../auth/get-user')
const { getManualLedger, ledgerReview } = require('../../request-editor/ledger')
const { REQUEST_EDITOR_PATHS } = require('../../constants/paths')
const { REQUEST_EDITOR_VIEWS } = require('../../constants/views')
const { applicationAdmin, ledgerViewer } = require('../../auth/permissions')
const { GET, POST } = require('../../constants/api-methods')
const { BAD_REQUEST, MOVED_PERMANENTLY } = require('../../constants/http-status-codes')

module.exports = [{
  method: GET,
  path: REQUEST_EDITOR_PATHS.MANUAL_LEDGER_REVIEW,
  options: {
    auth: { scope: [applicationAdmin, ledgerViewer] },
    handler: async (request, h) => {
      const paymentRequestId = Number.parseInt(request.query.paymentrequestid)

      if (!paymentRequestId) {
        return h.redirect(REQUEST_EDITOR_PATHS.QUALITY_CHECK)
      }

      const manualLedgerData = await getManualLedger(paymentRequestId)
      const { userId } = getUser(request)
      if (manualLedgerData && manualLedgerData.manualLedgerChecks[0].createdById !== userId) {
        return h.view(REQUEST_EDITOR_VIEWS.MANUAL_LEDGER_REVIEW, new ViewModel(manualLedgerData))
      }

      return h.redirect(REQUEST_EDITOR_PATHS.QUALITY_CHECK)
    }
  }
},
{
  method: POST,
  path: REQUEST_EDITOR_PATHS.MANUAL_LEDGER_REVIEW,
  options: {
    auth: { scope: [applicationAdmin, ledgerViewer] },
    validate: {
      payload: Joi.object({
        paymentRequestId: Joi.string().required(),
        status: Joi.string().required(),
        invoiceNumber: Joi.string().required()
      }),
      failAction: async (request, h, error) => {
        const { paymentRequestId } = request.payload
        const manualLedgerData = await getManualLedger(paymentRequestId)
        return h.view(REQUEST_EDITOR_VIEWS.MANUAL_LEDGER_REVIEW, new ViewModel(manualLedgerData, error)).code(BAD_REQUEST).takeover()
      }
    },
    handler: async (request, h) => {
      await ledgerReview(request)

      return h.redirect(`${REQUEST_EDITOR_PATHS.QUALITY_CHECK}?checkComplete=${request.payload.invoiceNumber}&status=${request.payload.status}`).code(MOVED_PERMANENTLY)
    }
  }
}]
