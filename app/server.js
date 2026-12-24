const Hapi = require('@hapi/hapi')
const Joi = require('joi')

const { registerPlugins } = require('./plugins/index.js')
const config = require('./config')

async function createServer () {
  const useRedis =
    config.get('env') !== 'test' &&
    Boolean(config.get('redisHost'))

  const Engine = useRedis
    ? require('@hapi/catbox-redis').Engine
    : require('@hapi/catbox-memory').Engine

  const cacheOptions = useRedis
    ? {
        host: config.get('redisHost'),
        port: config.get('redisPort'),
        password: config.get('redisPassword') || undefined,
        partition: config.get('redisPartition'),
        ...(config.get('env') !== 'development'
          ? { tls: { minVersion: 'TLSv1.2' } }
          : {})
      }
    : {}

  const server = Hapi.server({
    host: config.get('host'),
    port: config.get('port'),
    routes: {
      validate: {
        options: {
          abortEarly: false
        }
      }
    },
    router: {
      stripTrailingSlash: true
    },
    cache: [{
      name: config.get('redisCacheName'),
      provider: {
        constructor: Engine,
        options: cacheOptions
      }
    }]
  })

  server.validator(Joi)

  server.app.cache = server.cache({
    cache: config.get('redisCacheName'),
    segment: config.get('redisSegment'),
    expiresIn: config.get('redisTtl')
  })

  await registerPlugins(server)

  return server
}

module.exports = { createServer }
