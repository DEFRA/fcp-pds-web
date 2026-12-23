jest.mock('../../../../app/auth')
jest.mock('../../../../app/api', () => ({
  postStatementPublisher: jest.fn().mockResolvedValue({ statusCode: 200 }),
  getStatementPublisherData: jest.fn()
}))
jest.mock('../../../../app/statements/statement-search', () => ({
  searchStatements: jest.fn(),
  downloadStatement: jest.fn()
}))

const { postStatementPublisher } = require('../../../../app/api')
const cheerio = require('cheerio')
const getCrumbs = require('../../../helpers/get-crumbs')
const { STATEMENT_PATHS } = require('../../../../app/constants/paths')
const { statementViewer, closureViewer } = require('../../../../app/auth/permissions')
const { createServer } = require('../../../../app/server')
const { searchStatements, downloadStatement } = require('../../../../app/statements/statement-search')
const { Readable } = require('node:stream')
const { testPageAccess } = require('../../../helpers/test-page-access')

const FILENAME = 'FFC_PaymentDelinkedStatement_DP_2024_1100021264_2025101508224868.pdf'
const STATEMENT = { filename: FILENAME, scheme: 'DP', year: '2024', frn: '1100021264', timestamp: '15-10-2025 08:22' }
const COMBINED_CRITERIA_ERROR = 'Search using either the full filename or individual criteria, not both'

