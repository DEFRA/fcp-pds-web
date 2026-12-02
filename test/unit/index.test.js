jest.mock('../../app/insights', () => ({
  setup: jest.fn()
}))
jest.mock('../../app/server', () => ({
  createServer: jest.fn()
}))
jest.mock('../../app/update-schemes-database', () => ({
  updateSchemesDatabase: jest.fn()
}))
jest.mock('../../app/config/message', () => ({
  processingActive: true
}))
jest.mock('../../app/request-editor/messaging', () => ({
  start: jest.fn()
}))
jest.mock('log-timestamp', () => { })

const { createServer } = require('../../app/server')
const { updateSchemesDatabase } = require('../../app/update-schemes-database')
const messageConfig = require('../../app/config/message')
const messaging = require('../../app/request-editor/messaging')

const flushPromises = () => new Promise(process.nextTick)

describe('App index', () => {
  let mockServer
  let processExitSpy
  let logSpy
  let infoSpy

  beforeEach(() => {
    jest.clearAllMocks()
    processExitSpy = jest.spyOn(process, 'exit').mockImplementation(() => { })
    logSpy = jest.spyOn(console, 'log').mockImplementation(() => { })
    infoSpy = jest.spyOn(console, 'info').mockImplementation(() => { })
    mockServer = { start: jest.fn(), info: { uri: 'http://localhost:3023' } }
    createServer.mockResolvedValue(mockServer)
    updateSchemesDatabase.mockResolvedValue()
    messaging.start.mockResolvedValue()
    messageConfig.processingActive = true
  })

  afterEach(() => {
    processExitSpy.mockRestore()
    logSpy.mockRestore()
    infoSpy.mockRestore()
  })

  const loadIndex = async () => {
    jest.isolateModules(() => {
      require('../../app/index')
    })
    await flushPromises()
  }

  test('starts server', async () => {
    await loadIndex()
    expect(createServer).toHaveBeenCalled()
    expect(mockServer.start).toHaveBeenCalled()
    expect(logSpy).toHaveBeenCalledWith('Server running on %s', 'http://localhost:3023')
  })

  test('updates schemes database after server start', async () => {
    await loadIndex()
    expect(updateSchemesDatabase).toHaveBeenCalledTimes(1)
    expect(mockServer.start.mock.invocationCallOrder[0])
      .toBeLessThan(updateSchemesDatabase.mock.invocationCallOrder[0])
  })

  test('starts messaging when processing is active', async () => {
    messageConfig.processingActive = true
    await loadIndex()
    expect(messaging.start).toHaveBeenCalledTimes(1)
    expect(infoSpy).not.toHaveBeenCalled()
  })

  test('does not start messaging when processing is inactive', async () => {
    messageConfig.processingActive = false
    await loadIndex()
    expect(messaging.start).not.toHaveBeenCalled()
    expect(infoSpy).toHaveBeenCalledWith(
      'Request Editor processing capabilities are currently not enabled in this environment'
    )
  })

  test('exits on createServer error', async () => {
    const error = new Error('test error')
    createServer.mockRejectedValue(error)

    await loadIndex()

    expect(logSpy).toHaveBeenCalledWith(error)
    expect(processExitSpy).toHaveBeenCalledWith(1)
    expect(updateSchemesDatabase).not.toHaveBeenCalled()
  })

  test('exits on updateSchemesDatabase error', async () => {
    const error = new Error('db error')
    updateSchemesDatabase.mockRejectedValue(error)

    await loadIndex()

    expect(logSpy).toHaveBeenCalledWith(error)
    expect(processExitSpy).toHaveBeenCalledWith(1)
    expect(messaging.start).not.toHaveBeenCalled()
  })

  test('exits on messaging start error', async () => {
    const error = new Error('messaging error')
    messaging.start.mockRejectedValue(error)

    await loadIndex()

    expect(logSpy).toHaveBeenCalledWith(error)
    expect(processExitSpy).toHaveBeenCalledWith(1)
  })
})
