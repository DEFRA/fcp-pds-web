jest.mock('../../../../app/auth')
jest.mock('../../../../app/manual-payments', () => ({
  getManualPaymentUploadHistory: jest.fn(),
  handleManualPaymentUploadPost: jest.fn(),
  manualPaymentUploadFailAction: jest.fn()
}))
jest.mock('../../../../app/storage/container-manager', () => ({
  getContainerClient: jest.fn()
}))

const { Readable } = require('stream')
const cheerio = require('cheerio')
const { manualPaymentsAdmin } = require('../../../../app/auth/permissions')
const { storageConfig } = require('../../../../app/config')
const { MANUAL_PAYMENT_PATHS } = require('../../../../app/constants/paths')
const { getManualPaymentUploadHistory } = require('../../../../app/manual-payments')
const { createServer } = require('../../../../app/server')
const { getContainerClient } = require('../../../../app/storage/container-manager')

describe('Manual payments guidance', () => {
  let server
  let auth

  beforeEach(async () => {
    jest.clearAllMocks()
    auth = { strategy: 'session-auth', credentials: { scope: [manualPaymentsAdmin] } }
    server = await createServer()
    await server.initialize()
  })

  afterEach(async () => {
    await server.stop()
  })

  test('the upload page links to the PDF in the documentation container', async () => {
    const filename = 'DS1-Manual payment upload - service design.pdf'
    const readableStreamBody = Readable.from([Buffer.from('%PDF-1.7')], { objectMode: false })
    const download = jest.fn().mockResolvedValue({ readableStreamBody })
    const getBlockBlobClient = jest.fn().mockReturnValue({ download })
    getContainerClient.mockResolvedValue({ getBlockBlobClient })
    getManualPaymentUploadHistory.mockResolvedValue([])

    const page = await server.inject({ method: 'GET', url: MANUAL_PAYMENT_PATHS.MANUAL_PAYMENTS, auth })
    expect(page.statusCode).toBe(200)
    const $ = cheerio.load(page.payload)
    const link = $(`a[href="${MANUAL_PAYMENT_PATHS.GUIDE}"]`)
    expect(link.text()).toContain('manual payments guidance')

    const res = await server.inject({ method: 'GET', url: link.attr('href'), auth })

    expect(res.statusCode).toBe(200)
    expect(res.headers['content-type']).toBe('application/pdf')
    expect(res.headers['content-disposition']).toBe(`attachment; filename="${filename}"`)
    expect(res.payload).toBe('%PDF-1.7')
    expect(getContainerClient).toHaveBeenCalledWith(storageConfig.documentationContainer)
    expect(getBlockBlobClient).toHaveBeenCalledWith(filename)
  })

  test('returns 404 if the guide blob is missing', async () => {
    const download = jest.fn().mockRejectedValue(Object.assign(new Error('Blob missing'), { code: 'BlobNotFound' }))
    getContainerClient.mockResolvedValue({ getBlockBlobClient: () => ({ download }) })

    const res = await server.inject({ method: 'GET', url: MANUAL_PAYMENT_PATHS.GUIDE, auth })

    expect(res.statusCode).toBe(404)
  })

  test('returns 500 if documentation storage is unavailable', async () => {
    getContainerClient.mockRejectedValueOnce(new Error('Documentation storage is unavailable'))

    const res = await server.inject({ method: 'GET', url: MANUAL_PAYMENT_PATHS.GUIDE, auth })

    expect(res.statusCode).toBe(500)
  })

  test('requires manual payments permissions before accessing storage', async () => {
    auth.credentials.scope = []

    const res = await server.inject({ method: 'GET', url: MANUAL_PAYMENT_PATHS.GUIDE, auth })

    expect(res.statusCode).toBe(403)
    expect(getContainerClient).not.toHaveBeenCalled()
  })
})
