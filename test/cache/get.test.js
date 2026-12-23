const get = require('../../app/cache/get')

describe('get cache', () => {
  const key = 'Key'
  let cache, request

  beforeEach(() => {
    cache = { get: jest.fn().mockResolvedValue('Value') }
    request = { server: { app: { cache } } }
  })

  test('returns the cached value for the requested key', async () => {
    await expect(get(request, key)).resolves.toBe('Value')
    expect(cache.get).toHaveBeenCalledWith(key)
  })

  test('returns null for a cache miss', async () => {
    cache.get.mockResolvedValue(null)

    await expect(get(request, key)).resolves.toBeNull()
  })

  test('returns undefined if the cache read rejects', async () => {
    cache.get.mockRejectedValue(new Error('Cache read failed'))

    await expect(get(request, key)).resolves.toBeUndefined()
  })
})
