jest.mock('../../../../../app/api')
jest.mock('../../../../../app/auth')
jest.mock('../../../../../app/request-editor/debt')
jest.mock('../../../../../app/helpers', () => ({
  ...jest.requireActual('../../../../../app/helpers'),
  convertToCSV: jest.fn()
}))

const cheerio = require('cheerio')
const { getSchemeNames } = require('ffc-pay-schemes')
const config = require('../../../../../app/config')
const { applicationAdmin, debtDataViewer } = require('../../../../../app/auth/permissions')
const { createServer } = require('../../../../../app/server')
const { getDebts, deleteDebt, mapExtract } = require('../../../../../app/request-editor/debt')
const { convertToCSV } = require('../../../../../app/helpers')
const { REQUEST_EDITOR_PATHS } = require('../../../../../app/constants/paths')
const { DEFAULT_PAGE, DEFAULT_PER_PAGE } = require('../../../../../app/constants/default-pagination-values')
const { SCHEME_NOT_SUPPORTED_ERROR, INVALID_FRN_ERROR } = require('../../../../../app/constants/validation-errors')
const { FRN } = require('../../../../mocks/values/frn')
const getCrumbs = require('../../../../helpers/get-crumbs')
const frnErrorCases = require('../../../../helpers/frn-error-cases')

const url = REQUEST_EDITOR_PATHS.CAPTURE
const [validScheme] = Object.values(getSchemeNames())

let server
let auth

const mockDebts = () => {
  getDebts.mockResolvedValue({ rows: [], count: 0 })
}

const loadPage = async (requestUrl, authOverride) => {
  const res = await server.inject({ method: 'GET', url: requestUrl, auth: authOverride })
  return { res, $: cheerio.load(res.payload) }
}

