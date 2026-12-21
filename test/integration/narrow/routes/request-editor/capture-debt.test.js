jest.mock('../../../../../app/api')
jest.mock('../../../../../app/auth')
jest.mock('../../../../../app/request-editor/debt')
jest.mock('../../../../../app/helpers', () => ({
  ...jest.requireActual('../../../../../app/helpers'),
  getSchemes: jest.fn()
}))

const cheerio = require('cheerio')
const { getSchemeNames } = require('ffc-pay-schemes')
const { applicationAdmin, debtDataViewer } = require('../../../../../app/auth/permissions')
const { createServer } = require('../../../../../app/server')
const { captureDebtData } = require('../../../../../app/request-editor/debt')
const { getSchemes } = require('../../../../../app/helpers')
const { REQUEST_EDITOR_PATHS } = require('../../../../../app/constants/paths')
const { ADMINISTRATIVE, IRREGULAR } = require('../../../../../app/constants/request-editor/debt-types')
const {
  MIN_FRN,
  MAX_FRN,
  MAX_NET_VALUE,
  MAX_DAY,
  MAX_MONTH,
  MIN_DEBT_YEAR,
  MAX_AGREEMENT_LENGTH
} = require('../../../../../app/constants/min-max-values')
const {
  INVALID_FRN_ERROR,
  FRN_NOT_NUMERIC_ERROR,
  NET_VALUE_NEGATIVE_ERROR,
  NET_VALUE_TOO_HIGH_ERROR,
  NET_VALUE_NOT_NUMERIC_ERROR,
  INVALID_DEBT_TYPE_ERROR,
  SCHEME_NOT_SUPPORTED_ERROR,
  NO_SCHEME_SELECTED_ERROR,
  INVALID_AGREEMENT_OR_CLAIM_ERROR,
  AGREEMENT_OR_CLAIM_TOO_LONG_ERROR,
  DEBT_DAY_TOO_HIGH_ERROR,
  DEBT_MONTH_TOO_HIGH_ERROR,
  DEBT_YEAR_TOO_HIGH_ERROR,
  DEBT_YEAR_TOO_LOW_ERROR,
  INVALID_DEBT_DAY_ERROR
} = require('../../../../../app/constants/validation-errors')
const { FRN } = require('../../../../mocks/values/frn')
const getCrumbs = require('../../../../helpers/get-crumbs')

const url = REQUEST_EDITOR_PATHS.CAPTURE_DEBT
const confirmUrl = REQUEST_EDITOR_PATHS.CAPTURE_DEBT_CONFIRM

const schemeNames = Object.values(getSchemeNames())
const [validScheme] = schemeNames
const yearNow = new Date().getFullYear()

const validPayload = {
  scheme: validScheme,
  frn: FRN,
  applicationIdentifier: 'SIP000000000001',
  net: '100.50',
  debtType: ADMINISTRATIVE,
  'debt-discovered-day': '12',
  'debt-discovered-month': '8',
  'debt-discovered-year': '2023'
}

const invalidCases = [
  { name: 'non-numeric frn', override: { frn: 'abc' }, message: FRN_NOT_NUMERIC_ERROR },
  { name: 'frn below minimum', override: { frn: MIN_FRN - 1 }, message: INVALID_FRN_ERROR },
  { name: 'frn above maximum', override: { frn: MAX_FRN + 1 }, message: INVALID_FRN_ERROR },
  { name: 'unsupported scheme', override: { scheme: 'NOT-A-SCHEME' }, message: SCHEME_NOT_SUPPORTED_ERROR },
  { name: 'missing scheme', override: { scheme: undefined }, message: NO_SCHEME_SELECTED_ERROR },
  { name: 'invalid agreement characters', override: { applicationIdentifier: 'bad id!' }, message: INVALID_AGREEMENT_OR_CLAIM_ERROR },
  { name: 'empty agreement', override: { applicationIdentifier: '' }, message: INVALID_AGREEMENT_OR_CLAIM_ERROR },
  { name: 'agreement too long', override: { applicationIdentifier: 'x'.repeat(MAX_AGREEMENT_LENGTH + 1) }, message: AGREEMENT_OR_CLAIM_TOO_LONG_ERROR },
  { name: 'negative net', override: { net: '-5' }, message: NET_VALUE_NEGATIVE_ERROR },
  { name: 'net too high', override: { net: `${MAX_NET_VALUE + 1}` }, message: NET_VALUE_TOO_HIGH_ERROR },
  { name: 'non-numeric net', override: { net: 'abc' }, message: NET_VALUE_NOT_NUMERIC_ERROR },
  { name: 'unknown debt type', override: { debtType: 'unknown' }, message: INVALID_DEBT_TYPE_ERROR },
  { name: 'missing debt type', override: { debtType: undefined }, message: INVALID_DEBT_TYPE_ERROR },
  { name: 'day too high', override: { 'debt-discovered-day': `${MAX_DAY + 1}` }, message: DEBT_DAY_TOO_HIGH_ERROR },
  { name: 'non-numeric day', override: { 'debt-discovered-day': 'x' }, message: INVALID_DEBT_DAY_ERROR },
  { name: 'month too high', override: { 'debt-discovered-month': `${MAX_MONTH + 1}` }, message: DEBT_MONTH_TOO_HIGH_ERROR },
  { name: 'year in the future', override: { 'debt-discovered-year': `${yearNow + 1}` }, message: DEBT_YEAR_TOO_HIGH_ERROR },
  { name: 'year too low', override: { 'debt-discovered-year': `${MIN_DEBT_YEAR - 1}` }, message: DEBT_YEAR_TOO_LOW_ERROR }
]

