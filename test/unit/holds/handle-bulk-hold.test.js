jest.mock('node:fs')
jest.mock('../../../app/helpers/set-loading-status')
jest.mock('../../../app/holds/handle-file-error')
jest.mock('../../../app/holds/process-hold-data')
jest.mock('../../../app/holds/process-upload')

const fs = require('node:fs')
const { setLoadingStatus } = require('../../../app/helpers/set-loading-status')
const { handleFileError } = require('../../../app/holds/handle-file-error')
const { processHoldData } = require('../../../app/holds/process-hold-data')
const { processUpload } = require('../../../app/holds/process-upload')
const { handleBulkHold } = require('../../../app/holds/handle-bulk-hold')

const UUID = /^[0-9a-f-]{36}$/

const flushPromises = () => new Promise(resolve => setImmediate(resolve))

describe('handleBulkHold', () => {
  let h
  let request

  beforeEach(() => {
    jest.clearAllMocks()
    jest.spyOn(console, 'error').mockImplementation(() => {})
    jest.spyOn(console, 'warn').mockImplementation(() => {})
    h = { view: jest.fn().mockReturnValue('loading-view') }
    request = { payload: { file: { path: '/tmp/upload' }, type: 'add', holdCategoryId: 5 } }
    fs.readFileSync.mockReturnValue('1234567890,9876543210')
    setLoadingStatus.mockResolvedValue()
    handleFileError.mockResolvedValue('error-view')
    processHoldData.mockResolvedValue({ uploadData: ['1234567890', '9876543210'] })
    processUpload.mockResolvedValue()
  })

  test('marks the job as processing, shows the loading page and uploads the FRNs', async () => {
    const result = await handleBulkHold(request, h)
    await flushPromises()

    expect(fs.readFileSync).toHaveBeenCalledWith('/tmp/upload', 'utf8')
    const jobId = setLoadingStatus.mock.calls[0][1]
    expect(jobId).toMatch(UUID)
    expect(setLoadingStatus).toHaveBeenCalledWith(request, jobId, { status: 'processing' })
    expect(h.view).toHaveBeenCalledWith('payment-holds/holds-loading', { jobId, type: 'add' })
    expect(result).toBe('loading-view')
    expect(processHoldData).toHaveBeenCalledWith('1234567890,9876543210')
    expect(processUpload).toHaveBeenCalledWith(request, jobId, ['1234567890', '9876543210'])
  })

  test('shows a file error when the file is empty', async () => {
    fs.readFileSync.mockReturnValue('')
    const result = await handleBulkHold(request, h)
    expect(handleFileError).toHaveBeenCalledWith(h)
    expect(result).toBe('error-view')
    expect(setLoadingStatus).not.toHaveBeenCalled()
  })

  test('shows a file error when the file cannot be read', async () => {
    fs.readFileSync.mockImplementation(() => { throw new Error('nope') })
    const result = await handleBulkHold(request, h)
    expect(handleFileError).toHaveBeenCalledWith(h)
    expect(result).toBe('error-view')
  })

  test('marks the job as failed with the invalid FRN', async () => {
    const error = Object.assign(new Error('invalid'), { name: 'ValidationError', _original: { frn: '123' }, details: [] })
    processHoldData.mockResolvedValue({ errors: error })
    await handleBulkHold(request, h)
    await flushPromises()
    expect(setLoadingStatus).toHaveBeenLastCalledWith(request, expect.stringMatching(UUID), {
      status: 'failed',
      message: 'There was a problem validating your uploaded data. The FRN, "123" is invalid. Please check your file and try again.'
    })
    expect(processUpload).not.toHaveBeenCalled()
  })

  test('marks the job as failed with the validation messages when there is no FRN', async () => {
    const error = Object.assign(new Error('invalid'), { name: 'ValidationError', _original: {}, details: [{ message: 'one' }, { message: 'two' }] })
    processHoldData.mockResolvedValue({ errors: error })
    await handleBulkHold(request, h)
    await flushPromises()
    expect(setLoadingStatus).toHaveBeenLastCalledWith(request, expect.anything(), {
      status: 'failed',
      message: 'There was a problem validating your uploaded data: one, two. Please check your file and try again.'
    })
  })

  test('marks the job as failed for other processing errors', async () => {
    processHoldData.mockResolvedValue({ errors: { details: [{ message: 'broken' }] } })
    await handleBulkHold(request, h)
    await flushPromises()
    expect(setLoadingStatus).toHaveBeenLastCalledWith(request, expect.anything(), {
      status: 'failed',
      message: 'An error occurred while processing the data: broken'
    })
  })

  test('marks the job as failed when the upload fails', async () => {
    processUpload.mockRejectedValue(new Error('down'))
    await handleBulkHold(request, h)
    await flushPromises()
    expect(setLoadingStatus).toHaveBeenLastCalledWith(request, expect.anything(), {
      status: 'failed',
      message: 'An error occurred while processing the data: down'
    })
  })
})
