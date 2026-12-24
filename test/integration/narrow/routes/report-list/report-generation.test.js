const { Readable } = require('stream')
const Hapi = require('@hapi/hapi')

jest.mock('../../../../../app/cache', () => ({
  get: jest.fn(),
  set: jest.fn(),
  drop: jest.fn()
}))

jest.mock('../../../../../app/reporting', () => ({
  generateReport: jest.fn()
}))

jest.mock('../../../../../app/reporting/set-status-callback', () => ({
  setStatusCallback: jest.fn()
}))

const { get } = require('../../../../../app/cache')
const { generateReport } = require('../../../../../app/reporting')
const {
  setStatusCallback
} = require('../../../../../app/reporting/set-status-callback')

const routes = require('../../../../../app/routes/report-list/report-generation')

describe('Report Generation Routes', () => {
  let server

  beforeAll(async () => {
    server = Hapi.server({ port: 0 })

    server.route(
      routes.map(route => ({
        ...route,
        options: {
          ...route.options,
          auth: false
        }
      }))
    )

    await server.initialize()
  })

  afterAll(async () => {
    await server.stop()
  })

  beforeEach(() => {
    jest.clearAllMocks()
    setStatusCallback.mockReturnValue(jest.fn())
  })

  const createFakeStream = content =>
    Readable.from(
      [Buffer.from(content)],
      { objectMode: false }
    )

  test('GET download returns 202 if report not ready', async () => {
    get.mockResolvedValue({
      status: 'preparing'
    })

    const res = await server.inject({
      method: 'GET',
      url: '/download-report-list/generation/download/job123'
    })

    expect(res.statusCode).toBe(202)
    expect(res.payload).toBe('Report not ready')

    expect(get).toHaveBeenCalledWith(
      expect.any(Object),
      'job123'
    )

    expect(generateReport).not.toHaveBeenCalled()
  })

  test('returns 500 if generateReport fails', async () => {
    get.mockResolvedValue({
      status: 'download',
      reportType: 'example',
      returnedFilename: 'returned.csv',
      reportFilename: 'final.csv'
    })

    generateReport.mockResolvedValue(null)

    const res = await server.inject({
      method: 'GET',
      url: '/download-report-list/generation/download/job-failed'
    })

    expect(res.statusCode).toBe(500)
    expect(res.payload).toBe('Report generation failed')

    expect(generateReport).toHaveBeenCalledWith(
      'returned.csv',
      'example',
      expect.any(Function)
    )
  })

  test('streams CSV if report is ready', async () => {
    const fakeStream = createFakeStream('some,data\n')

    get.mockResolvedValue({
      status: 'download',
      reportType: 'example',
      returnedFilename: 'returned.csv',
      reportFilename: 'final.csv'
    })

    generateReport.mockResolvedValue(fakeStream)

    const res = await server.inject({
      method: 'GET',
      url: '/download-report-list/generation/download/job-ready'
    })

    expect(get).toHaveBeenCalledWith(
      expect.any(Object),
      'job-ready'
    )

    expect(setStatusCallback).toHaveBeenCalled()

    expect(generateReport).toHaveBeenCalledWith(
      'returned.csv',
      'example',
      expect.any(Function)
    )

    expect(res.statusCode).toBe(200)

    expect(res.headers['content-type']).toBe(
      'text/csv; charset=utf-8'
    )

    expect(res.headers['content-disposition']).toBe(
      'attachment; filename="final.csv"'
    )

    expect(res.payload).toContain('some,data')
  })

  test('calls setStatusCallback correctly with report context', async () => {
    const fakeStream = createFakeStream('some,data\n')

    get.mockResolvedValue({
      status: 'download',
      reportType: 'example',
      returnedFilename: 'returned.csv',
      reportFilename: 'final.csv',
      schemeName: 'SFI-23'
    })

    const mockCallback = jest.fn()

    setStatusCallback.mockReturnValue(mockCallback)

    generateReport.mockImplementation(
      async (filename, type, onComplete) => {
        await onComplete()
        return fakeStream
      }
    )

    const res = await server.inject({
      method: 'GET',
      url: '/download-report-list/generation/download/job-callback'
    })

    expect(get).toHaveBeenCalledWith(
      expect.any(Object),
      'job-callback'
    )

    expect(setStatusCallback).toHaveBeenCalledWith(
      expect.any(Object),
      'job-callback',
      {
        reportType: 'example',
        reportFilename: 'final.csv',
        schemeName: 'SFI-23'
      }
    )

    expect(generateReport).toHaveBeenCalledWith(
      'returned.csv',
      'example',
      mockCallback
    )

    expect(mockCallback).toHaveBeenCalled()

    expect(res.statusCode).toBe(200)
    expect(res.payload).toContain('some,data')
  })
})
