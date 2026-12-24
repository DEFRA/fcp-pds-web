jest.mock('../../../app/cache/get-cache', () => jest.fn())
jest.mock('../../../app/cache/get-cache-value', () => jest.fn())

const getCache = require('../../../app/cache/get-cache')
const getCacheValue = require('../../../app/cache/get-cache-value')
const get = require('../../../app/cache/get')

describe('get', () => {
  let request
  let cache
  let consoleErrorSpy

  beforeEach(() => {
    jest.clearAllMocks()

    cache = {
      get: jest.fn()
    }

    request = {
      server: {
        app: {
          cache
        }
      }
    }

    getCache.mockReturnValue(cache)

    consoleErrorSpy = jest.spyOn(console, 'error')
      .mockImplementation(() => { })
  })

  afterEach(() => {
    jest.restoreAllMocks()
  })

  test('should retrieve the cache from the request', async () => {
    getCacheValue.mockResolvedValue('cached-value')

    await get(request, 'test-key')

    expect(getCache).toHaveBeenCalledTimes(1)
    expect(getCache).toHaveBeenCalledWith(request)
  })

  test('should retrieve a cached value using the provided key', async () => {
    getCacheValue.mockResolvedValue('cached-value')

    const result = await get(request, 'test-key')

    expect(getCacheValue).toHaveBeenCalledTimes(1)
    expect(getCacheValue).toHaveBeenCalledWith(cache, 'test-key')
    expect(result).toBe('cached-value')
  })

  test('should return a cached object', async () => {
    const cachedValue = {
      status: 'download',
      filename: 'report.csv'
    }

    getCacheValue.mockResolvedValue(cachedValue)

    const result = await get(request, 'report-123')

    expect(result).toEqual(cachedValue)
  })

  test('should return undefined when the cache key does not exist', async () => {
    getCacheValue.mockResolvedValue(undefined)

    const result = await get(request, 'missing-key')

    expect(result).toBeUndefined()
  })

  test('should return undefined when getCacheValue rejects', async () => {
    getCacheValue.mockRejectedValue(
      new Error('Redis unavailable')
    )

    const result = await get(request, 'test-key')

    expect(result).toBeUndefined()
  })

  test('should log an error when getCacheValue rejects', async () => {
    getCacheValue.mockRejectedValue(
      new Error('Redis unavailable')
    )

    await get(request, 'test-key')

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Cannot get cache value for key: test-key'
    )
  })

  test('should handle a synchronous error from getCache', async () => {
    getCache.mockImplementation(() => {
      throw new Error('Cache not configured')
    })

    const result = await get(request, 'test-key')

    expect(result).toBeUndefined()

    expect(consoleErrorSpy).toHaveBeenCalledWith(
      'Cannot get cache value for key: test-key'
    )
  })

  test('should return null when the cached value is null', async () => {
    getCacheValue.mockResolvedValue(null)

    const result = await get(request, 'null-key')

    expect(result).toBeNull()
  })
})
