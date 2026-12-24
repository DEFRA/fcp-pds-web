jest.mock('@hapi/hapi', () => ({
  server: jest.fn()
}))

jest.mock('../../app/plugins/index.js', () => ({
  registerPlugins: jest.fn()
}))

jest.mock('../../app/config', () => ({
  get: jest.fn()
}))

jest.mock('@hapi/catbox-redis', () => ({
  Engine: jest.fn()
}))

jest.mock('@hapi/catbox-memory', () => ({
  Engine: jest.fn()
}))

const Hapi = require('@hapi/hapi')
const Joi = require('joi')
const config = require('../../app/config')
const { registerPlugins } = require('../../app/plugins/index.js')
const { Engine: RedisEngine } = require('@hapi/catbox-redis')
const { Engine: MemoryEngine } = require('@hapi/catbox-memory')
const { createServer } = require('../../app/server')

describe('createServer', () => {
  let server
  let cache

  const defaultConfig = {
    env: 'test',
    host: 'localhost',
    port: 3000,
    redisHost: undefined,
    redisPort: 6379,
    redisPassword: undefined,
    redisPartition: 'fcp-pds-web',
    redisCacheName: 'reports',
    redisSegment: 'report-status',
    redisTtl: 3600000
  }

  const configure = (values = {}) => {
    const settings = {
      ...defaultConfig,
      ...values
    }

    config.get.mockImplementation(key => settings[key])
  }

  beforeEach(() => {
    jest.clearAllMocks()

    cache = {
      get: jest.fn(),
      set: jest.fn(),
      drop: jest.fn()
    }

    server = {
      app: {},
      validator: jest.fn(),
      cache: jest.fn().mockReturnValue(cache)
    }

    Hapi.server.mockReturnValue(server)
    registerPlugins.mockResolvedValue(undefined)

    configure()
  })

  test('should create and return a Hapi server', async () => {
    const result = await createServer()

    expect(Hapi.server).toHaveBeenCalledTimes(1)
    expect(result).toBe(server)
  })

  test('should use memory cache in test environment', async () => {
    configure({
      env: 'test',
      redisHost: 'localhost'
    })

    await createServer()

    const options = Hapi.server.mock.calls[0][0]

    expect(options.cache[0].provider.constructor)
      .toBe(MemoryEngine)

    expect(options.cache[0].provider.options)
      .toEqual({})
  })

  test('should use memory cache when Redis host is missing', async () => {
    configure({
      env: 'production',
      redisHost: undefined
    })

    await createServer()

    const options = Hapi.server.mock.calls[0][0]

    expect(options.cache[0].provider.constructor)
      .toBe(MemoryEngine)

    expect(options.cache[0].provider.options)
      .toEqual({})
  })

  test('should configure Redis without TLS in development', async () => {
    configure({
      env: 'development',
      redisHost: 'localhost',
      redisPort: 6379,
      redisPassword: 'password',
      redisPartition: 'development'
    })

    await createServer()

    const options = Hapi.server.mock.calls[0][0]

    expect(options.cache[0].provider.constructor)
      .toBe(RedisEngine)

    expect(options.cache[0].provider.options).toEqual({
      host: 'localhost',
      port: 6379,
      password: 'password',
      partition: 'development'
    })
  })

  test('should configure Redis with TLS in production', async () => {
    configure({
      env: 'production',
      redisHost: 'redis.example.com',
      redisPort: 6380,
      redisPassword: 'password',
      redisPartition: 'production'
    })

    await createServer()

    const options = Hapi.server.mock.calls[0][0]

    expect(options.cache[0].provider.constructor)
      .toBe(RedisEngine)

    expect(options.cache[0].provider.options).toEqual({
      host: 'redis.example.com',
      port: 6380,
      password: 'password',
      partition: 'production',
      tls: {
        minVersion: 'TLSv1.2'
      }
    })
  })

  test('should configure Redis without a password', async () => {
    configure({
      env: 'production',
      redisHost: 'redis.example.com',
      redisPassword: undefined
    })

    await createServer()

    const options = Hapi.server.mock.calls[0][0]

    expect(options.cache[0].provider.options.password)
      .toBeUndefined()
  })

  test('should configure Redis with an empty password', async () => {
    configure({
      env: 'production',
      redisHost: 'redis.example.com',
      redisPassword: ''
    })

    await createServer()

    const options = Hapi.server.mock.calls[0][0]

    expect(options.cache[0].provider.options.password)
      .toBeUndefined()
  })

  test('should configure Hapi server options', async () => {
    await createServer()

    expect(Hapi.server).toHaveBeenCalledWith(
      expect.objectContaining({
        host: 'localhost',
        port: 3000,
        routes: {
          validate: {
            options: {
              abortEarly: false
            }
          }
        },
        router: {
          stripTrailingSlash: true
        }
      })
    )
  })

  test('should configure Joi validation', async () => {
    await createServer()

    expect(server.validator).toHaveBeenCalledTimes(1)
    expect(server.validator).toHaveBeenCalledWith(Joi)
  })

  test('should configure the application cache', async () => {
    await createServer()

    expect(server.cache).toHaveBeenCalledWith({
      cache: 'reports',
      segment: 'report-status',
      expiresIn: 3600000
    })

    expect(server.app.cache).toBe(cache)
  })

  test('should register application plugins', async () => {
    await createServer()

    expect(registerPlugins).toHaveBeenCalledTimes(1)
    expect(registerPlugins).toHaveBeenCalledWith(server)
  })

  test('should wait for plugin registration before returning', async () => {
    let completeRegistration

    registerPlugins.mockImplementation(() => new Promise(resolve => {
      completeRegistration = resolve
    }))

    let completed = false

    const promise = createServer().then(() => {
      completed = true
    })

    await Promise.resolve()

    expect(completed).toBe(false)

    completeRegistration()

    await promise

    expect(completed).toBe(true)
  })

  test('should propagate plugin registration errors', async () => {
    const error = new Error('Plugin registration failed')

    registerPlugins.mockRejectedValue(error)

    await expect(createServer())
      .rejects.toThrow('Plugin registration failed')
  })
})
