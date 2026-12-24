const getCache = require('../../../app/cache/get-cache')

describe('getCache', () => {
  test('should return the cache from the request server', () => {
    const cache = {
      get: jest.fn(),
      set: jest.fn(),
      drop: jest.fn()
    }

    const request = {
      server: {
        app: {
          cache
        }
      }
    }

    const result = getCache(request)

    expect(result).toBe(cache)
  })

  test('should return undefined when cache is not configured', () => {
    const request = {
      server: {
        app: {}
      }
    }

    const result = getCache(request)

    expect(result).toBeUndefined()
  })

  test('should return the same cache instance on repeated calls', () => {
    const cache = {
      get: jest.fn()
    }

    const request = {
      server: {
        app: {
          cache
        }
      }
    }

    expect(getCache(request)).toBe(cache)
    expect(getCache(request)).toBe(cache)
  })
})
