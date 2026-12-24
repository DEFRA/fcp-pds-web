const auth = require('./auth')
const cookies = require('./cookies')
const crumb = require('./crumb')
const error = require('./error')
const inert = require('./inert')
const logging = require('./logging')
const router = require('./router')
const sessionCache = require('./session-cache')
const viewContext = require('./view-context')
const vision = require('./vision')

async function registerPlugins (server) {
  const plugins = [
    logging,
    inert,
    auth,
    error,
    vision,
    viewContext,
    router,
    cookies,
    crumb,
    sessionCache
  ]

  await server.register(plugins)
}

module.exports = { registerPlugins }
