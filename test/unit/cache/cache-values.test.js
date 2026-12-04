jest.mock('../../../app/config', () => ({ cache: { ttl: 1000 } }))

const getCache = require('../../../app/cache/get-cache')
const getCacheValue = require('../../../app/cache/get-cache-value')
const setCacheValue = require('../../../app/cache/set-cache-value')
const dropCacheKey = require('../../../app/cache/drop-cache-key')

describe('cache values', () => {
  let cache

  beforeEach(() => {
    jest.spyOn(console, 'debug').mockImplementation(() => {})
    jest.spyOn(console, 'error').mockImplementation(() => {})
    cache = { get: jest.fn(), set: jest.fn(), drop: jest.fn() }
  })

  afterEach(() => jest.restoreAllMocks())

  test('getCache returns the server cache', () => {
    const request = { server: { app: { cache } } }
    expect(getCache(request)).toBe(cache)
  })

  test('getCacheValue returns the cached value', async () => {
    cache.get.mockResolvedValue({ status: 'processing' })
    await expect(getCacheValue(cache, 'job')).resolves.toEqual({ status: 'processing' })
  })

  test('getCacheValue throws when the cache fails', async () => {
    cache.get.mockRejectedValue(new Error('down'))
    await expect(getCacheValue(cache, 'job')).rejects.toThrow('No cache value for key: job, Error: down')
  })

  test('setCacheValue sets the value with the configured ttl', async () => {
    await expect(setCacheValue(cache, 'job', { status: 'completed' })).resolves.toBe(true)
    expect(cache.set).toHaveBeenCalledWith('job', { status: 'completed' }, 1000)
  })

  test('setCacheValue returns false when the cache fails', async () => {
    cache.set.mockRejectedValue(new Error('down'))
    await expect(setCacheValue(cache, 'job', {})).resolves.toBe(false)
  })

  test('dropCacheKey drops the key', async () => {
    cache.drop.mockResolvedValue(undefined)
    await dropCacheKey(cache, 'job')
    expect(cache.drop).toHaveBeenCalledWith('job')
  })

  test('dropCacheKey returns undefined when the cache throws', async () => {
    cache.drop.mockImplementation(() => { throw new Error('down') })
    await expect(dropCacheKey(cache, 'job')).resolves.toBeUndefined()
  })
})
