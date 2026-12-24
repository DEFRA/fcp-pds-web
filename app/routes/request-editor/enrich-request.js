const { getPaymentRequestByInvoiceNumberAndRequestId } = require('../../request-editor/payment-request')
const ViewModel = require('../models/enrich-request')
const enrichRequestSchema = require('../schemas/request-editor/enrich-request')
const { getUser } = require('../../auth')
const { enrichRequest } = require('../../request-editor/debt')
const { validateDate } = require('../../helpers/validate-date')
const { DEBT_TYPES } = require('../../constants/request-editor/debt-types')
const { REQUEST_EDITOR_PATHS } = require('../../constants/paths')
const { REQUEST_EDITOR_VIEWS, ERROR_VIEWS } = require('../../constants/views')
const { BAD_REQUEST } = require('../../constants/http-status-codes')
const { applicationAdmin, debtDataViewer } = require('../../auth/permissions')
const { GET, POST } = require('../../constants/api-methods')

const processEnrichPayload = async (payload) => {
  const invoiceNumber = payload['invoice-number']
  const paymentRequestId = Number.parseInt(payload['payment-request-id'])

  const paymentRequest = await getPaymentRequestByInvoiceNumberAndRequestId(invoiceNumber, paymentRequestId)

  const validation = enrichRequestSchema.validate(payload, { abortEarly: false })
  if (validation.error) {
    return { validationError: validation.error, paymentRequest, payload }
  }

  const dateError = await validateDate(payload, paymentRequest.received)
  if (dateError) {
    return { dateError, paymentRequest, payload }
  }

  if (paymentRequest.released) {
    return { released: true, paymentRequest }
  }

  return { paymentRequest, payload }
}

const respondEnrichErrors = (h, result, payload) => {
  if (result.validationError) {
    return h.view(REQUEST_EDITOR_VIEWS.ENRICH_REQUEST, { paymentRequest: result.paymentRequest, ...new ViewModel(payload, result.validationError) })
      .code(BAD_REQUEST)
      .takeover()
  }
  if (result.dateError) {
    return h.view(REQUEST_EDITOR_VIEWS.ENRICH_REQUEST, { paymentRequest: result.paymentRequest, ...new ViewModel(payload, result.dateError) })
      .code(BAD_REQUEST)
      .takeover()
  }
  if (result.released) {
    console.log(`Debt information has already been attached to record with invoiceNumber: ${payload['invoice-number']}`)
    return h.redirect('/enrich')
  }
  return null
}

module.exports = [
  {
    method: GET,
    path: REQUEST_EDITOR_PATHS.ENRICH_REQUEST,
    options: {
      auth: { scope: [applicationAdmin, debtDataViewer] },
      handler: async (request, h) => {
        const invoiceNumber = request.query.invoiceNumber
        const paymentRequestId = Number.parseInt(request.query.paymentRequestId)
        console.log(`Fetching payment request for invoiceNumber: ${invoiceNumber} and paymentRequestId: ${paymentRequestId}`)

        if (!invoiceNumber || !paymentRequestId) {
          return h.view(ERROR_VIEWS.NOT_FOUND)
        }
        const paymentRequest = await getPaymentRequestByInvoiceNumberAndRequestId(invoiceNumber, paymentRequestId)
        if (!paymentRequest) {
          console.log(`No records with invoiceNumber: ${invoiceNumber} are present in the database`)
          return h.view(ERROR_VIEWS.NOT_FOUND)
        }

        if (paymentRequest.released) {
          console.log(`Debt information has already been attached to record with invoiceNumber: ${invoiceNumber}`)
          return h.view(ERROR_VIEWS.NOT_FOUND)
        }

        return h.view(REQUEST_EDITOR_VIEWS.ENRICH_REQUEST, { paymentRequest, ...new ViewModel() })
      }
    }
  },
  {
    method: POST,
    path: REQUEST_EDITOR_PATHS.ENRICH_REQUEST_CONFIRM,
    options: {
      auth: { scope: [applicationAdmin, debtDataViewer] },
      handler: async (request, h) => {
        const payload = request.payload
        const selectedDebt = DEBT_TYPES.find(d => d.id === payload['debt-type'])
        const debtTypeText = selectedDebt ? selectedDebt.text : payload['debt-type']

        const result = await processEnrichPayload(payload)
        const errorResponse = respondEnrichErrors(h, result, payload)
        if (errorResponse) {
          return errorResponse
        }

        return h.view(REQUEST_EDITOR_VIEWS.ENRICH_REQUEST_CONFIRM, {
          invoiceNumber: payload['invoice-number'],
          paymentRequestId: payload['payment-request-id'],
          debtType: payload['debt-type'],
          debtTypeText,
          debtDiscoveredDay: payload.day,
          debtDiscoveredMonth: payload.month,
          debtDiscoveredYear: payload.year
        })
      }
    }
  },
  {
    method: POST,
    path: REQUEST_EDITOR_PATHS.ENRICH_REQUEST,
    options: {
      auth: { scope: [applicationAdmin, debtDataViewer] },
      handler: async (request, h) => {
        const payload = request.payload

        const result = await processEnrichPayload(payload)
        const errorResponse = respondEnrichErrors(h, result, payload)
        if (errorResponse) {
          return errorResponse
        }

        const user = getUser(request)
        await enrichRequest(user, payload, result.paymentRequest)

        return h.redirect(REQUEST_EDITOR_PATHS.ENRICH + '?debtAdded=true')
      }
    }
  }
]
