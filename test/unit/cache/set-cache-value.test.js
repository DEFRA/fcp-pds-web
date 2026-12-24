jest.mock('../../../app/config', () => ({
  get: jest.fn()
}))

const config = require('../../../app/config')
const setCacheValue = require('../../../app/cache/set-cache-value')

describe('setCacheValue', () => {
  let cache
  let consoleDebugSpy
  let consoleErrorSpy

  beforeEach(() => {
    jest.clearAllMocks()

    config.get.mockReturnValue(3600)

    cache = {
      set: jest.fn()
    }

    consoleDebugSpy = jest.spyOn(console, 'debug')
      .mockImplementation(() => { })

    consoleErrorSpy = jest.spyOn(console, 'error')
      .mockImplementation(() => { })
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  test('should set a cache value successfully', async () => {
    cache.set.mockResolvedValue(undefined)

    const result = await setCacheValue(cache, 'test-key', 'test-value')

    expect(cache.set).toHaveBeenCalledTimes(1)
    expect(cache.set).toHaveBeenCalledWith(
      'test-key',
      'test-value',
      3600
    )

    expect(result).toBe(true)
  })

  test('should retrieve redisTtl from config', async () => {
    cache.set.mockResolvedValue(undefined)

    await setCacheValue(cache, 'report-123', { status: 'pending' })

    expect(config.get).toHaveBeenCalledWith('redisTtl')
  })

  test('should log the cache key and value', async () => {
    cache.set.mockResolvedValue(undefined)

    await setCacheValue(cache, 'report-123', 'pending')

    expect(consoleDebugSpy).toHaveBeenCalledWith(
      'Populating cache with: report-123:pending'
    )
  })

  test('should return false when cache.set rejects', async () => {
    const error = new Error('Redis unavailable')
    cache.set.mockRejectedValue(error)

    const result = await setCacheValue(cache, 'test-key', 'test-value')

    expect(result).toBe(false)
  })

  test('should log an error when cache.set rejects', async () => {
    const error = new Error('Redis unavailable')
    cache.set.mockRejectedValue(error)

    await setCacheValue(cache, 'test-key', 'test-value')

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Cannot set cache test-key:test-value',
      error
    )
  })

  test('should return false when cache.set throws synchronously', async () => {
    const error = new Error('Unexpected cache error')

    cache.set.mockImplementation(() => {
      throw error
    })

    const result = await setCacheValue(cache, 'test-key', 'test-value')

    expect(result).toBe(false)

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Cannot set cache test-key:test-value',
      error
    )
  })

  test('should handle object values', async () => {
    cache.set.mockResolvedValue(undefined)

    const value = {
      status: 'pending',
      jobId: '123'
    }

    const result = await setCacheValue(cache, 'report-123', value)

    expect(cache.set).toHaveBeenCalledWith(
      'report-123',
      value,
      3600
    )

    expect(result).toBe(true)
  })
})