describe('Statements routes', () => {
  let server
  let auth

  beforeEach(async () => {
    jest.clearAllMocks()
    jest.spyOn(console, 'error').mockImplementation(() => {})
    jest.spyOn(console, 'info').mockImplementation(() => {})
    auth = { strategy: 'session-auth', credentials: { scope: [statementViewer], account: { name: 'Test User' } } }
    server = await createServer()
    await server.initialize()
  })

  afterEach(async () => {
    await server.stop()
  })

  const getPage = async (url) => {
    const res = await server.inject({ method: 'GET', url, auth })
    return { res, $: cheerio.load(res.payload) }
  }

  testPageAccess(() => server, () => auth, 'GET', STATEMENT_PATHS.DOWNLOAD_STATEMENTS, 'Download payment statements')
  testPageAccess(() => server, () => auth, 'GET', `${STATEMENT_PATHS.STATEMENT_RESULTS}?frn=1100021264`)

  describe('GET /download-statements', () => {
    test('renders the statement schemes as radio options', async () => {
      const { $ } = await getPage(STATEMENT_PATHS.DOWNLOAD_STATEMENTS)

      expect($('input[name="schemeId"]')).toHaveLength(2)
      expect($('form').attr('action')).toBe('/download-statements')
      expect($('input[name="crumb"]').val()).toBeTruthy()
    })

    test('renders the search and clear buttons', async () => {
      const { $ } = await getPage(STATEMENT_PATHS.DOWNLOAD_STATEMENTS)

      expect($('#report-submit').text().trim()).toBe('Search')
      expect($('button.govuk-button--secondary').text().trim()).toBe('Clear')
    })

    test('renders breadcrumbs back to home', async () => {
      const { $ } = await getPage(STATEMENT_PATHS.DOWNLOAD_STATEMENTS)

      expect($('.govuk-breadcrumbs__list-item a').first().attr('href')).toBe('/')
      expect($('.govuk-breadcrumbs__list-item').last().text().trim()).toBe('Download payment statements')
    })
  })

  describe('POST /download-statements', () => {
    const postSearch = async (payload) => {
      const { viewCrumb, cookieCrumb } = await getCrumbs(() => {}, server, STATEMENT_PATHS.DOWNLOAD_STATEMENTS, auth)
      const res = await server.inject({
        method: 'POST',
        url: STATEMENT_PATHS.DOWNLOAD_STATEMENTS,
        auth,
        payload: { crumb: viewCrumb, ...payload },
        headers: { cookie: `crumb=${cookieCrumb}` }
      })
      return { res, $: cheerio.load(res.payload) }
    }

    test('redirects to the first page of results with the search criteria', async () => {
      const { res } = await postSearch({ frn: '1100021264', marketingYear: '2024', timestamp: '' })

      expect(res.statusCode).toBe(303)
      expect(res.headers.location).toBe('/statement-results?marketingYear=2024&frn=1100021264&pageNumber=0')
    })

    test('re-renders the form with an error when no criteria are provided', async () => {
      const { res, $ } = await postSearch({})

      expect(res.statusCode).toBe(400)
      expect($('.govuk-error-summary').text()).toContain('At least one search criterion must be provided')
    })

    test('re-renders the form with an error when filename and criteria are combined', async () => {
      const { res, $ } = await postSearch({ filename: FILENAME, frn: '1100021264' })

      expect(res.statusCode).toBe(400)
      expect($('.govuk-error-summary').text()).toContain(COMBINED_CRITERIA_ERROR)
    })

    test('links the error summary to the invalid field and keeps entered values', async () => {
      const { res, $ } = await postSearch({ frn: '123', marketingYear: '2024' })

      expect(res.statusCode).toBe(400)
      expect($('.govuk-error-summary a').attr('href')).toBe('#frn')
      expect($('#frn-error').text()).toContain('FRN must be greater than or equal to 1000000000')
      expect($('#frn').val()).toBe('123')
      expect($('#marketingYear').val()).toBe('2024')
    })
  })

  describe('GET /statement-results', () => {
    test('renders matching statements with download links', async () => {
      searchStatements.mockResolvedValue({ statements: [STATEMENT], totalCount: 1 })

      const { res, $ } = await getPage(`${STATEMENT_PATHS.STATEMENT_RESULTS}?frn=1100021264&pageNumber=0`)

      expect(res.statusCode).toBe(200)
      expect(searchStatements).toHaveBeenCalledWith(expect.objectContaining({ frn: 1100021264 }), 2500, 0, 'Test User')
      expect($('h1').text()).toBe('Statement search results')
      expect($('.govuk-table__body .govuk-table__row')).toHaveLength(1)
      expect($('.govuk-table__body a').attr('href')).toBe(`/download-statements/download/${FILENAME}`)
      expect($('.govuk-pagination')).toHaveLength(0)
    })

    test('renders pagination that submits the search form for the selected page', async () => {
      searchStatements.mockResolvedValue({ statements: [STATEMENT], totalCount: 6000 })

      const { $ } = await getPage(`${STATEMENT_PATHS.STATEMENT_RESULTS}?frn=1100021264&pageNumber=1`)

      expect(searchStatements).toHaveBeenCalledWith(expect.any(Object), 2500, 2500, 'Test User')
      expect($('title').text()).toContain('Page 2')
      expect($('#pagination-form input[name="frn"]').val()).toBe('1100021264')
      expect($('#pagination-form input[name="limit"]').val()).toBe('2500')
      expect($('.govuk-pagination__next a').attr('onclick')).toContain('.value = 2;')
      expect($('a[href="?limit=5000&pageNumber=0&frn=1100021264"]').text()).toBe('5000')
    })

    test('pagination form does not send the continuation token so the selected page is used', async () => {
      searchStatements.mockResolvedValue({ statements: [STATEMENT], continuationToken: '5000', totalCount: 6000 })

      const { $ } = await getPage(`${STATEMENT_PATHS.STATEMENT_RESULTS}?frn=1100021264&pageNumber=1`)

      expect($('#pagination-form input[name="continuationToken"]')).toHaveLength(0)
      expect($('.govuk-pagination__prev a').attr('onclick')).toContain('.value = 0;')
    })

    test('uses the selected records per page', async () => {
      searchStatements.mockResolvedValue({ statements: [STATEMENT], totalCount: 12000 })

      await getPage(`${STATEMENT_PATHS.STATEMENT_RESULTS}?frn=1100021264&limit=5000&pageNumber=2`)

      expect(searchStatements).toHaveBeenCalledWith(expect.any(Object), 5000, 10000, 'Test User')
    })

    test('renders the no results message when nothing matches', async () => {
      searchStatements.mockResolvedValue({ statements: [], totalCount: 0 })

      const { res } = await getPage(`${STATEMENT_PATHS.STATEMENT_RESULTS}?frn=1100021264`)

      expect(res.statusCode).toBe(200)
      expect(res.payload).toContain('No statements were found for the entered search criteria.')
    })

    test('renders the search error when the statement service fails', async () => {
      searchStatements.mockRejectedValue(new Error('Statement service unavailable'))

      const { res, $ } = await getPage(`${STATEMENT_PATHS.STATEMENT_RESULTS}?frn=1100021264`)

      expect(res.statusCode).toBe(200)
      expect($('.govuk-error-summary').text()).toContain('Statement service unavailable')
    })

    test('returns 400 with the validation error when the query is invalid', async () => {
      const { res, $ } = await getPage(`${STATEMENT_PATHS.STATEMENT_RESULTS}?frn=123`)

      expect(res.statusCode).toBe(400)
      expect(searchStatements).not.toHaveBeenCalled()
      expect($('.govuk-error-summary').text()).toContain('FRN must be greater than or equal to 1000000000')
    })
  })

  describe('GET /download-statements/download/{filename*}', () => {
    test('streams the statement PDF and logs the download request', async () => {
      downloadStatement.mockResolvedValue({ readableStreamBody: Readable.from(['pdf'], { objectMode: false }) })

      const { res } = await getPage(`/download-statements/download/${FILENAME}`)

      expect(res.statusCode).toBe(200)
      expect(res.headers['content-type']).toContain('application/pdf')
      expect(res.headers['content-disposition']).toBe(`attachment; filename="${FILENAME}"`)
      expect(downloadStatement).toHaveBeenCalledWith(FILENAME)
      expect(postStatementPublisher).toHaveBeenCalledWith('/requests', expect.objectContaining({
        username: 'Test User',
        searchTerms: { filename: FILENAME },
        type: 'Download'
      }), null)
    })

    test.each([
      ['a BlobNotFound code', { code: 'BlobNotFound' }],
      ['a 404 status', { statusCode: 404 }]
    ])('returns statement not found for %s', async (_name, props) => {
      downloadStatement.mockRejectedValue(Object.assign(new Error('not found'), props))

      const { res } = await getPage(`/download-statements/download/${FILENAME}`)

      expect(res.statusCode).toBe(404)
      expect(JSON.parse(res.payload)).toEqual({ error: 'Statement not found' })
    })

    test('returns access denied when storage denies access', async () => {
      downloadStatement.mockRejectedValue(Object.assign(new Error('denied'), { statusCode: 403 }))

      const { res } = await getPage(`/download-statements/download/${FILENAME}`)

      expect(res.statusCode).toBe(403)
      expect(JSON.parse(res.payload)).toEqual({ error: 'Access denied' })
    })

    test('returns a download error for unexpected failures', async () => {
      downloadStatement.mockRejectedValue(new Error('storage unavailable'))

      const { res } = await getPage(`/download-statements/download/${FILENAME}`)

      expect(res.statusCode).toBe(500)
      expect(JSON.parse(res.payload)).toEqual({ error: 'An error occurred while downloading the statement' })
    })

    test('does not download when the request log fails', async () => {
      postStatementPublisher.mockRejectedValueOnce(new Error('Client request error'))

      const { res } = await getPage(`/download-statements/download/${FILENAME}`)

      expect(res.statusCode).toBe(500)
      expect(downloadStatement).not.toHaveBeenCalled()
    })

    test('returns 403 without a statement role', async () => {
      const res = await server.inject({
        method: 'GET',
        url: `/download-statements/download/${FILENAME}`,
        auth: { strategy: 'session-auth', credentials: { scope: [closureViewer] } }
      })

      expect(res.statusCode).toBe(403)
    })
  })
})
