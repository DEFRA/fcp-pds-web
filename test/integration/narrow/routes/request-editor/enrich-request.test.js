jest.mock('../../../../../app/api')
jest.mock('../../../../../app/auth')
jest.mock('../../../../../app/request-editor/payment-request')
jest.mock('../../../../../app/request-editor/debt')
jest.mock('../../../../../app/helpers/validate-date')

const { applicationAdmin, debtDataViewer } = require('../../../../../app/auth/permissions')
const { getUser } = require('../../../../../app/auth')
const { createServer } = require('../../../../../app/server')
const { getPaymentRequestByInvoiceNumberAndRequestId } = require('../../../../../app/request-editor/payment-request')
const { enrichRequest } = require('../../../../../app/request-editor/debt')
const { validateDate } = require('../../../../../app/helpers/validate-date')
const routes = require('../../../../../app/routes/request-editor/enrich-request')
const { REQUEST_EDITOR_PATHS } = require('../../../../../app/constants/paths')
const { REQUEST_EDITOR_VIEWS, ERROR_VIEWS } = require('../../../../../app/constants/views')
const { BAD_REQUEST } = require('../../../../../app/constants/http-status-codes')
const { DEBT_TYPES, ADMINISTRATIVE, IRREGULAR } = require('../../../../../app/constants/request-editor/debt-types')
const { MAX_DAY, MAX_MONTH, MAX_YEAR } = require('../../../../../app/constants/min-max-values')

const findRoute = (method, path) => routes.find(r => r.method === method && r.path === path)

const validPayload = {
  'invoice-number': 'INV1',
  'payment-request-id': '5',
  'debt-type': ADMINISTRATIVE,
  day: '12',
  month: '8',
  year: '2023'
}

const invalidPayloads = [
  { name: 'day above maximum', override: { day: `${MAX_DAY + 1}` } },
  { name: 'non-numeric day', override: { day: 'x' } },
  { name: 'missing day', override: { day: undefined } },
  { name: 'month above maximum', override: { month: `${MAX_MONTH + 1}` } },
  { name: 'missing month', override: { month: undefined } },
  { name: 'year above maximum', override: { year: `${MAX_YEAR + 1}` } },
  { name: 'missing year', override: { year: undefined } },
  { name: 'unknown debt type', override: { 'debt-type': 'unknown' } },
  { name: 'missing debt type', override: { 'debt-type': undefined } },
  { name: 'missing invoice number', override: { 'invoice-number': undefined } },
  { name: 'non-numeric payment request id', override: { 'payment-request-id': 'abc' } },
  { name: 'missing payment request id', override: { 'payment-request-id': undefined } }
]

let server
let auth
let h

