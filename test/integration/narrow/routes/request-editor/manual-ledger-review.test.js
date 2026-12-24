jest.mock('../../../../../app/api')
jest.mock('../../../../../app/auth')
jest.mock('../../../../../app/auth/get-user')
jest.mock('../../../../../app/request-editor/ledger')
jest.mock('../../../../../app/routes/models/manual-ledger-review', () => jest.fn().mockImplementation(function (data, error) {
  this.data = data
  this.error = error
}))

const { applicationAdmin, ledgerViewer } = require('../../../../../app/auth/permissions')
const getUser = require('../../../../../app/auth/get-user')
const { createServer } = require('../../../../../app/server')
const { getManualLedger, ledgerReview } = require('../../../../../app/request-editor/ledger')
const ViewModel = require('../../../../../app/routes/models/manual-ledger-review')
const routes = require('../../../../../app/routes/request-editor/manual-ledger-review')
const { REQUEST_EDITOR_PATHS } = require('../../../../../app/constants/paths')
const { REQUEST_EDITOR_VIEWS } = require('../../../../../app/constants/views')
const { BAD_REQUEST, MOVED_PERMANENTLY } = require('../../../../../app/constants/http-status-codes')

const url = REQUEST_EDITOR_PATHS.MANUAL_LEDGER_REVIEW

const findRoute = (method) => routes.find(r => r.path === url && r.method === method)

let server
let auth
let h

const get = (requestUrl, authOverride) => server.inject({ method: 'GET', url: requestUrl, auth: authOverride })

describe('Manual ledger review', () => {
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

  describe('GET', () => {
    const handler = (query) => findRoute('GET').options.handler({ query }, h)

    test('redirects to quality check when no paymentrequestid', async () => {
      const res = await get(url, auth)

      expect(res.statusCode).toBe(302)
      expect(res.headers.location).toBe(REQUEST_EDITOR_PATHS.QUALITY_CHECK)
      expect(getManualLedger).not.toHaveBeenCalled()
    })

    test('redirects to quality check when paymentrequestid is not a number', async () => {
      await handler({ paymentrequestid: 'abc' })

      expect(h.redirect).toHaveBeenCalledWith(REQUEST_EDITOR_PATHS.QUALITY_CHECK)
      expect(getManualLedger).not.toHaveBeenCalled()
    })

    test('redirects to quality check when ledger not found', async () => {
      getManualLedger.mockResolvedValue(null)

      const res = await get(`${url}?paymentrequestid=1`, auth)

      expect(res.statusCode).toBe(302)
      expect(res.headers.location).toBe(REQUEST_EDITOR_PATHS.QUALITY_CHECK)
    })

    test('redirects to quality check when the current user created the check', async () => {
      getManualLedger.mockResolvedValue({ manualLedgerChecks: [{ createdById: 1 }] })

      const res = await get(`${url}?paymentrequestid=1`, auth)

      expect(res.statusCode).toBe(302)
      expect(res.headers.location).toBe(REQUEST_EDITOR_PATHS.QUALITY_CHECK)
    })

    test('returns review view when a different user created the check', async () => {
      const data = { manualLedgerChecks: [{ createdById: 2 }] }
      getManualLedger.mockResolvedValue(data)

      const result = await handler({ paymentrequestid: '1' })

      expect(getManualLedger).toHaveBeenCalledWith(1)
      expect(ViewModel).toHaveBeenCalledWith(data)
      expect(h.view).toHaveBeenCalledWith(REQUEST_EDITOR_VIEWS.MANUAL_LEDGER_REVIEW, expect.any(ViewModel))
      expect(result).toBe(h)
    })

    test.each([[applicationAdmin], [ledgerViewer]])('scope %s is authorised', async (scope) => {
      auth.credentials.scope = [scope]

      const res = await get(url, auth)

      expect(res.statusCode).toBe(302)
      expect(res.headers.location).toBe(REQUEST_EDITOR_PATHS.QUALITY_CHECK)
    })

    test('returns 403 with no permission', async () => {
      auth.credentials.scope = []

      const res = await get(url, auth)

      expect(res.statusCode).toBe(403)
    })

    test('redirects to login without auth', async () => {
      const res = await get(url)

      expect(res.statusCode).toBe(302)
      expect(res.headers.location).toBe('/login')
    })
  })

  describe('POST', () => {
    const payload = { paymentRequestId: '1', status: 'Approved', invoiceNumber: 'INV1' }

    test('handler reviews ledger and redirects to quality check with status', async () => {
      const request = { payload }

      const result = await findRoute('POST').options.handler(request, h)

      expect(ledgerReview).toHaveBeenCalledWith(request)
      expect(h.redirect).toHaveBeenCalledWith(`${REQUEST_EDITOR_PATHS.QUALITY_CHECK}?checkComplete=INV1&status=Approved`)
      expect(h.code).toHaveBeenCalledWith(MOVED_PERMANENTLY)
      expect(result).toBe(h)
    })

    test('failAction returns review view with errors and bad request status', async () => {
      const error = new Error('Validation failed')
      const data = { manualLedgerChecks: [] }
      getManualLedger.mockResolvedValue(data)

      const result = await findRoute('POST').options.validate.failAction({ payload }, h, error)

      expect(getManualLedger).toHaveBeenCalledWith('1')
      expect(ViewModel).toHaveBeenCalledWith(data, error)
      expect(h.view).toHaveBeenCalledWith(REQUEST_EDITOR_VIEWS.MANUAL_LEDGER_REVIEW, expect.any(ViewModel))
      expect(h.code).toHaveBeenCalledWith(BAD_REQUEST)
      expect(h.takeover).toHaveBeenCalled()
      expect(result).toBe(h)
    })

    test('schema accepts a valid payload', () => {
      const { schema } = { schema: findRoute('POST').options.validate.payload }

      expect(schema.validate(payload).error).toBeUndefined()
    })

    test.each([
      ['empty payload', {}],
      ['missing paymentRequestId', { status: 'Approved', invoiceNumber: 'INV1' }],
      ['missing status', { paymentRequestId: '1', invoiceNumber: 'INV1' }],
      ['missing invoiceNumber', { paymentRequestId: '1', status: 'Approved' }],
      ['unknown key', { ...payload, extra: 'x' }],
      ['non-string paymentRequestId', { ...payload, paymentRequestId: 1 }]
    ])('schema rejects %s', (_name, body) => {
      const { schema } = { schema: findRoute('POST').options.validate.payload }

      expect(schema.validate(body).error).toBeDefined()
    })

    test('does not review the ledger when called without permission', async () => {
      auth.credentials.scope = []

      const res = await server.inject({ method: 'POST', url, auth, payload })

      expect(res.statusCode).toBe(403)
      expect(ledgerReview).not.toHaveBeenCalled()
    })

    test('redirects to login without auth', async () => {
      const res = await server.inject({ method: 'POST', url, payload })

      expect(res.statusCode).toBe(302)
      expect(res.headers.location).toBe('/login')
    })
  })
})