describe('Capture', () => {
  beforeEach(async () => {
    auth = { strategy: 'session-auth', credentials: { scope: [applicationAdmin] } }
    jest.clearAllMocks()
    mockDebts()
    server = await createServer()
    await server.initialize()
  })

  afterEach(async () => {
    await server.stop()
  })

  const postReq = async (path, body, overrideCrumb) => {
    const { cookieCrumb, viewCrumb } = await getCrumbs(mockDebts, server, url, auth)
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
    })

    test('requests debts with default pagination', async () => {
      await loadPage(url, auth)

      expect(getDebts).toHaveBeenCalledWith({
        includeAttached: true,
        page: DEFAULT_PAGE,
        pageSize: DEFAULT_PER_PAGE,
        usePagination: true,
        frn: undefined,
        scheme: undefined
      })
    })

    test('passes frn and scheme filters to the query', async () => {
      const { res } = await loadPage(`${url}?frn=${FRN}&scheme=${validScheme}&debtAdded=true&debtDeleted=true`, auth)

      expect(res.statusCode).toBe(200)
      expect(getDebts).toHaveBeenCalledWith(expect.objectContaining({ frn: `${FRN}`, scheme: validScheme }))
    })

    test('returns 403 with no permission', async () => {
      auth.credentials.scope = []

      const { res } = await loadPage(url, auth)

      expect(res.statusCode).toBe(403)
      expect(getDebts).not.toHaveBeenCalled()
    })

    test('redirects to login without auth', async () => {
      const { res } = await loadPage(url)

      expect(res.statusCode).toBe(302)
      expect(res.headers.location).toBe('/login')
    })
  })

  describe('POST search', () => {
    test.each([
      ['frn only', { frn: FRN }],
      ['scheme only', { scheme: validScheme }],
      ['frn and scheme', { frn: FRN, scheme: validScheme }],
      ['empty frn and scheme (both optional)', { frn: '', scheme: '' }]
    ])('valid payload redirects back to the page: %s', async (_name, body) => {
      const res = await postReq(url, body)

      expect(res.statusCode).toBe(302)
      expect(res.headers.location).toContain(url)
    })

    test.each(frnErrorCases.filter(c => c.frn !== undefined))(
      'returns 400 with schema message for $name frn',
      async ({ frn }) => {
        const res = await postReq(url, { frn })
        const $ = cheerio.load(res.payload)

        expect(res.statusCode).toBe(400)
        expect($('.govuk-error-summary__title').text()).toMatch('There is a problem')
        expect($('body').text()).toContain(INVALID_FRN_ERROR)
      }
    )

    test('unsupported scheme returns 400 with schema message', async () => {
      const res = await postReq(url, { scheme: 'NOT-A-SCHEME' })
      const $ = cheerio.load(res.payload)

      expect(res.statusCode).toBe(400)
      expect($('body').text()).toContain(SCHEME_NOT_SUPPORTED_ERROR)
    })

    test.each([
      { crumb: 'invalid' },
      { crumb: undefined }
    ])('403 when crumb invalid: %p', async ({ crumb }) => {
      const { cookieCrumb } = await getCrumbs(mockDebts, server, url, auth)

      const res = await server.inject({
        method: 'POST',
        url,
        auth,
        payload: { crumb, frn: FRN },
        headers: { cookie: `crumb=${cookieCrumb}` }
      })

      expect(res.statusCode).toBe(403)
    })

    test.each([
      { method: 'POST', url: REQUEST_EDITOR_PATHS.CAPTURE },
      { method: 'POST', url: REQUEST_EDITOR_PATHS.CAPTURE_DELETE_CONFIRM },
      { method: 'POST', url: REQUEST_EDITOR_PATHS.CAPTURE_DELETE },
      { method: 'GET', url: REQUEST_EDITOR_PATHS.CAPTURE_EXTRACT }
    ])('$method $url returns 403 with no permission and redirects to login without auth', async ({ method, url: path }) => {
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

  describe('POST delete confirm', () => {
    test('renders confirmation page', async () => {
      const res = await postReq(REQUEST_EDITOR_PATHS.CAPTURE_DELETE_CONFIRM, {
        debtdataid: 1,
        frn: FRN,
        scheme: validScheme
      })

      expect(res.statusCode).toBe(200)
    })
  })

  describe('POST delete', () => {
    test('deletes the debt and redirects with debtDeleted flag', async () => {
      const res = await postReq(REQUEST_EDITOR_PATHS.CAPTURE_DELETE, { debtDataId: 1 })

      expect(deleteDebt).toHaveBeenCalledWith(1)
      expect(res.statusCode).toBe(302)
      expect(res.headers.location).toBe(`${url}?debtDeleted=true`)
    })

    test.each([
      { debtDataId: 'abc' },
      { debtDataId: 1.5 },
      { debtDataId: undefined }
    ])('returns 400 and does not delete for invalid payload: %p', async (body) => {
      const res = await postReq(REQUEST_EDITOR_PATHS.CAPTURE_DELETE, body)

      expect(res.statusCode).toBe(400)
      expect(deleteDebt).not.toHaveBeenCalled()
    })
  })

  describe('GET extract', () => {
    const extractUrl = REQUEST_EDITOR_PATHS.CAPTURE_EXTRACT

    test('returns CSV download with BOM and headers', async () => {
      const rows = [{ id: 1 }]
      getDebts.mockResolvedValue({ rows })
      mapExtract.mockReturnValue([{ frn: FRN }])
      convertToCSV.mockReturnValue('frn\n1234567890')

      const { res } = await loadPage(extractUrl, auth)

      expect(getDebts).toHaveBeenCalledWith({
        includeAttached: true,
        page: DEFAULT_PAGE,
        pageSize: DEFAULT_PER_PAGE,
        usePagination: false
      })
      expect(mapExtract).toHaveBeenCalledWith(rows)
      expect(res.statusCode).toBe(200)
      expect(res.headers['content-type']).toContain('text/csv')
      expect(res.headers['cache-control']).toBe('no-cache')
      expect(res.headers['content-disposition']).toContain(config.debtsReportName)
      expect(res.payload.charCodeAt(0)).toBe(0xFEFF)
      expect(res.payload).toContain('frn')
    })

    test.each([
      ['no rows returned', { count: 0 }, undefined],
      ['empty CSV generated', { rows: [{ id: 1 }] }, '']
    ])('renders report unavailable view when %s', async (_name, debts, csv) => {
      getDebts.mockResolvedValue(debts)
      mapExtract.mockReturnValue([])
      convertToCSV.mockReturnValue(csv)

      const { res } = await loadPage(extractUrl, auth)

      expect(res.statusCode).toBe(200)
      expect(res.headers['content-type']).toContain('text/html')
    })
  })
})
