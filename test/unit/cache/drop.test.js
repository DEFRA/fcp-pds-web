jest.mock('../../../app/cache/get-cache', () => jest.fn())
jest.mock('../../../app/cache/drop-cache-key', () => jest.fn())

const getCache = require('../../../app/cache/get-cache')
const dropCacheKey = require('../../../app/cache/drop-cache-key')
const drop = require('../../../app/cache/drop')

describe('drop', () => {
  let request
  let cache

  beforeEach(() => {
    jest.clearAllMocks()

    cache = {
      drop: jest.fn()
    }

    request = {
      server: {
        app: {
          cache
        }
      }
    }

    getCache.mockReturnValue(cache)
    dropCacheKey.mockResolvedValue(undefined)
  })

  test('should retrieve the cache from the request', async () => {
    await drop(request, 'test-key')

    expect(getCache).toHaveBeenCalledTimes(1)
    expect(getCache).toHaveBeenCalledWith(request)
  })

  test('should drop the specified cache key', async () => {
    await drop(request, 'report-123')

    expect(dropCacheKey).toHaveBeenCalledTimes(1)
    expect(dropCacheKey).toHaveBeenCalledWith(
      cache,
      'report-123'
    )
  })

  test('should wait for cache deletion to complete', async () => {
    let resolveDrop

    dropCacheKey.mockImplementation(() => new Promise(resolve => {
      resolveDrop = resolve
    }))

    let completed = false

    const promise = drop(request, 'test-key').then(() => {
      completed = true
    })

    await Promise.resolve()

    expect(completed).toBe(false)

    resolveDrop()

    await promise

    expect(completed).toBe(true)
  })

  test('should propagate errors from dropCacheKey', async () => {
    const error = new Error('Cache deletion failed')

    dropCacheKey.mockRejectedValue(error)

    await expect(
      drop(request, 'test-key')
    ).rejects.toThrow('Cache deletion failed')
  })

  test('should propagate synchronous errors from getCache', async () => {
    getCache.mockImplementation(() => {
      throw new Error('Cache not configured')
    })

    await expect(
      drop(request, 'test-key')
    ).rejects.toThrow('Cache not configured')

    expect(dropCacheKey).not.toHaveBeenCalled()
  })

  test('should resolve with undefined after successful deletion', async () => {
    dropCacheKey.mockResolvedValue(true)

    const result = await drop(request, 'test-key')

    expect(result).toBeUndefined()
  })
})
