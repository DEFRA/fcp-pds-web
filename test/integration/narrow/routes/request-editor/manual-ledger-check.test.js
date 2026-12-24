jest.mock('../../../../../app/api')
jest.mock('../../../../../app/auth')
jest.mock('../../../../../app/auth/get-user')
jest.mock('../../../../../app/session-handler')
jest.mock('../../../../../app/event')
jest.mock('../../../../../app/request-editor/ledger')
jest.mock('../../../../../app/request-editor/quality-check')
jest.mock('../../../../../app/routes/models/manual-ledger-check', () => jest.fn().mockImplementation(function (data, error) {
  this.data = data
  this.error = error
}))

const { applicationAdmin, ledgerViewer } = require('../../../../../app/auth/permissions')
const getUser = require('../../../../../app/auth/get-user')
const sessionHandler = require('../../../../../app/session-handler')
const { sendManualLedgerCheckEvent } = require('../../../../../app/event')
const { createServer } = require('../../../../../app/server')
const {
  getManualLedger,
  calculateManualLedger,
  saveCalculatedManualLedger,
  updateManualLedgerUser
} = require('../../../../../app/request-editor/ledger')
const { updateQualityCheckStatus } = require('../../../../../app/request-editor/quality-check')
const { convertToPence } = require('../../../../../app/helpers')
const ViewModel = require('../../../../../app/routes/models/manual-ledger-check')
const routes = require('../../../../../app/routes/request-editor/manual-ledger-check')
const calculationSchema = require('../../../../../app/routes/schemas/request-editor/manual-ledger-calculation')
const { REQUEST_EDITOR_PATHS } = require('../../../../../app/constants/paths')
const { REQUEST_EDITOR_VIEWS, ERROR_VIEWS } = require('../../../../../app/constants/views')
const { PENDING } = require('../../../../../app/constants/request-editor/statuses')
const { BAD_REQUEST, INTERNAL_SERVER_ERROR } = require('../../../../../app/constants/http-status-codes')

const CHECK = REQUEST_EDITOR_PATHS.MANUAL_LEDGER_CHECK
const CALCULATE = REQUEST_EDITOR_PATHS.MANUAL_LEDGER_CHECK_CALCULATE
const sessionKey = 'provisionalLedgerData'

const findRoute = (method, path) => routes.find(r => r.method === method && r.path === path)

let server
let auth
let h

