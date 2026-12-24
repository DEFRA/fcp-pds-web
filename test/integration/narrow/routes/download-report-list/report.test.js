const { Readable } = require('stream')
const Hapi = require('@hapi/hapi')

jest.mock('../../../../../app/holds', () => ({
  getHolds: jest.fn()
}))

jest.mock('../../../../../app/storage/pay-reports', () => ({
  getSuppressedReport: jest.fn()
}))

jest.mock('../../../../../app/config', () => ({
  storageConfig: {
    holdReportName: 'ffc-pay-hold-report.csv',
    suppressedReportName: 'ffc-pay-suppressed-report.csv'
  }
}))

const { getHolds } = require('../../../../../app/holds')
const { getSuppressedReport } = require('../../../../../app/storage/pay-reports')

const routes = require('../../../../../app/routes/download-report-list/report')

describe('Download Report List Routes', () => {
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

    server.decorate('toolkit', 'view', function (template) {
      return this.response(`<html>${template === 'hold-report-unavailable'
                ? 'Hold report unavailable'
                : template}</html>`)
    })

    await server.initialize()
  })

  afterAll(async () => {
    await server.stop()
  })

  beforeEach(() => {
    jest.clearAllMocks()
  })

  const createFakeStream = content =>
    Readable.from(
      [Buffer.from(content)],
      { objectMode: false }
    )

  test('GET suppressed payments returns CSV stream', async () => {
    getSuppressedReport.mockResolvedValue({
      readableStreamBody: createFakeStream('Hello')
    })

    const res = await server.inject({
      method: 'GET',
      url: '/download-report-list/suppressed-payments'
    })

    expect(res.statusCode).toBe(200)
    expect(res.headers['content-type']).toBe('text/csv; charset=utf-8')
    expect(res.payload).toBe('Hello')

    expect(getSuppressedReport).toHaveBeenCalledTimes(1)
  })

  test('GET holds returns CSV', async () => {
    getHolds.mockResolvedValue([{
      frn: '123',
      holdCategorySchemeName: 'Scheme 1',
      marketingYear: 2023,
      agreementNumber: 'AG123',
      contractNumber: 'CON123',
      holdCategoryName: 'Category 1',
      dateTimeAdded: '2025-01-01'
    }])

    const res = await server.inject({
      method: 'GET',
      url: '/download-report-list/holds'
    })

    expect(res.statusCode).toBe(200)
    expect(res.headers['content-type']).toBe('text/csv; charset=utf-8')
    expect(res.payload).toContain('123')
    expect(res.payload).toContain('Scheme 1')
  })

  test('GET holds handles default values', async () => {
    getHolds.mockResolvedValue([{
      frn: '456',
      holdCategorySchemeName: 'Scheme 2',
      marketingYear: undefined,
      agreementNumber: undefined,
      contractNumber: undefined,
      holdCategoryName: 'Category 2',
      dateTimeAdded: '2025-01-01'
    }])

    const res = await server.inject({
      method: 'GET',
      url: '/download-report-list/holds'
    })

    expect(res.statusCode).toBe(200)
    expect(res.payload).toContain('All')
  })

  test('GET holds returns unavailable view when no data exists', async () => {
    getHolds.mockResolvedValue(null)

    const res = await server.inject({
      method: 'GET',
      url: '/download-report-list/holds'
    })

    expect(res.statusCode).toBe(200)
    expect(res.payload).toContain('Hold report unavailable')
  })

  test('GET holds returns unavailable view when result is empty', async () => {
    getHolds.mockResolvedValue([])

    const res = await server.inject({
      method: 'GET',
      url: '/download-report-list/holds'
    })

    expect(res.statusCode).toBe(200)
    expect(res.payload).toContain('Hold report unavailable')
  })

  test('GET holds handles API errors', async () => {
    const consoleErrorSpy = jest.spyOn(console, 'error')
      .mockImplementation(() => { })

    getHolds.mockRejectedValue(new Error('DB error'))

    const res = await server.inject({
      method: 'GET',
      url: '/download-report-list/holds'
    })

    expect(res.statusCode).toBe(200)
    expect(res.payload).toContain('Hold report unavailable')

    consoleErrorSpy.mockRestore()
  })
})
