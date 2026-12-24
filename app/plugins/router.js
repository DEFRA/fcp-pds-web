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
  require('../routes/sequence'),
  require('../routes/sitemap'),
  require('../routes/static'),
  require('../routes/loading'),
  require('../routes/download-report-list'),
  require('../routes/download-report-list/report'),
  require('../routes/download-report-list/request-editor-report'),
  require('../routes/report-list/report-generation'),
  require('../routes/generate-report-list/payment-requests-report-v2'),
  require('../routes/generate-report-list/ap-ar-report')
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
