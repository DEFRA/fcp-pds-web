const getCache = require('../../app/cache/get-cache')

describe('get cache object', () => {
  test('returns request.server.app.cache', () => {
    const cache = {}
    const request = { server: { app: { cache } } }

    expect(getCache(request)).toBe(cache)
  })
})
