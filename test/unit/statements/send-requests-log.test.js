jest.mock('../../../app/api', () => ({
  postStatementPublisher: jest.fn()
}))

const { sendRequestsLog } = require('../../../app/statements/search-helpers/send-requests-log')
const api = require('../../../app/api')

describe('send-requests-log', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  test('should post the payload to the statement publisher requests endpoint', async () => {
    const entry = {
      username: 'test-user',
      filename: 'statement.pdf',
      type: 'Search',
      timestamp: '2026-07-06T00:00:00.000Z'
    }
    const mockResponse = { statusCode: 200 }
    api.postStatementPublisher.mockResolvedValue(mockResponse)

    const result = await sendRequestsLog(entry)

    expect(api.postStatementPublisher).toHaveBeenCalledWith('/requests', entry, null)
    expect(result).toEqual(mockResponse)
  })

  test('should resolve the value returned by the API client', async () => {
    const entry = { username: 'another-user', filename: 'another.pdf', type: 'Download' }
    const mockResponse = { statusCode: 201, payload: { ok: true } }
    api.postStatementPublisher.mockResolvedValue(mockResponse)

    const result = await sendRequestsLog(entry)

    expect(result).toEqual(mockResponse)
  })

  test('should propagate errors from the API client', async () => {
    const entry = { username: 'error-user', filename: 'bad.pdf', type: 'Search' }
    const error = new Error('request logging failed')
    api.postStatementPublisher.mockRejectedValue(error)

    await expect(sendRequestsLog(entry)).rejects.toThrow('request logging failed')
  })
})
