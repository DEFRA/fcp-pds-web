const Hapi = require('@hapi/hapi')
const Joi = require('joi')
const { registerPlugins } = require('./plugins/index.js')
const config = require('./config')

async function createServer () {
  const serverOptions = {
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
    }
  }

  if (config.cache && typeof config.cache.catbox === 'function') {
    serverOptions.cache = [{
      name: config.cache.cacheName,
      provider: {
        constructor: config.cache.catbox,
        options: config.cache.catboxOptions
      }
    }]
  }

  const server = Hapi.server(serverOptions)

  if (serverOptions.cache) {
    server.app.cache = server.cache({
      cache: config.cache.cacheName,
      segment: config.cache.segment,
      expiresIn: config.cache.ttl
    })
  }

  server.validator(Joi)
  await registerPlugins(server)

  return server
}

module.exports = { createServer }
