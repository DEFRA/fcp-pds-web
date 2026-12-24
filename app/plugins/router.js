const config = require('../config')

const routes = [].concat(
  require('../routes/accessibility'),
  require('../routes/alerts'),
  require('../routes/authenticate'),
  require('../routes/closures'),
  require('../routes/cookies'),
  require('../routes/dev-auth'),
  require('../routes/healthy'),
  require('../routes/healthz'),
  require('../routes/home'),
  require('../routes/login'),
  require('../routes/logout'),
  require('../routes/payment-requests'),
  require('../routes/metrics'),
  require('../routes/privacy'),
  require('../routes/request-editor/capture-debt'),
  require('../routes/request-editor/capture'),
  require('../routes/request-editor/enrich'),
  require('../routes/request-editor/enrich-request'),
  require('../routes/request-editor/manual-ledger-check'),
  require('../routes/request-editor/manual-ledger-review'),
  require('../routes/request-editor/manual-ledger'),
  require('../routes/request-editor/quality-check'),
  require('../routes/sequence'),
  require('../routes/sitemap'),
  require('../routes/static')
)

if (config.batchGeneratorEnabled) {
  routes.push(...require('../routes/batch-generator'))
}

module.exports = {
  plugin: {
    name: 'router',
    register: (server, _options) => {
      server.route(routes)
    }
  }
}
