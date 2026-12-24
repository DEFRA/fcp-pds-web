const getCacheValue = require('../../../app/cache/get-cache-value')

describe('getCacheValue', () => {
  let cache

  beforeEach(() => {
    cache = {
      get: jest.fn()
    }
  })

  test('should retrieve a cached string value', async () => {
    cache.get.mockResolvedValue('cached-value')

    const result = await getCacheValue(cache, 'test-key')

    expect(cache.get).toHaveBeenCalledTimes(1)
    expect(cache.get).toHaveBeenCalledWith('test-key')
    expect(result).toBe('cached-value')
  })

  test('should retrieve a cached object value', async () => {
    const cachedValue = {
      status: 'pending',
      jobId: '123'
    }

    cache.get.mockResolvedValue(cachedValue)

    const result = await getCacheValue(cache, 'report-123')

    expect(cache.get).toHaveBeenCalledWith('report-123')
    expect(result).toEqual(cachedValue)
  })

  test('should return undefined when the cache key does not exist', async () => {
    cache.get.mockResolvedValue(undefined)

    const result = await getCacheValue(cache, 'missing-key')

    expect(result).toBeUndefined()
  })

  test('should throw a descriptive error when cache.get rejects', async () => {
    const error = new Error('Redis unavailable')

    cache.get.mockRejectedValue(error)

    await expect(
      getCacheValue(cache, 'test-key')
    ).rejects.toThrow(
      'No cache value for key: test-key, Error: Redis unavailable'
    )
  })

  test('should throw a descriptive error when cache.get throws synchronously', async () => {
    const error = new Error('Unexpected cache error')

    cache.get.mockImplementation(() => {
      throw error
    })

    await expect(
      getCacheValue(cache, 'test-key')
    ).rejects.toThrow(
      'No cache value for key: test-key, Error: Unexpected cache error'
    )
  })

  test('should retrieve a null cache value', async () => {
    cache.get.mockResolvedValue(null)

    const result = await getCacheValue(cache, 'null-key')

    expect(result).toBeNull()
  })
})
