const Hapi = require('@hapi/hapi')

jest.mock('../../../../app/helpers/download-report-types', () => ({
  downloadReportTypes: jest.fn()
}))

jest.mock('../../../../app/helpers/generate-report-types', () => ({
  generateReportTypes: jest.fn()
}))

jest.mock('../../../../app/helpers/get-report-file-info', () => ({
  getReportFileInfo: jest.fn()
}))

const { downloadReportTypes } = require('../../../../app/helpers/download-report-types')
const { generateReportTypes } = require('../../../../app/helpers/generate-report-types')
const { getReportFileInfo } = require('../../../../app/helpers/get-report-file-info')

const { applicationAdmin, reportViewer } = require('../../../../app/auth/permissions')

const routes = require('../../../../app/routes/download-report-list')

describe('Download Report List Routes', () => {
  let server
  let mockView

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

    mockView = jest.fn().mockReturnValue('view-response')

    server.decorate('toolkit', 'view', function (template, context) {
      mockView(template, context)
      return this.response('view-response')
    })

    await server.initialize()
  })

  afterAll(async () => {
    await server.stop()
  })

  beforeEach(() => {
    jest.clearAllMocks()

    downloadReportTypes.mockReturnValue({
      'Request Editor report': 'request-editor-report',
      'Suppressed payment requests': 'suppressed-payments'
    })

    generateReportTypes.mockReturnValue({
      'Generate a payment request statuses report': 'generate-payment-request-statuses',
      'Generate an AP-AR listing report': 'generate-ap-ar-listing-report'
    })

    getReportFileInfo.mockReturnValue({
      'Payment Holds': {
        fileType: '(CSV)',
        size: 'Variable'
      },
      'Request Editor report': {
        fileType: '(CSV)',
        size: 'Variable'
      },
      'Suppressed payment requests': {
        fileType: '(CSV)',
        size: 'Variable'
      }
    })
  })

  test('registers the Reports listing route', () => {
    expect(routes).toHaveLength(1)

    expect(routes[0].method).toBe('GET')
    expect(routes[0].path).toBe('/download-report-list')
  })

  test('uses the correct reporting permissions', () => {
    expect(routes[0].options.auth).toEqual({
      scope: [applicationAdmin, reportViewer]
    })
  })

  test('GET /download-report-list returns the Reports view', async () => {
    const res = await server.inject({
      method: 'GET',
      url: '/download-report-list'
    })

    expect(res.statusCode).toBe(200)
    expect(res.payload).toBe('view-response')

    expect(mockView).toHaveBeenCalledWith(
      'download-report-list',
      expect.any(Object)
    )
  })

  test('passes download report types to the view', async () => {
    await server.inject({
      method: 'GET',
      url: '/download-report-list'
    })

    expect(mockView).toHaveBeenCalledWith(
      'download-report-list',
      expect.objectContaining({
        reportTypes: [
          'Request Editor report',
          'Suppressed payment requests'
        ],
        reportTypesRoutes: {
          'Request Editor report': 'request-editor-report',
          'Suppressed payment requests': 'suppressed-payments'
        },
        totalReportTypes: 2
      })
    )
  })

  test('passes generated report types to the view', async () => {
    await server.inject({
      method: 'GET',
      url: '/download-report-list'
    })

    expect(mockView).toHaveBeenCalledWith(
      'download-report-list',
      expect.objectContaining({
        generateReportTypes: [
          'Generate a payment request statuses report',
          'Generate an AP-AR listing report'
        ],
        generateReportTypesRoutes: {
          'Generate a payment request statuses report': 'generate-payment-request-statuses',
          'Generate an AP-AR listing report': 'generate-ap-ar-listing-report'
        }
      })
    )
  })

  test('passes report file metadata to the view', async () => {
    await server.inject({
      method: 'GET',
      url: '/download-report-list'
    })

    expect(mockView).toHaveBeenCalledWith(
      'download-report-list',
      expect.objectContaining({
        fileInfo: expect.objectContaining({
          'Payment Holds': {
            fileType: '(CSV)',
            size: 'Variable'
          }
        })
      })
    )
  })

  test('handles empty report lists', async () => {
    downloadReportTypes.mockReturnValue({})
    generateReportTypes.mockReturnValue({})

    const res = await server.inject({
      method: 'GET',
      url: '/download-report-list'
    })

    expect(res.statusCode).toBe(200)

    expect(mockView).toHaveBeenCalledWith(
      'download-report-list',
      expect.objectContaining({
        reportTypes: [],
        generateReportTypes: [],
        totalReportTypes: 0
      })
    )
  })
})
