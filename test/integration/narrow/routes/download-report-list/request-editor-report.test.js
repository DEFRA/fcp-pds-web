const Hapi = require('@hapi/hapi')

jest.mock('../../../../../app/helpers/generate-report-handler', () => ({
  generateReportHandler: jest.fn(
    (_type, filenameFn) => async (request, h) => {
      const filename = filenameFn(request.query)

      return h.response('csv-content')
        .header('content-type', 'text/csv')
        .header(
          'content-disposition',
          `attachment; filename="${filename}"`
        )
    }
  )
}))

jest.mock('../../../../../app/config', () => ({
  storageConfig: {
    requestEditorReportName: 'request-editor.csv'
  }
}))

const {
  generateReportHandler
} = require('../../../../../app/helpers/generate-report-handler')

const DOWNLOAD_REPORT_LIST = require(
  '../../../../../app/constants/download-report-list'
)

const routes = require(
  '../../../../../app/routes/download-report-list/request-editor-report'
)

describe('Download Request Editor Report Route', () => {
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

  test('GET download returns CSV with correct filename', async () => {
    const res = await server.inject({
      method: 'GET',
      url: DOWNLOAD_REPORT_LIST.REQUEST_EDITOR_REPORT
    })

    expect(res.statusCode).toBe(200)

    expect(res.headers['content-type']).toBe(
      'text/csv; charset=utf-8'
    )

    expect(res.headers['content-disposition']).toContain(
      'attachment; filename="request-editor.csv"'
    )

    expect(res.payload).toBe('csv-content')
  })

  test('registers the Request Editor download route correctly', () => {
    expect(routes).toHaveLength(1)

    expect(routes[0].method).toBe('GET')

    expect(routes[0].path).toBe(
      DOWNLOAD_REPORT_LIST.REQUEST_EDITOR_REPORT
    )

    expect(generateReportHandler).toHaveBeenCalledWith(
      expect.anything(),
      expect.any(Function),
      expect.objectContaining({
        reportTitle: 'Request Editor report',
        reportUrl: '/download-report-list',
        loadingView: 'report-loading/report-loading',
        reportsUrl: '/download-report-list'
      })
    )
  })

  test('uses the configured Request Editor report filename', async () => {
    const res = await server.inject({
      method: 'GET',
      url: DOWNLOAD_REPORT_LIST.REQUEST_EDITOR_REPORT
    })

    expect(res.statusCode).toBe(200)

    expect(res.headers['content-disposition']).toBe(
      'attachment; filename="request-editor.csv"'
    )
  })
})
