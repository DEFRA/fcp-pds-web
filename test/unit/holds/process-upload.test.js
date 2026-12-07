jest.mock('../../../app/api')
jest.mock('../../../app/helpers/set-loading-status')

const { postProcessing } = require('../../../app/api')
const { setLoadingStatus } = require('../../../app/helpers/set-loading-status')
const { processUpload } = require('../../../app/holds/process-upload')

describe('processUpload', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    postProcessing.mockResolvedValue({})
    setLoadingStatus.mockResolvedValue()
  })

  test.each([
    ['add', '/payment-holds/bulk/add'],
    ['remove', '/payment-holds/bulk/remove']
  ])('sends %s requests to the processing service and marks the job completed', async (type, endpoint) => {
    const request = { payload: { type, holdCategoryId: 5 } }
    await processUpload(request, 'job-1', ['1234567890'])
    expect(postProcessing).toHaveBeenCalledWith(endpoint, { data: ['1234567890'], holdCategoryId: 5 }, null)
    expect(setLoadingStatus).toHaveBeenCalledWith(request, 'job-1', { status: 'completed' })
  })

  test('does not mark the job completed when the processing service fails', async () => {
    postProcessing.mockRejectedValue(new Error('down'))
    await expect(processUpload({ payload: { type: 'add' } }, 'job-1', [])).rejects.toThrow('down')
    expect(setLoadingStatus).not.toHaveBeenCalled()
  })
})
