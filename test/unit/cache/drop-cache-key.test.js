const dropCacheKey = require('../../../app/cache/drop-cache-key')

describe('dropCacheKey', () => {
  let cache
  let consoleDebugSpy
  let consoleErrorSpy

  beforeEach(() => {
    cache = {
      drop: jest.fn()
    }

    consoleDebugSpy = jest.spyOn(console, 'debug')
      .mockImplementation(() => { })

    consoleErrorSpy = jest.spyOn(console, 'error')
      .mockImplementation(() => { })
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  test('should drop the specified cache key successfully', async () => {
    cache.drop.mockResolvedValue(true)

    const result = await dropCacheKey(cache, 'test-key')

    expect(cache.drop).toHaveBeenCalledTimes(1)
    expect(cache.drop).toHaveBeenCalledWith('test-key')
    expect(result).toBe(true)
  })

  test('should log the cache key being dropped', async () => {
    cache.drop.mockResolvedValue(true)

    await dropCacheKey(cache, 'report-123')

    expect(consoleDebugSpy).toHaveBeenCalledWith(
      'Dropping cache key: report-123'
    )
  })

  test('should propagate a rejected cache.drop promise', async () => {
    const error = new Error('Cache unavailable')

    cache.drop.mockRejectedValue(error)

    await expect(
      dropCacheKey(cache, 'test-key')
    ).rejects.toThrow('Cache unavailable')

    expect(consoleErrorSpy).not.toHaveBeenCalled()
  })

  test('should return undefined when cache.drop returns undefined', async () => {
    cache.drop.mockResolvedValue(undefined)

    const result = await dropCacheKey(cache, 'test-key')

    expect(result).toBeUndefined()
  })

  test('should handle a synchronous error from cache.drop', async () => {
    const error = new Error('Unexpected cache error')
    cache.drop.mockImplementation(() => {
      throw error
    })

    const result = await dropCacheKey(cache, 'test-key')

    expect(result).toBeUndefined()

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Cannot drop cache key: test-key',
      error
    )
  })
})
