jest.mock('../../../app/cache/get-cache', () => jest.fn())
jest.mock('../../../app/cache/set-cache-value', () => jest.fn())

const getCache = require('../../../app/cache/get-cache')
const setCacheValue = require('../../../app/cache/set-cache-value')
const set = require('../../../app/cache/set')

describe('set', () => {
  let request
  let cache

  beforeEach(() => {
    jest.clearAllMocks()

    cache = {
      set: jest.fn()
    }

    request = {
      server: {
        app: {
          cache
        }
      }
    }

    getCache.mockReturnValue(cache)
    setCacheValue.mockResolvedValue(true)
  })

  test('should retrieve the cache from the request', async () => {
    await set(request, 'test-key', 'test-value')

    expect(getCache).toHaveBeenCalledTimes(1)
    expect(getCache).toHaveBeenCalledWith(request)
  })

  test('should set the specified cache key and value', async () => {
    await set(request, 'report-123', {
      status: 'pending'
    })

    expect(setCacheValue).toHaveBeenCalledTimes(1)
    expect(setCacheValue).toHaveBeenCalledWith(
      cache,
      'report-123',
      {
        status: 'pending'
      }
    )
  })

  test('should wait for cache write to complete', async () => {
    let resolveSet

    setCacheValue.mockImplementation(() => new Promise(resolve => {
      resolveSet = resolve
    }))

    let completed = false

    const promise = set(request, 'test-key', 'test-value')
      .then(() => {
        completed = true
      })

    await Promise.resolve()

    expect(completed).toBe(false)

    resolveSet(true)

    await promise

    expect(completed).toBe(true)
  })

  test('should propagate errors from setCacheValue', async () => {
    const error = new Error('Cache write failed')

    setCacheValue.mockRejectedValue(error)

    await expect(
      set(request, 'test-key', 'test-value')
    ).rejects.toThrow('Cache write failed')
  })

  test('should propagate synchronous errors from getCache', async () => {
    getCache.mockImplementation(() => {
      throw new Error('Cache not configured')
    })

    await expect(
      set(request, 'test-key', 'test-value')
    ).rejects.toThrow('Cache not configured')

    expect(setCacheValue).not.toHaveBeenCalled()
  })

  test('should resolve with undefined after successful write', async () => {
    const result = await set(
      request,
      'test-key',
      'test-value'
    )

    expect(result).toBeUndefined()
  })

  test('should resolve with undefined when setCacheValue returns false', async () => {
    setCacheValue.mockResolvedValue(false)

    const result = await set(
      request,
      'test-key',
      'test-value'
    )

    expect(result).toBeUndefined()
  })
})