describe('Enrich request', () => {
  beforeEach(async () => {
    auth = { strategy: 'session-auth', credentials: { scope: [applicationAdmin] } }
    jest.clearAllMocks()
    getUser.mockReturnValue({ userId: 1 })
    getPaymentRequestByInvoiceNumberAndRequestId.mockResolvedValue({ invoiceNumber: 'INV1', received: '2023-01-01', released: false })
    validateDate.mockResolvedValue(undefined)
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
      { method: 'GET', url: REQUEST_EDITOR_PATHS.ENRICH_REQUEST },
      { method: 'POST', url: REQUEST_EDITOR_PATHS.ENRICH_REQUEST },
      { method: 'POST', url: REQUEST_EDITOR_PATHS.ENRICH_REQUEST_CONFIRM }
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

    test.each([[applicationAdmin], [debtDataViewer]])('GET without params is authorised for scope %s', async (scope) => {
      auth.credentials.scope = [scope]

      const res = await server.inject({ method: 'GET', url: REQUEST_EDITOR_PATHS.ENRICH_REQUEST, auth })

      expect(res.statusCode).toBe(200)
    })
  })

  describe('GET enrich request', () => {
    const handler = (query) => findRoute('GET', REQUEST_EDITOR_PATHS.ENRICH_REQUEST).options.handler({ query }, h)

    test.each([
      [{}],
      [{ invoiceNumber: 'INV1' }],
      [{ paymentRequestId: '5' }]
    ])('returns 404 view when params missing: %p', async (query) => {
      await handler(query)

      expect(h.view).toHaveBeenCalledWith(ERROR_VIEWS.NOT_FOUND)
      expect(getPaymentRequestByInvoiceNumberAndRequestId).not.toHaveBeenCalled()
    })

    test('returns 404 view when payment request not found', async () => {
      getPaymentRequestByInvoiceNumberAndRequestId.mockResolvedValue(null)

      await handler({ invoiceNumber: 'INV1', paymentRequestId: '5' })

      expect(getPaymentRequestByInvoiceNumberAndRequestId).toHaveBeenCalledWith('INV1', 5)
      expect(h.view).toHaveBeenCalledWith(ERROR_VIEWS.NOT_FOUND)
    })

    test('returns 404 view when debt already attached', async () => {
      getPaymentRequestByInvoiceNumberAndRequestId.mockResolvedValue({ released: true })

      await handler({ invoiceNumber: 'INV1', paymentRequestId: '5' })

      expect(h.view).toHaveBeenCalledWith(ERROR_VIEWS.NOT_FOUND)
    })

    test('returns enrich view with payment request', async () => {
      const paymentRequest = { invoiceNumber: 'INV1', released: false }
      getPaymentRequestByInvoiceNumberAndRequestId.mockResolvedValue(paymentRequest)

      await handler({ invoiceNumber: 'INV1', paymentRequestId: '5' })

      expect(h.view).toHaveBeenCalledWith(
        REQUEST_EDITOR_VIEWS.ENRICH_REQUEST,
        expect.objectContaining({ paymentRequest })
      )
    })
  })

  describe('POST enrich request confirm', () => {
    const handler = (payload) => findRoute('POST', REQUEST_EDITOR_PATHS.ENRICH_REQUEST_CONFIRM).options.handler({ payload }, h)

    test.each([ADMINISTRATIVE, IRREGULAR])('returns confirmation view for debt type %s', async (debtType) => {
      const expectedText = DEBT_TYPES.find(d => d.id === debtType).text

      await handler({ ...validPayload, 'debt-type': debtType })

      expect(getPaymentRequestByInvoiceNumberAndRequestId).toHaveBeenCalledWith('INV1', 5)
      expect(h.view).toHaveBeenCalledWith(REQUEST_EDITOR_VIEWS.ENRICH_REQUEST_CONFIRM, {
        invoiceNumber: 'INV1',
        paymentRequestId: '5',
        debtType,
        debtTypeText: expectedText,
        debtDiscoveredDay: '12',
        debtDiscoveredMonth: '8',
        debtDiscoveredYear: '2023'
      })
    })

    test.each(invalidPayloads)('returns 400 with enrich view for $name', async ({ override }) => {
      await handler({ ...validPayload, ...override })

      expect(h.view).toHaveBeenCalledWith(
        REQUEST_EDITOR_VIEWS.ENRICH_REQUEST,
        expect.objectContaining({ paymentRequest: expect.any(Object) })
      )
      expect(h.code).toHaveBeenCalledWith(BAD_REQUEST)
      expect(h.takeover).toHaveBeenCalled()
    })

    test('returns 400 with enrich view when date validation fails', async () => {
      validateDate.mockResolvedValue({
        details: [{ context: { label: 'date' }, message: 'Date cannot be after today' }]
      })

      await handler(validPayload)

      expect(validateDate).toHaveBeenCalledWith(validPayload, '2023-01-01')
      expect(h.view).toHaveBeenCalledWith(REQUEST_EDITOR_VIEWS.ENRICH_REQUEST, expect.any(Object))
      expect(h.code).toHaveBeenCalledWith(BAD_REQUEST)
      expect(h.takeover).toHaveBeenCalled()
    })

    test('does not validate the date when schema validation fails', async () => {
      await handler({ ...validPayload, day: `${MAX_DAY + 1}` })

      expect(validateDate).not.toHaveBeenCalled()
    })

    test('redirects to /enrich when debt already attached', async () => {
      getPaymentRequestByInvoiceNumberAndRequestId.mockResolvedValue({ received: '2023-01-01', released: true })

      await handler(validPayload)

      expect(h.redirect).toHaveBeenCalledWith('/enrich')
      expect(h.view).not.toHaveBeenCalled()
    })
  })

  describe('POST enrich request', () => {
    const handler = (request) => findRoute('POST', REQUEST_EDITOR_PATHS.ENRICH_REQUEST).options.handler(request, h)

    test('enriches request and redirects with debtAdded flag', async () => {
      const paymentRequest = { received: '2023-01-01', released: false }
      const user = { userId: 1 }
      getPaymentRequestByInvoiceNumberAndRequestId.mockResolvedValue(paymentRequest)
      getUser.mockReturnValue(user)

      await handler({ payload: validPayload })

      expect(enrichRequest).toHaveBeenCalledWith(user, validPayload, paymentRequest)
      expect(h.redirect).toHaveBeenCalledWith(`${REQUEST_EDITOR_PATHS.ENRICH}?debtAdded=true`)
    })

    test.each(invalidPayloads)('does not enrich and returns 400 for $name', async ({ override }) => {
      await handler({ payload: { ...validPayload, ...override } })

      expect(enrichRequest).not.toHaveBeenCalled()
      expect(h.code).toHaveBeenCalledWith(BAD_REQUEST)
      expect(h.takeover).toHaveBeenCalled()
    })

    test('does not enrich when date validation fails', async () => {
      validateDate.mockResolvedValue({
        details: [{ context: { label: 'day' }, message: 'Invalid day' }]
      })

      await handler({ payload: validPayload })

      expect(enrichRequest).not.toHaveBeenCalled()
      expect(h.code).toHaveBeenCalledWith(BAD_REQUEST)
    })

    test('does not enrich when debt already attached', async () => {
      getPaymentRequestByInvoiceNumberAndRequestId.mockResolvedValue({ received: '2023-01-01', released: true })

      await handler({ payload: validPayload })

      expect(enrichRequest).not.toHaveBeenCalled()
      expect(h.redirect).toHaveBeenCalledWith('/enrich')
    })
  })
})
