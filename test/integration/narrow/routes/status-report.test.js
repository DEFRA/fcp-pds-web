jest.mock('../../../../app/storage', () => ({
  getReportsByYearAndType: jest.fn(),
  getStatusReport: jest.fn()
}))
jest.mock('../../../../app/auth')

const { Readable } = require('node:stream')
const cheerio = require('cheerio')
const { STATEMENT_PATHS } = require('../../../../app/constants/paths')
const { getReportsByYearAndType, getStatusReport } = require('../../../../app/storage')
const { statementViewer, applicationAdmin, closureViewer } = require('../../../../app/auth/permissions')
const { createServer } = require('../../../../app/server')
const { testPageAccess } = require('../../../helpers/test-page-access')

const REPORT_LIST = {
  STATUS: STATEMENT_PATHS.STATUS_REPORT,
  STATUS_SEARCH: STATEMENT_PATHS.STATUS_REPORT_SEARCH,
  STATUS_DOWNLOAD: STATEMENT_PATHS.STATUS_REPORT_DOWNLOAD,
  STATUS_DOWNLOAD_PREPARE: STATEMENT_PATHS.STATUS_REPORT_DOWNLOAD_PREPARE
}

describe('Status Report Routes', () => {
  let server

  beforeEach(async () => {
    server = await createServer()
    await server.initialize()
  })

  afterEach(async () => {
    await server.stop()
    jest.clearAllMocks()
  })

  const getAuth = (scopes) => {
    return { strategy: 'session-auth', credentials: { scope: scopes } }
  }

  const loadPayload = (payload) => {
    return cheerio.load(payload)
  }

  const getSchemeRadios = ($) => {
    return $('input[name="select-type"]').map((_, el) => {
      return { value: $(el).attr('value'), label: $(el).siblings('label').text().trim() }
    }).get()
  }

  testPageAccess(() => server, () => getAuth([statementViewer]), 'GET', REPORT_LIST.STATUS, 'Payment statement status report')

  describe('GET /status-report', () => {
    test.each([
      ['statement viewer', statementViewer],
      ['application admin', applicationAdmin]
    ])('%s sees all scheme types', async (_name, scope) => {
      const res = await server.inject({
        method: 'GET',
        url: REPORT_LIST.STATUS,
        auth: getAuth([scope])
      })

      expect(res.statusCode).toBe(200)
      const $ = loadPayload(res.payload)
      expect(getSchemeRadios($)).toEqual([
        { value: 'sustainable-farming-incentive', label: 'SFI-23' },
        { value: 'delinked-payment-statement', label: 'Delinked' }
      ])
    })

    test('returns 403 if user does not have a statement role', async () => {
      const res = await server.inject({
        method: 'GET',
        url: REPORT_LIST.STATUS,
        auth: getAuth([closureViewer])
      })

      expect(res.statusCode).toBe(403)
    })
  })

  describe('GET /status-report/search', () => {
    test('renders report rows for selected scheme', async () => {
      const mockReports = [
        {
          name: 'sfi-2025-01-15.csv',
          date: new Date('2025-01-15'),
          type: 'sustainable-farming-incentive',
          contentLength: 5242880
        },
        {
          name: 'sfi-2025-01-14.csv',
          date: new Date('2025-01-14'),
          type: 'sustainable-farming-incentive',
          contentLength: 2097152
        }
      ]
      getReportsByYearAndType.mockResolvedValue(mockReports)

      const res = await server.inject({
        method: 'GET',
        url: `${REPORT_LIST.STATUS_SEARCH}?select-type=sustainable-farming-incentive`,
        auth: getAuth([statementViewer])
      })

      expect(res.statusCode).toBe(200)
      const $ = loadPayload(res.payload)
      expect($('h1').text()).toContain('SFI-23 statement status reports')
      expect($('h2').text()).toContain('Available reports')

      const rows = $('.status-report-row')
      expect(rows.length).toBe(2)

      const firstRow = rows.eq(0)
      expect(firstRow.find('.govuk-link').text()).toContain('15 January 2025', 'CSV', '5.0 MB')

      const secondRow = rows.eq(1)
      expect(secondRow.find('.govuk-link').text()).toContain('14 January 2025', 'CSV', '2.0 MB')
    })

    test('renders empty state when no reports available', async () => {
      getReportsByYearAndType.mockResolvedValue([])

      const res = await server.inject({
        method: 'GET',
        url: `${REPORT_LIST.STATUS_SEARCH}?select-type=sustainable-farming-incentive`,
        auth: getAuth([statementViewer])
      })

      expect(res.statusCode).toBe(200)
      const $ = loadPayload(res.payload)
      expect($('p.govuk-body').last().text()).toContain('No reports are available for this scheme')
    })

    test('returns 400 if scheme is not provided', async () => {
      const res = await server.inject({
        method: 'GET',
        url: `${REPORT_LIST.STATUS_SEARCH}`,
        auth: getAuth([statementViewer])
      })

      expect(res.statusCode).toBe(400)
      expect(res.result.message).toContain('A scheme is required to search for status reports')
    })

    test('includes start new search link', async () => {
      getReportsByYearAndType.mockResolvedValue([])

      const res = await server.inject({
        method: 'GET',
        url: `${REPORT_LIST.STATUS_SEARCH}?select-type=sustainable-farming-incentive`,
        auth: getAuth([statementViewer])
      })

      const $ = loadPayload(res.payload)
      const searchLink = $('a:contains("start a new search")')
      expect(searchLink.attr('href')).toBe('/status-report')
    })

    test('report rows link to prepare page with filename and scheme', async () => {
      const mockReports = [
        {
          name: 'sfi-2025-01-15.csv',
          date: new Date('2025-01-15'),
          type: 'sustainable-farming-incentive',
          contentLength: 5242880
        }
      ]
      getReportsByYearAndType.mockResolvedValue(mockReports)

      const res = await server.inject({
        method: 'GET',
        url: `${REPORT_LIST.STATUS_SEARCH}?select-type=sustainable-farming-incentive`,
        auth: getAuth([statementViewer])
      })

      const $ = loadPayload(res.payload)
      const reportLink = $('.status-report-row .govuk-link').first()
      expect(reportLink.attr('href')).toContain('/status-report/download/prepare')
      expect(reportLink.attr('href')).toContain('file-name=')
      expect(reportLink.attr('href')).toContain('scheme=SFI-23')
    })
  })

  describe('GET /status-report/download/prepare', () => {
    test('renders preparing message and shows scheme name', async () => {
      const res = await server.inject({
        method: 'GET',
        url: `${REPORT_LIST.STATUS_DOWNLOAD_PREPARE}?file-name=sfi-report-2025-01-15.csv&scheme=SFI-23`,
        auth: getAuth([statementViewer])
      })

      expect(res.statusCode).toBe(200)
      const $ = loadPayload(res.payload)
      expect($('h1').text()).toContain('Preparing your report')
      expect($('#preparing-message').text()).toContain('The report is being prepared and will begin downloading to your device')
      expect($('#preparing-message').text()).toContain('larger files may take longer')
    })

    test('includes download complete success banner (hidden initially)', async () => {
      const res = await server.inject({
        method: 'GET',
        url: `${REPORT_LIST.STATUS_DOWNLOAD_PREPARE}?file-name=sfi-report-2025-01-15.csv&scheme=SFI-23`,
        auth: getAuth([statementViewer])
      })

      const $ = loadPayload(res.payload)
      const banner = $('#download-complete')
      expect(banner.attr('hidden')).toBeDefined()
      expect(banner.find('.govuk-notification-banner__heading').text()).toContain('Download complete')
    })

    test('displays correct filename and scheme in success message', async () => {
      const res = await server.inject({
        method: 'GET',
        url: `${REPORT_LIST.STATUS_DOWNLOAD_PREPARE}?file-name=sfi-report-2025-01-15.csv&scheme=SFI-23`,
        auth: getAuth([statementViewer])
      })

      const $ = loadPayload(res.payload)
      const successText = $('#download-complete .govuk-body').text().replace(/\s+/g, ' ').trim()
      expect(successText).toContain('sfi-report-2025-01-15.csv')
      expect(successText).toContain('SFI-23')
      expect(successText).toContain('successfully downloaded')
    })

    test('does not include start new search link on prepare page', async () => {
      const res = await server.inject({
        method: 'GET',
        url: `${REPORT_LIST.STATUS_DOWNLOAD_PREPARE}?file-name=sfi-report.csv&scheme=SFI-23`,
        auth: getAuth([statementViewer])
      })

      const $ = loadPayload(res.payload)
      const searchLink = $('a:contains("Start a new search")')
      expect(searchLink.length).toBe(0)
    })

    test('returns 400 if file-name not provided', async () => {
      const res = await server.inject({
        method: 'GET',
        url: `${REPORT_LIST.STATUS_DOWNLOAD_PREPARE}?scheme=SFI-23`,
        auth: getAuth([statementViewer])
      })

      expect(res.statusCode).toBe(400)
      expect(res.result.message).toContain('A report filename is required')
    })
  })

  describe('GET /status-report/download', () => {
    test('streams CSV report for download', async () => {
      getStatusReport.mockResolvedValue({ readableStreamBody: Readable.from(['csv content'], { objectMode: false }) })

      const res = await server.inject({
        method: 'GET',
        url: `${REPORT_LIST.STATUS_DOWNLOAD}?file-name=${encodeURIComponent('reports/test-file.csv')}`,
        auth: getAuth([statementViewer])
      })

      expect(res.statusCode).toBe(200)
      expect(getStatusReport).toHaveBeenCalledWith('reports/test-file.csv')
      expect(res.headers['content-type']).toContain('text/csv')
      expect(res.headers['content-disposition']).toBe('attachment; filename="test-file.csv"')
      expect(res.payload).toBe('csv content')
    })

    test('streams PDF guidance with a PDF content type', async () => {
      getStatusReport.mockResolvedValue({ readableStreamBody: Readable.from(['pdf content'], { objectMode: false }) })

      const res = await server.inject({
        method: 'GET',
        url: `${REPORT_LIST.STATUS_DOWNLOAD}?file-name=${encodeURIComponent('reports/guidance.pdf')}`,
        auth: getAuth([statementViewer])
      })

      expect(res.statusCode).toBe(200)
      expect(res.headers['content-type']).toContain('application/pdf')
      expect(res.headers['content-disposition']).toBe('attachment; filename="guidance.pdf"')
    })

    test('renders unavailable page when the report cannot be retrieved', async () => {
      jest.spyOn(console, 'error').mockImplementation(() => {})
      getStatusReport.mockRejectedValue(new Error('BlobNotFound'))

      const res = await server.inject({
        method: 'GET',
        url: `${REPORT_LIST.STATUS_DOWNLOAD}?file-name=missing.csv`,
        auth: getAuth([statementViewer])
      })

      expect(res.statusCode).toBe(200)
      const $ = loadPayload(res.payload)
      expect($('h1').text()).toContain('Statement status report unavailable')
    })

    test('returns 400 if file-name not provided', async () => {
      const res = await server.inject({
        method: 'GET',
        url: `${REPORT_LIST.STATUS_DOWNLOAD}`,
        auth: getAuth([statementViewer])
      })

      expect(res.statusCode).toBe(400)
      expect(res.result.message).toContain('A report filename is required')
    })

    test('returns 403 if user does not have a statement role', async () => {
      const res = await server.inject({
        method: 'GET',
        url: `${REPORT_LIST.STATUS_DOWNLOAD}?file-name=test.csv`,
        auth: getAuth([closureViewer])
      })

      expect(res.statusCode).toBe(403)
    })
  })

  describe('formatFileSize - via report rows', () => {
    const injectSearch = (contentLength) => {
      getReportsByYearAndType.mockResolvedValue([{
        name: 'report.csv',
        date: new Date('2025-01-15'),
        contentLength
      }])
      return server.inject({
        method: 'GET',
        url: `${REPORT_LIST.STATUS_SEARCH}?select-type=sustainable-farming-incentive`,
        auth: getAuth([statementViewer])
      })
    }

    test('formats file size in bytes when less than 1 KB', async () => {
      const res = await injectSearch(512)
      const $ = loadPayload(res.payload)
      expect($('.status-report-row').first().text()).toContain('512 B')
    })

    test('formats file size in KB when less than 1 MB', async () => {
      const res = await injectSearch(10240)
      const $ = loadPayload(res.payload)
      expect($('.status-report-row').first().text()).toContain('10.0 KB')
    })

    test('formats file size in GB when 1 GB or larger', async () => {
      const res = await injectSearch(2147483648)
      const $ = loadPayload(res.payload)
      expect($('.status-report-row').first().text()).toContain('2.0 GB')
    })

    test('returns 0 B for zero contentLength', async () => {
      const res = await injectSearch(0)
      const $ = loadPayload(res.payload)
      expect($('.status-report-row').first().text()).toContain('0 B')
    })

    test('returns 0 B for negative contentLength', async () => {
      const res = await injectSearch(-1024)
      const $ = loadPayload(res.payload)
      expect($('.status-report-row').first().text()).toContain('0 B')
    })
  })

  describe('getFileType - via report rows', () => {
    test('returns CSV for file with no extension', async () => {
      getReportsByYearAndType.mockResolvedValue([{
        name: 'report-no-extension',
        date: new Date('2025-01-15'),
        contentLength: 1024
      }])

      const res = await server.inject({
        method: 'GET',
        url: `${REPORT_LIST.STATUS_SEARCH}?select-type=sustainable-farming-incentive`,
        auth: getAuth([statementViewer])
      })

      const $ = loadPayload(res.payload)
      expect($('.status-report-row').first().text()).toContain('CSV')
    })
  })

  describe('getReportTitle - unknown scheme type', () => {
    test('uses the raw type as the display name when type is not in reportTypes', async () => {
      getReportsByYearAndType.mockResolvedValue([])

      const res = await server.inject({
        method: 'GET',
        url: `${REPORT_LIST.STATUS_SEARCH}?select-type=unknown-custom-type`,
        auth: getAuth([statementViewer])
      })

      expect(res.statusCode).toBe(200)
      const $ = loadPayload(res.payload)
      expect($('h1').text()).toContain('unknown-custom-type statement status reports')
    })
  })
})
