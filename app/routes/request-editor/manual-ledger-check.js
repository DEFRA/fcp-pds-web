const Joi = require('joi')
const ViewModel = require('../models/manual-ledger-check')
const calculationSchema = require('../schemas/request-editor/manual-ledger-calculation')
const getUser = require('../../auth/get-user')
const sessionHandler = require('../../session-handler')
const { getManualLedger, calculateManualLedger, saveCalculatedManualLedger, updateManualLedgerUser } = require('../../request-editor/ledger')
const { updateQualityCheckStatus } = require('../../request-editor/quality-check')
const { convertToPence } = require('../../helpers')
const { sendManualLedgerCheckEvent } = require('../../event')
const { REQUEST_EDITOR_PATHS } = require('../../constants/paths')
const { REQUEST_EDITOR_VIEWS, ERROR_VIEWS } = require('../../constants/views')
const { applicationAdmin, ledgerViewer } = require('../../auth/permissions')
const { GET, POST } = require('../../constants/api-methods')
const { PENDING } = require('../../constants/request-editor/statuses')
const { BAD_REQUEST, INTERNAL_SERVER_ERROR } = require('../../constants/http-status-codes')

const sessionKey = 'provisionalLedgerData'

module.exports = [{
  method: GET,
  path: REQUEST_EDITOR_PATHS.MANUAL_LEDGER_CHECK,
  options: {
    auth: { scope: [applicationAdmin, ledgerViewer] },
    handler: async (request, h) => {
      const paymentRequestId = Number.parseInt(request.query.paymentrequestid)
      if (!paymentRequestId) {
        return h.view(ERROR_VIEWS.NOT_FOUND)
      }
      const manualLedgerData = await getManualLedger(paymentRequestId)

      if (!manualLedgerData) {
        console.log(`No manual ledger record with paymentRequestId: ${paymentRequestId} exists in the database`)
        return h.view(ERROR_VIEWS.NOT_FOUND)
      }

      return h.view(REQUEST_EDITOR_VIEWS.MANUAL_LEDGER_CHECK, new ViewModel(manualLedgerData))
    }
  }
},
{
  method: GET,
  path: REQUEST_EDITOR_PATHS.MANUAL_LEDGER_CHECK_CALCULATE,
  options: {
    auth: { scope: [applicationAdmin, ledgerViewer] },
    validate: {
      query: calculationSchema,
      failAction: async (request, h, error) => {
        const paymentRequestId = request.query.paymentRequestId

        if (!paymentRequestId) {
          return h.view(ERROR_VIEWS.NOT_FOUND).code(BAD_REQUEST).takeover()
        }

        const manualLedgerData = await getManualLedger(paymentRequestId)
        return h.view(REQUEST_EDITOR_VIEWS.MANUAL_LEDGER_CHECK, new ViewModel(manualLedgerData, error)).code(BAD_REQUEST).takeover()
      }
    },
    handler: async (request, h) => {
      sessionHandler.clear(request, sessionKey)
      const paymentRequestId = request.query.paymentRequestId
      const arValue = convertToPence(request.query['ar-value'])
      const apValue = convertToPence(request.query['ap-value'])
      const manualLedgerData = await calculateManualLedger(paymentRequestId, arValue, apValue)

      if (Object.keys(manualLedgerData).length) {
        sessionHandler.set(request, sessionKey, { paymentRequestId, provisionalLedgerData: manualLedgerData.manualLedgerChecks })
        return h.view(REQUEST_EDITOR_VIEWS.MANUAL_LEDGER_CHECK, { ...new ViewModel(manualLedgerData) })
      }

      return h.view(ERROR_VIEWS.INTERNAL_SERVER_ERROR).code(INTERNAL_SERVER_ERROR).takeover()
    }
  }
},
{
  method: POST,
  path: REQUEST_EDITOR_PATHS.MANUAL_LEDGER_CHECK,
  options: {
    auth: { scope: [applicationAdmin, ledgerViewer] },
    validate: {
      payload: Joi.object({
        paymentRequestId: Joi.string().required(),
        agree: Joi.boolean().required(),
        invoiceNumber: Joi.string().required()
      }).options({ allowUnknown: true }),
      failAction: async (request, h, error) => {
        const { paymentRequestId } = request.payload
        const manualLedgerData = await getManualLedger(paymentRequestId)
        return h.view(REQUEST_EDITOR_VIEWS.MANUAL_LEDGER_CHECK, new ViewModel(manualLedgerData, error)).code(BAD_REQUEST).takeover()
      }
    },
    handler: async (request, h) => {
      const { paymentRequestId, agree, invoiceNumber } = request.payload

      if (!agree) {
        const manualLedgerData = await getManualLedger(paymentRequestId)
        return h.view(REQUEST_EDITOR_VIEWS.MANUAL_LEDGER_CHECK, { ...new ViewModel(manualLedgerData), showLedgerSplit: true, provisionalValue: 0 }).takeover()
      }

      const provisionalLedgerData = sessionHandler.get(request, sessionKey)

      if (provisionalLedgerData?.provisionalLedgerData) {
        await saveCalculatedManualLedger(provisionalLedgerData)
        sessionHandler.clear(request, sessionKey)
      }
      const user = getUser(request)
      await updateManualLedgerUser(paymentRequestId, user)
      await updateQualityCheckStatus(paymentRequestId, PENDING)
      await sendManualLedgerCheckEvent(paymentRequestId, user, provisionalLedgerData)
      return h.redirect(`${REQUEST_EDITOR_PATHS.MANUAL_LEDGER}?checkComplete=${invoiceNumber}`)
    }
  }
}]
