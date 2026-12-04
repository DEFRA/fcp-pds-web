const drop = require('../../app/cache/drop')

describe('drop cache', () => {
  const key = 'Key'
  let cache, request

  beforeEach(() => {
    cache = { drop: jest.fn().mockResolvedValue(undefined) }
    request = { server: { app: { cache } } }
  })

  test('drops the requested key', async () => {
    await drop(request, key)

    expect(cache.drop).toHaveBeenCalledWith(key)
  })

  test('does not throw if the cache drop throws synchronously', async () => {
    cache.drop.mockImplementation(() => { throw new Error('Cache drop failed') })

    await expect(drop(request, key)).resolves.toBeUndefined()
  })

  test('propagates a rejected cache drop', async () => {
    cache.drop.mockRejectedValue(new Error('Cache drop failed'))

    await expect(drop(request, key)).rejects.toThrow('Cache drop failed')
  })
})
