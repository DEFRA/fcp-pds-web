const ACCESSIBILITY_PATHS = {
  ACCESSIBILITY: '/accessibility'
}

const AUTH_PATHS = {
  AUTHENTICATE: '/authenticate',
  DEV_AUTH: '/dev-auth',
  LOGIN: '/login',
  LOGOUT: '/logout'
}

const BATCH_GENERATOR_PATHS = {
  GENERATOR: '/batch-generator/generator',
  CONFIRM: '/batch-generator/confirm',
  DOWNLOAD: '/batch-generator/download'
}

const CLOSURE_PATHS = {
  ADD: '/closure/add',
  ADD_CONFIRM: '/closure/add-confirm',
  BULK: '/closure/bulk',
  EXISTS: '/closure/exists',
  EXTRACT: '/closure/extract',
  GUIDE: '/closure/DS1-Agreement%20closures%20-%20service%20design.pdf',
  MANAGE: '/closure/manage',
  REMOVE: '/closure/remove',
  REMOVE_CONFIRM: '/closure/remove-confirm',
  SEARCH: '/closure/search'
}

const COOKIES_PATHS = {
  COOKIES: '/cookies'
}

const HEALTHCHECK_PATHS = {
  HEALTHY: '/healthy',
  HEALTHZ: '/healthz'
}

const HOME_PATHS = {
  HOME: '/'
}

const METRICS_PATHS = {
  METRICS: '/metrics'
}

const PRIVACY_PATHS = {
  PRIVACY: '/privacy'
}

const SEQUENCE_PATHS = {
  EDIT_SEQUENCE: '/edit-sequence',
  EDIT_SEQUENCE_CONFIRM: '/edit-sequence/confirm',
  SEQUENCE: '/sequence'
}

const SITEMAP_PATHS = {
  SITEMAP: '/sitemap'
}

const STATEMENT_PATHS = {
  DOWNLOAD_STATEMENTS: '/download-statements',
  DOWNLOAD_STATEMENT_FILE: '/download-statements/download/{filename*}',
  STATEMENT_RESULTS: '/statement-results',
  STATUS_REPORT: '/status-report',
  STATUS_REPORT_SEARCH: '/status-report/search',
  STATUS_REPORT_DOWNLOAD: '/status-report/download',
  STATUS_REPORT_DOWNLOAD_PREPARE: '/status-report/download/prepare'
}

const STATIC_PATHS = {
  ASSETS: '/assets',
  STATIC: '/static'
}

module.exports = {
  ACCESSIBILITY_PATHS,
  AUTH_PATHS,
  BATCH_GENERATOR_PATHS,
  CLOSURE_PATHS,
  COOKIES_PATHS,
  HEALTHCHECK_PATHS,
  HOME_PATHS,
  METRICS_PATHS,
  PRIVACY_PATHS,
  SEQUENCE_PATHS,
  SITEMAP_PATHS,
  STATEMENT_PATHS,
  STATIC_PATHS
}