let server
let auth

const mockSchemes = () => {
  getSchemes.mockResolvedValue(schemeNames.map(schemeName => ({ schemeName })))
}

const loadPage = async (requestUrl, authOverride) => {
  const res = await server.inject({ method: 'GET', url: requestUrl, auth: authOverride })
  return { res, $: cheerio.load(res.payload) }
}

describe('Capture debt', () => {
  beforeEach(async () => {
    auth = { strategy: 'session-auth', credentials: { scope: [applicationAdmin] } }
    jest.clearAllMocks()
    mockSchemes()
    server = await createServer()
    await server.initialize()
  })

  afterEach(async () => {
    await server.stop()
  })

  const post = async (path, body, overrideCrumb) => {
    const { cookieCrumb, viewCrumb } = await getCrumbs(mockSchemes, server, url, auth)
    return server.inject({
      method: 'POST',
      url: path,
      auth,
      payload: { crumb: overrideCrumb ?? viewCrumb, ...body },
      headers: { cookie: `crumb=${cookieCrumb}` }
    })
  }

  describe('GET', () => {
    test.each([[applicationAdmin], [debtDataViewer]])('loads page for scope %s', async (scope) => {
      auth.credentials.scope = [scope]

      const { res } = await loadPage(url, auth)

      expect(res.statusCode).toBe(200)
      expect(getSchemes).toHaveBeenCalled()
    })

    test('prefills the form from query params', async () => {
      const query = new URLSearchParams({
        scheme: validScheme,
        frn: `${FRN}`,
        applicationIdentifier: 'SIP000000000001',
        net: '100.50',
        debtType: IRREGULAR,
        'debt-discovered-day': '12',
        'debt-discovered-month': '8',
        'debt-discovered-year': '2023'
      })

      const { res, $ } = await loadPage(`${url}?${query}`, auth)

      expect(res.statusCode).toBe(200)
      expect($('input[name="frn"]').val()).toBe(`${FRN}`)
      expect($('input[name="applicationIdentifier"]').val()).toBe('SIP000000000001')
      expect($('input[name="net"]').val()).toBe('100.50')
    })

    test('returns 403 with no permission', async () => {
      auth.credentials.scope = []

      const { res } = await loadPage(url, auth)

      expect(res.statusCode).toBe(403)
    })

    test('redirects to login without auth', async () => {
      const { res } = await loadPage(url)

      expect(res.statusCode).toBe(302)
      expect(res.headers.location).toBe('/login')
    })
  })

  describe('POST confirm', () => {
    test.each([ADMINISTRATIVE, IRREGULAR])('valid payload with debt type %s renders the confirmation page', async (debtType) => {
      const res = await post(confirmUrl, { ...validPayload, debtType })

      expect(res.statusCode).toBe(200)
      expect(captureDebtData).not.toHaveBeenCalled()
    })

    test.each(invalidCases)('returns 400 with schema message for $name', async ({ override, message }) => {
      const res = await post(confirmUrl, { ...validPayload, ...override })
      const $ = cheerio.load(res.payload)

      expect(res.statusCode).toBe(400)
      expect($('.govuk-error-summary__title').text()).toMatch('There is a problem')
      expect($('body').text()).toContain(message)
    })

    test('impossible date (31 February) returns 400', async () => {
      const res = await post(confirmUrl, {
        ...validPayload,
        'debt-discovered-day': '31',
        'debt-discovered-month': '2'
      })

      expect(res.statusCode).toBe(400)
    })

    test('403 when crumb invalid', async () => {
      const res = await post(confirmUrl, validPayload, 'invalid')

      expect(res.statusCode).toBe(403)
    })
  })

  describe('POST capture', () => {
    test('valid payload captures debt and redirects with debtAdded flag', async () => {
      const res = await post(url, validPayload)

      expect(captureDebtData).toHaveBeenCalledTimes(1)
      expect(res.statusCode).toBe(302)
      expect(res.headers.location).toBe(`${REQUEST_EDITOR_PATHS.CAPTURE}?debtAdded=true`)
    })

    test.each(invalidCases)('returns 400 and does not capture for $name', async ({ override }) => {
      const res = await post(url, { ...validPayload, ...override })

      expect(res.statusCode).toBe(400)
      expect(captureDebtData).not.toHaveBeenCalled()
    })

    test('impossible date (31 February) returns 400 and does not capture', async () => {
      const res = await post(url, {
        ...validPayload,
        'debt-discovered-day': '31',
        'debt-discovered-month': '2'
      })

      expect(res.statusCode).toBe(400)
      expect(captureDebtData).not.toHaveBeenCalled()
    })

    test('403 when crumb invalid', async () => {
      const res = await post(url, validPayload, 'invalid')

      expect(res.statusCode).toBe(403)
      expect(captureDebtData).not.toHaveBeenCalled()
    })

    test.each([
      { method: 'POST', path: url },
      { method: 'POST', path: confirmUrl }
    ])('$method $path returns 403 with no permission and redirects to login without auth', async ({ method, path }) => {
      const noPermission = await server.inject({
        method,
        url: path,
        auth: { strategy: 'session-auth', credentials: { scope: [] } }
      })
      const noAuth = await server.inject({ method, url: path })

      expect(noPermission.statusCode).toBe(403)
      expect(noAuth.statusCode).toBe(302)
      expect(noAuth.headers.location).toBe('/login')
    })
  })
})