describe('Manual ledger check', () => {
  beforeEach(async () => {
    auth = { strategy: 'session-auth', credentials: { scope: [applicationAdmin] } }
    jest.clearAllMocks()
    getUser.mockReturnValue({ userId: 1 })
    h = {
      view: jest.fn(() => h),
      redirect: jest.fn(() => h),
      code: jest.fn(() => h),
      takeover: jest.fn(() => h)
    }
    server = await createServer()
    await server.initialize()
  })

  afterEach(async () => {
    await server.stop()
  })

  describe('authorisation', () => {
    const cases = [
      { method: 'GET', url: CHECK },
      { method: 'GET', url: CALCULATE },
      { method: 'POST', url: CHECK }
    ]

    test.each(cases)('$method $url returns 403 with no permission', async ({ method, url }) => {
      auth.credentials.scope = []

      const res = await server.inject({ method, url, auth })

      expect(res.statusCode).toBe(403)
    })

    test.each(cases)('$method $url redirects to login without auth', async ({ method, url }) => {
      const res = await server.inject({ method, url })

      expect(res.statusCode).toBe(302)
      expect(res.headers.location).toBe('/login')
    })

    test.each([[applicationAdmin], [ledgerViewer]])('GET check without id is authorised for scope %s', async (scope) => {
      auth.credentials.scope = [scope]

      const res = await server.inject({ method: 'GET', url: CHECK, auth })

      expect(res.statusCode).toBe(200)
    })
  })

  describe('calculation query schema', () => {
    const valid = { paymentRequestId: '5', 'ar-value': '10.50', 'ap-value': '5' }

    test('accepts valid query and coerces numeric strings', () => {
      const { error, value } = calculationSchema.validate(valid)

      expect(error).toBeUndefined()
      expect(value).toEqual({ paymentRequestId: 5, 'ar-value': 10.5, 'ap-value': 5 })
    })

    test('accepts negative values and unknown keys', () => {
      const { error } = calculationSchema.validate({ ...valid, 'ar-value': '-3', extra: 'x' })

      expect(error).toBeUndefined()
    })

    test.each([
      ['missing paymentRequestId', { paymentRequestId: undefined }],
      ['zero paymentRequestId', { paymentRequestId: '0' }],
      ['negative paymentRequestId', { paymentRequestId: '-1' }],
      ['decimal paymentRequestId', { paymentRequestId: '1.5' }],
      ['non-numeric paymentRequestId', { paymentRequestId: 'abc' }],
      ['missing ar-value', { 'ar-value': undefined }],
      ['non-numeric ar-value', { 'ar-value': 'abc' }],
      ['missing ap-value', { 'ap-value': undefined }],
      ['non-numeric ap-value', { 'ap-value': 'abc' }]
    ])('rejects %s', (_name, override) => {
      const { error } = calculationSchema.validate({ ...valid, ...override })

      expect(error).toBeDefined()
    })

    test('GET calculate with no query returns 400 through the server', async () => {
      const res = await server.inject({ method: 'GET', url: CALCULATE, auth })

      expect(res.statusCode).toBe(BAD_REQUEST)
      expect(calculateManualLedger).not.toHaveBeenCalled()
    })
  })

  describe('GET check', () => {
    const handler = (request) => findRoute('GET', CHECK).options.handler(request, h)

    test('returns 404 view when no paymentrequestid', async () => {
      await handler({ query: {} })

      expect(h.view).toHaveBeenCalledWith(ERROR_VIEWS.NOT_FOUND)
      expect(getManualLedger).not.toHaveBeenCalled()
    })

    test('returns 404 view when ledger does not exist', async () => {
      getManualLedger.mockResolvedValue(null)

      await handler({ query: { paymentrequestid: '5' } })

      expect(getManualLedger).toHaveBeenCalledWith(5)
      expect(h.view).toHaveBeenCalledWith(ERROR_VIEWS.NOT_FOUND)
    })

    test('returns check view when ledger exists', async () => {
      const data = { manualLedgerChecks: [] }
      getManualLedger.mockResolvedValue(data)

      await handler({ query: { paymentrequestid: '5' } })

      expect(ViewModel).toHaveBeenCalledWith(data)
      expect(h.view).toHaveBeenCalledWith(REQUEST_EDITOR_VIEWS.MANUAL_LEDGER_CHECK, expect.any(ViewModel))
    })
  })

  describe('GET calculate', () => {
    const route = () => findRoute('GET', CALCULATE)
    // handler receives the already-validated (coerced) query
    const query = { paymentRequestId: 5, 'ar-value': 10.5, 'ap-value': 5 }

    test('uses the calculation schema for query validation', () => {
      expect(route().options.validate.query).toBe(calculationSchema)
    })

    test('failAction returns 404 view with bad request when no paymentRequestId', async () => {
      await route().options.validate.failAction({ query: {} }, h, new Error('invalid'))

      expect(h.view).toHaveBeenCalledWith(ERROR_VIEWS.NOT_FOUND)
      expect(h.code).toHaveBeenCalledWith(BAD_REQUEST)
      expect(h.takeover).toHaveBeenCalled()
    })

    test('failAction returns check view with errors', async () => {
      const error = new Error('invalid')
      const data = { manualLedgerChecks: [] }
      getManualLedger.mockResolvedValue(data)

      await route().options.validate.failAction({ query: { paymentRequestId: '5' } }, h, error)

      expect(getManualLedger).toHaveBeenCalledWith('5')
      expect(ViewModel).toHaveBeenCalledWith(data, error)
      expect(h.view).toHaveBeenCalledWith(REQUEST_EDITOR_VIEWS.MANUAL_LEDGER_CHECK, expect.any(ViewModel))
      expect(h.code).toHaveBeenCalledWith(BAD_REQUEST)
      expect(h.takeover).toHaveBeenCalled()
    })

    test('handler calculates ledger, stores it in session and returns view', async () => {
      const request = { query }
      const data = { manualLedgerChecks: [{ id: 1 }] }
      calculateManualLedger.mockResolvedValue(data)

      await route().options.handler(request, h)

      expect(sessionHandler.clear).toHaveBeenCalledWith(request, sessionKey)
      expect(calculateManualLedger).toHaveBeenCalledWith(5, convertToPence(10.5), convertToPence(5))
      expect(sessionHandler.set).toHaveBeenCalledWith(request, sessionKey, {
        paymentRequestId: 5,
        provisionalLedgerData: data.manualLedgerChecks
      })
      expect(h.view).toHaveBeenCalledWith(REQUEST_EDITOR_VIEWS.MANUAL_LEDGER_CHECK, expect.any(Object))
    })

    test('handler returns 500 view when calculation is empty', async () => {
      calculateManualLedger.mockResolvedValue({})

      await route().options.handler({ query }, h)

      expect(sessionHandler.set).not.toHaveBeenCalled()
      expect(h.view).toHaveBeenCalledWith(ERROR_VIEWS.INTERNAL_SERVER_ERROR)
      expect(h.code).toHaveBeenCalledWith(INTERNAL_SERVER_ERROR)
      expect(h.takeover).toHaveBeenCalled()
    })
  })

  describe('POST check', () => {
    const route = () => findRoute('POST', CHECK)
    const payload = { paymentRequestId: '5', agree: true, invoiceNumber: 'INV1' }

    test('failAction returns check view with errors', async () => {
      const error = new Error('invalid')
      const data = { manualLedgerChecks: [] }
      getManualLedger.mockResolvedValue(data)

      await route().options.validate.failAction({ payload }, h, error)

      expect(ViewModel).toHaveBeenCalledWith(data, error)
      expect(h.code).toHaveBeenCalledWith(BAD_REQUEST)
      expect(h.takeover).toHaveBeenCalled()
    })

    test('schema accepts valid payload with unknown keys and rejects missing fields', () => {
      const schema = route().options.validate.payload

      expect(schema.validate({ ...payload, extra: 'x' }).error).toBeUndefined()
      expect(schema.validate({ paymentRequestId: '5', agree: true }).error).toBeDefined()
      expect(schema.validate({ paymentRequestId: '5', invoiceNumber: 'INV1' }).error).toBeDefined()
      expect(schema.validate({ agree: true, invoiceNumber: 'INV1' }).error).toBeDefined()
      expect(schema.validate({ ...payload, agree: 'maybe' }).error).toBeDefined()
    })

    test('disagreeing shows ledger split without saving', async () => {
      getManualLedger.mockResolvedValue({ manualLedgerChecks: [] })

      await route().options.handler({ payload: { ...payload, agree: false } }, h)

      expect(h.view).toHaveBeenCalledWith(
        REQUEST_EDITOR_VIEWS.MANUAL_LEDGER_CHECK,
        expect.objectContaining({ showLedgerSplit: true, provisionalValue: 0 })
      )
      expect(h.takeover).toHaveBeenCalled()
      expect(saveCalculatedManualLedger).not.toHaveBeenCalled()
      expect(updateQualityCheckStatus).not.toHaveBeenCalled()
    })

    test('agreeing saves provisional data, updates records, sends event and redirects', async () => {
      const request = { payload }
      const sessionData = { paymentRequestId: '5', provisionalLedgerData: [{ id: 1 }] }
      const user = { userId: 1 }
      sessionHandler.get.mockReturnValue(sessionData)
      getUser.mockReturnValue(user)

      await route().options.handler(request, h)

      expect(saveCalculatedManualLedger).toHaveBeenCalledWith(sessionData)
      expect(sessionHandler.clear).toHaveBeenCalledWith(request, sessionKey)
      expect(updateManualLedgerUser).toHaveBeenCalledWith('5', user)
      expect(updateQualityCheckStatus).toHaveBeenCalledWith('5', PENDING)
      expect(sendManualLedgerCheckEvent).toHaveBeenCalledWith('5', user, sessionData)
      expect(h.redirect).toHaveBeenCalledWith(`${REQUEST_EDITOR_PATHS.MANUAL_LEDGER}?checkComplete=INV1`)
    })

    test('agreeing without session data skips saving but still updates records', async () => {
      sessionHandler.get.mockReturnValue(undefined)

      await route().options.handler({ payload }, h)

      expect(saveCalculatedManualLedger).not.toHaveBeenCalled()
      expect(updateManualLedgerUser).toHaveBeenCalled()
      expect(updateQualityCheckStatus).toHaveBeenCalledWith('5', PENDING)
      expect(sendManualLedgerCheckEvent).toHaveBeenCalledWith('5', expect.anything(), undefined)
      expect(h.redirect).toHaveBeenCalled()
    })
  })
})
