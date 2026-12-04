jest.mock('../../app/config', () => ({ cache: { ttl: 10000 } }))

const { set } = require('../../app/cache')

describe('set cache', () => {
  const key = 'Key'
  const value = 'Value'
  let cache, request

  beforeEach(() => {
    cache = { set: jest.fn().mockResolvedValue(undefined) }
    request = { server: { app: { cache } } }
  })

  test('writes the value with the configured TTL', async () => {
    await set(request, key, value)

    expect(cache.set).toHaveBeenCalledWith(key, value, 10000)
  })

  test('does not throw if the cache write rejects', async () => {
    cache.set.mockRejectedValue(new Error('Cache write failed'))

    await expect(set(request, key, value)).resolves.toBeUndefined()
  })
})
