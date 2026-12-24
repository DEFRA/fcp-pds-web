jest.mock('../../../app/api', () => ({
  getTrackingData: jest.fn()
}))

const api = require('../../../app/api')
const { queryTrackingApi } = require('../../../app/helpers/query-tracking-api')

describe('queryTrackingApi', () => {
  let consoleDebugSpy

  beforeEach(() => {
    jest.clearAllMocks()

    consoleDebugSpy = jest.spyOn(console, 'debug')
      .mockImplementation(() => { })
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  test('should call tracking API with the provided URL', async () => {
    api.getTrackingData.mockResolvedValue({
      payload: {
        file: 'report-data'
      }
    })

    await queryTrackingApi('/reports/test')

    expect(api.getTrackingData).toHaveBeenCalledTimes(1)
    expect(api.getTrackingData).toHaveBeenCalledWith('/reports/test')
  })

  test('should return the file from the tracking API response', async () => {
    const file = {
      filename: 'report.csv',
      content: 'header1,header2\nvalue1,value2'
    }

    api.getTrackingData.mockResolvedValue({
      payload: {
        file
      }
    })

    const result = await queryTrackingApi('/reports/test')

    expect(result).toEqual(file)
  })

  test('should return undefined when the response has no file', async () => {
    api.getTrackingData.mockResolvedValue({
      payload: {}
    })

    const result = await queryTrackingApi('/reports/test')

    expect(result).toBeUndefined()
  })

  test('should log the URL being queried', async () => {
    api.getTrackingData.mockResolvedValue({
      payload: {
        file: 'report-data'
      }
    })

    await queryTrackingApi('/reports/test')

    expect(consoleDebugSpy).toHaveBeenCalledWith(
      'Downloading report data from /reports/test'
    )
  })

  test('should log the tracking API response payload', async () => {
    const payload = {
      file: 'report-data',
      status: 'complete'
    }

    api.getTrackingData.mockResolvedValue({
      payload
    })

    await queryTrackingApi('/reports/test')

    expect(consoleDebugSpy).toHaveBeenCalledWith(
      'Tracking response received',
      payload
    )
  })

  test('should propagate errors from the tracking API', async () => {
    const error = new Error('Tracking API unavailable')

    api.getTrackingData.mockRejectedValue(error)

    await expect(
      queryTrackingApi('/reports/test')
    ).rejects.toThrow('Tracking API unavailable')
  })
})
