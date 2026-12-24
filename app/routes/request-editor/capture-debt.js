const schema = require('../schemas/request-editor/capture-debt')
const dateSchema = require('../schemas/request-editor/date')
const ViewModel = require('../models/capture-debt')
const { captureDebtData } = require('../../request-editor/debt')
const { getSchemes, formatDate } = require('../../helpers')

const { REQUEST_EDITOR_PATHS } = require('../../constants/paths')
const { REQUEST_EDITOR_VIEWS } = require('../../constants/views')
const { applicationAdmin, debtDataViewer } = require('../../auth/permissions')
const { GET, POST } = require('../../constants/api-methods')
const { BAD_REQUEST } = require('../../constants/http-status-codes')
const { DEBT_TYPES } = require('../../constants/request-editor/debt-types')

const createFailAction = (viewName) => async (request, h, error) => {
  const schemes = (await getSchemes()).map(x => x.schemeName)
  return h.view(viewName, new ViewModel(schemes, request.payload, error)).code(BAD_REQUEST).takeover()
}

const validateAndFormatPayload = async (payload) => {
  const schemes = (await getSchemes()).map(x => x.schemeName)

  const validation = schema().validate(payload, { abortEarly: false })
  if (validation.error) {
    return { validationError: validation.error, schemes }
  }

  const day = formatDate(payload['debt-discovered-day'])
  const month = formatDate(payload['debt-discovered-month'])
  const year = payload['debt-discovered-year']
  const validDate = dateSchema({ date: `${year}-${month}-${day}` })
  if (validDate.error) {
    return { dateError: validDate.error, schemes, payload, day, month, year }
  }

  return { schemes, payload, day, month, year }
}

const respondValidationErrors = (h, result, payload) => {
  if (result.validationError) {
    return h.view(REQUEST_EDITOR_VIEWS.CAPTURE_DEBT, new ViewModel(result.schemes, payload, result.validationError))
      .code(BAD_REQUEST)
      .takeover()
  }
  if (result.dateError) {
    return h.view(REQUEST_EDITOR_VIEWS.CAPTURE_DEBT, new ViewModel(result.schemes, payload, result.dateError))
      .code(BAD_REQUEST)
      .takeover()
  }
  return null
}

module.exports = [{
  method: GET,
  path: REQUEST_EDITOR_PATHS.CAPTURE_DEBT,
  options: {
    auth: { scope: [applicationAdmin, debtDataViewer] },
    handler: async (request, h) => {
      const schemes = (await getSchemes()).map(x => x.schemeName)
      const payload = {
        scheme: request.query?.scheme,
        frn: request.query?.frn,
        applicationIdentifier: request.query?.applicationIdentifier,
        net: request.query?.net,
        debtType: request.query?.debtType,
        'debt-discovered-day': request.query?.['debt-discovered-day'],
        'debt-discovered-month': request.query?.['debt-discovered-month'],
        'debt-discovered-year': request.query?.['debt-discovered-year']
      }

      return h.view(REQUEST_EDITOR_VIEWS.CAPTURE_DEBT, new ViewModel(schemes, payload))
    }
  }
},
{
  method: POST,
  path: REQUEST_EDITOR_PATHS.CAPTURE_DEBT_CONFIRM,
  options: {
    auth: { scope: [applicationAdmin, debtDataViewer] },
    validate: {
      payload: schema(),
      failAction: createFailAction(REQUEST_EDITOR_VIEWS.CAPTURE_DEBT)
    },
    handler: async (request, h) => {
      const result = await validateAndFormatPayload(request.payload)
      const errorResponse = respondValidationErrors(h, result, request.payload)
      if (errorResponse) {
        return errorResponse
      }

      return h.view(REQUEST_EDITOR_VIEWS.CAPTURE_DEBT_CONFIRM, {
        scheme: request.payload.scheme,
        frn: request.payload.frn,
        applicationIdentifier: request.payload.applicationIdentifier,
        net: request.payload.net,
        debtType: request.payload.debtType,
        debtTypeText: DEBT_TYPES.find(debt => debt.id === request.payload.debtType)?.text,
        debtDiscoveredDay: result.day,
        debtDiscoveredMonth: result.month,
        debtDiscoveredYear: result.year
      })
    }
  }
},
{
  method: 'POST',
  path: REQUEST_EDITOR_PATHS.CAPTURE_DEBT,
  options: {
    auth: { scope: [applicationAdmin, debtDataViewer] },
    validate: {
      payload: schema(),
      failAction: createFailAction(REQUEST_EDITOR_VIEWS.CAPTURE_DEBT)
    },
    handler: async (request, h) => {
      const result = await validateAndFormatPayload(request.payload)
      const errorResponse = respondValidationErrors(h, result, request.payload)
      if (errorResponse) {
        return errorResponse
      }

      await captureDebtData(request)
      return h.redirect(REQUEST_EDITOR_PATHS.CAPTURE + '?debtAdded=true')
    }
  }
}]
