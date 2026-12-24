jest.mock('../../../app/helpers/readable-stream-return', () => ({
  readableStreamReturn: jest.fn()
}))

const { readableStreamReturn } = require('../../../app/helpers/readable-stream-return')
const { handleStreamResponse } = require('../../../app/helpers/handle-stream-response')

describe('handleStreamResponse', () => {
  let getReport
  let h
  let consoleErrorSpy

  beforeEach(() => {
    jest.clearAllMocks()

    getReport = jest.fn()

    h = {
      view: jest.fn()
    }

    consoleErrorSpy = jest.spyOn(console, 'error')
      .mockImplementation(() => { })
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  test('should return a readable stream when report is available', async () => {
    const response = {
      payload: 'report-data'
    }

    const streamResponse = {
      statusCode: 200
    }

    getReport.mockResolvedValue(response)
    readableStreamReturn.mockReturnValue(streamResponse)

    const result = await handleStreamResponse(
      getReport,
      'report.csv',
      h
    )

    expect(getReport).toHaveBeenCalledTimes(1)

    expect(readableStreamReturn).toHaveBeenCalledWith(
      response,
      h,
      'report.csv'
    )

    expect(result).toBe(streamResponse)
    expect(h.view).not.toHaveBeenCalled()
  })

  test('should render unavailable view when report is missing', async () => {
    const unavailableView = {
      statusCode: 200
    }

    getReport.mockResolvedValue(null)
    h.view.mockReturnValue(unavailableView)

    const result = await handleStreamResponse(
      getReport,
      'report.csv',
      h
    )

    expect(h.view).toHaveBeenCalledWith(
      'payment-report-unavailable'
    )

    expect(result).toBe(unavailableView)
    expect(readableStreamReturn).not.toHaveBeenCalled()
  })

  test('should render unavailable view when report is undefined', async () => {
    getReport.mockResolvedValue(undefined)

    await handleStreamResponse(
      getReport,
      'report.csv',
      h
    )

    expect(h.view).toHaveBeenCalledWith(
      'payment-report-unavailable'
    )

    expect(readableStreamReturn).not.toHaveBeenCalled()
  })

  test('should log and render unavailable view when getReport rejects', async () => {
    const error = new Error('Report API unavailable')

    getReport.mockRejectedValue(error)

    const unavailableView = {
      statusCode: 200
    }

    h.view.mockReturnValue(unavailableView)

    const result = await handleStreamResponse(
      getReport,
      'report.csv',
      h
    )

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Error handling stream response:',
      error
    )

    expect(h.view).toHaveBeenCalledWith(
      'payment-report-unavailable'
    )

    expect(result).toBe(unavailableView)
  })

  test('should handle synchronous errors from getReport', async () => {
    const error = new Error('Unexpected report error')

    getReport.mockImplementation(() => {
      throw error
    })

    await handleStreamResponse(
      getReport,
      'report.csv',
      h
    )

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Error handling stream response:',
      error
    )

    expect(h.view).toHaveBeenCalledWith(
      'payment-report-unavailable'
    )
  })

  test('should handle errors from readableStreamReturn', async () => {
    const error = new Error('Stream creation failed')

    getReport.mockResolvedValue({
      payload: 'report-data'
    })

    readableStreamReturn.mockImplementation(() => {
      throw error
    })

    await handleStreamResponse(
      getReport,
      'report.csv',
      h
    )

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Error handling stream response:',
      error
    )

    expect(h.view).toHaveBeenCalledWith(
      'payment-report-unavailable'
    )
  })
})
