jest.mock('../../../../../app/api')
jest.mock('../../../../../app/auth')
jest.mock('../../../../../app/request-editor/ledger')

const cheerio = require('cheerio')
const { applicationAdmin, ledgerViewer } = require('../../../../../app/auth/permissions')
const { createServer } = require('../../../../../app/server')
const { getManualLedgers } = require('../../../../../app/request-editor/ledger')
const { REQUEST_EDITOR_PATHS } = require('../../../../../app/constants/paths')
const { NOT_READY, FAILED } = require('../../../../../app/constants/request-editor/statuses')
const { DEFAULT_PAGE, DEFAULT_PER_PAGE } = require('../../../../../app/constants/default-pagination-values')
const { FRN } = require('../../../../mocks/values/frn')
const getCrumbs = require('../../../../helpers/get-crumbs')
const frnErrorCases = require('../../../../helpers/frn-error-cases')

const url = REQUEST_EDITOR_PATHS.MANUAL_LEDGER

let server
let auth

const mockRow = {
  paymentRequestId: 1,
  schemeId: 1,
  frn: Number(FRN),
  agreementNumber: 'SIP00000000000001',
  invoiceNumber: 'S00000001SFIP000001V001',
  paymentRequestNumber: 1,
  marketingYear: 2022,
  value: 15000,
  received: new Date('2022-01-01T00:00:00.000Z'),
  manualLedgerChecked: false,
  schemes: { name: 'SFI' }
}

const mockLedgers = () => {
  getManualLedgers.mockResolvedValue({ rows: [mockRow], count: 1 })
}

const loadPage = async (requestUrl, authOverride) => {
  const res = await server.inject({ method: 'GET', url: requestUrl, auth: authOverride })
  return { res, $: cheerio.load(res.payload) }
}

describe('Manual ledger', () => {
  beforeEach(async () => {
    auth = { strategy: 'session-auth', credentials: { scope: [applicationAdmin] } }
    jest.clearAllMocks()
    mockLedgers()
    server = await createServer()
    await server.initialize()
  })

  afterEach(async () => {
    await server.stop()
  })

  describe('GET', () => {
    test.each([[applicationAdmin], [ledgerViewer]])('loads page for scope %s', async (scope) => {
      auth.credentials.scope = [scope]

      const { res } = await loadPage(url, auth)

      expect(res.statusCode).toBe(200)
    })

    test('renders the search form with a crumb input', async () => {
      const { $ } = await loadPage(url, auth)

      expect($('input[name=crumb]').val()).toBeTruthy()
    })

    test('requests NOT_READY and FAILED ledgers with default pagination', async () => {
      await loadPage(url, auth)

      expect(getManualLedgers).toHaveBeenCalledWith([NOT_READY, FAILED], DEFAULT_PAGE, DEFAULT_PER_PAGE, true, undefined)
    })

    test('passes frn filter to the query', async () => {
      const { res } = await loadPage(`${url}?frn=${FRN}&checkComplete=INV1`, auth)

      expect(res.statusCode).toBe(200)
      expect(getManualLedgers).toHaveBeenCalledWith([NOT_READY, FAILED], DEFAULT_PAGE, DEFAULT_PER_PAGE, true, `${FRN}`)
    })

    test('returns 403 with no permission', async () => {
      auth.credentials.scope = []

      const { res } = await loadPage(url, auth)

      expect(res.statusCode).toBe(403)
      expect(getManualLedgers).not.toHaveBeenCalled()
    })

    test('redirects to login without auth', async () => {
      const { res } = await loadPage(url)

      expect(res.statusCode).toBe(302)
      expect(res.headers.location).toBe('/login')
    })
  })

  describe('POST', () => {
    const postReq = (payload, cookieCrumb) => server.inject({
      method: 'POST',
      url,
      auth,
      payload,
      headers: { cookie: `crumb=${cookieCrumb}` }
    })

    test('valid frn redirects back to the filtered page', async () => {
      const { cookieCrumb, viewCrumb } = await getCrumbs(mockLedgers, server, url, auth)

      const res = await postReq({ crumb: viewCrumb, frn: FRN }, cookieCrumb)

      expect(res.statusCode).toBe(302)
      expect(res.headers.location).toContain(url)
    })

    test.each(frnErrorCases)('returns 400 with schema message for $name frn', async ({ frn, message }) => {
      const { cookieCrumb, viewCrumb } = await getCrumbs(mockLedgers, server, url, auth)

      const res = await postReq({ crumb: viewCrumb, frn }, cookieCrumb)
      const $ = cheerio.load(res.payload)

      expect(res.statusCode).toBe(400)
      expect($('.govuk-error-summary__title').text()).toMatch('There is a problem')
      expect($('body').text()).toContain(message)
    })

    test.each([
      { crumb: 'invalid' },
      { crumb: undefined }
    ])('403 when crumb invalid: %p', async ({ crumb }) => {
      const { cookieCrumb } = await getCrumbs(mockLedgers, server, url, auth)

      const res = await postReq({ crumb, frn: FRN }, cookieCrumb)

      expect(res.statusCode).toBe(403)
    })

    test('returns 403 with no permission', async () => {
      auth.credentials.scope = []

      const res = await server.inject({ method: 'POST', url, auth, payload: { frn: FRN } })

      expect(res.statusCode).toBe(403)
    })

    test('redirects to login without auth', async () => {
      const res = await server.inject({ method: 'POST', url, payload: { frn: FRN } })

      expect(res.statusCode).toBe(302)
      expect(res.headers.location).toBe('/login')
    })
  })
})
