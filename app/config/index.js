const convict = require('convict')
const convictFormatWithValidator = require('convict-format-with-validator')
const authConfig = require('./auth')
const storageConfig = require('./storage')
const cacheConfig = require('./cache')

convict.addFormats(convictFormatWithValidator)
const milliseconds = 1000
const seconds = 60
const minutes = 60
const hours = 24
const daysPerYear = 365

const config = convict({
  env: {
    doc: 'The application environment.',
    format: ['production', 'development', 'test'],
    default: 'development',
    env: 'NODE_ENV'
  },
  isDev: {
    doc: 'True if the application is in development mode.',
    format: Boolean,
    default: process.env.NODE_ENV === 'development'
  },
  serviceName: {
    doc: 'The name of the service.',
    format: String,
    default: 'Payment and Document Services',
    env: 'SERVICE_NAME'
  },
  host: {
    doc: 'The host to bind.',
    format: 'ipaddress',
    default: '0.0.0.0',
    env: 'HOST'
  },
  port: {
    doc: 'The port to bind.',
    format: 'port',
    default: 3023,
    env: 'PORT',
    arg: 'port'
  },
  staticCacheTimeoutMillis: {
    doc: 'Cache timeout for static assets in milliseconds.',
    format: Number,
    default: 604800000,
    env: 'STATIC_CACHE_TIMEOUT_MILLIS'
  },

  paymentsEndpoint: {
    doc: 'Payments service endpoint',
    format: String,
    default: '',
    env: 'PAYMENTS_SERVICE_ENDPOINT'
  },
  trackingEndpoint: {
    doc: 'Tracking service endpoint',
    format: String,
    default: '',
    env: 'TRACKING_SERVICE_ENDPOINT'
  },
  injectionEndpoint: {
    doc: 'Injection service endpoint',
    format: String,
    default: '',
    env: 'INJECTION_SERVICE_ENDPOINT'
  },
  alertingEndpoint: {
    doc: 'Alerting service endpoint',
    format: String,
    default: '',
    env: 'ALERTING_SERVICE_ENDPOINT'
  },
  statementPublisherEndpoint: {
    doc: 'Statement publisher endpoint',
    format: String,
    default: '',
    env: 'STATEMENT_PUBLISHER_ENDPOINT'
  },
  retentionEndpoint: {
    doc: 'Retention service endpoint',
    format: String,
    default: '',
    env: 'RETENTION_ENDPOINT'
  },
  batchProcessorEndpoint: {
    doc: 'Batch Processor service endpoint',
    format: String,
    default: '',
    env: 'BATCH_PROCESSOR_ENDPOINT'
  },
  googleAnalyticsMeasurementId: {
    doc: 'Google Analytics Measurement ID',
    format: String,
    default: '',
    env: 'GOOGLE_ANALYTICS_MEASUREMENT_ID'
  },
  analyticsEnabled: {
    doc: 'Enable analytics functionality.',
    format: Boolean,
    default: true,
    env: 'ANALYTICS_ENABLED'
  },
  analyticsAlwaysTrack: {
    doc: 'Load analytics regardless of the visitor consent preference.',
    format: Boolean,
    default: false,
    env: 'ANALYTICS_ALWAYS_TRACK'
  },
  approvedEmailDomains: {
    doc: 'Approved email domains for user registration.',
    format: Array,
    default: [],
    env: 'APPROVED_EMAIL_DOMAINS'
  }
})

config.set('approvedEmailDomains', config.get('approvedEmailDomains')
  .flatMap(domain => domain.split(';'))
  .map(domain => domain.trim())
  .filter(Boolean))

config.validate({ allowed: 'strict' })

const isDev = config.get('isDev')
const isTest = config.get('env') === 'test'
const useRedis = !(isTest || cacheConfig.host === undefined)

cacheConfig.catboxOptions = useRedis
  ? {
      ...cacheConfig.catboxOptions,
      tls: isDev ? undefined : { minVersion: 'TLSv1.2' }
    }
  : {}
cacheConfig.catbox = useRedis ? require('@hapi/catbox-redis').Engine : require('@hapi/catbox-memory').Engine

if (useRedis) {
  console.info('Redis enabled. TTL:', cacheConfig.ttl)
} else {
  console.info('Using in-memory cache')
}

// Attach auth config
const configWithAuth = config.getProperties()
configWithAuth.authConfig = authConfig
configWithAuth.storageConfig = storageConfig

module.exports = {
  get: config.get.bind(config),
  getProperties: config.getProperties.bind(config),
  has: config.has.bind(config),
  validate: config.validate.bind(config),
  isDev,
  isTest,
  isProd: config.get('env') === 'production',
  useRedis,
  authConfig,
  storageConfig,
  cache: cacheConfig,
  cookieOptions: {
    ttl: process.env.COOKIE_TTL_IN_MILLIS ?? milliseconds * seconds * minutes * hours * daysPerYear,
    isSameSite: 'Lax',
    encoding: 'base64json',
    isSecure: process.env.NODE_ENV === 'production',
    isHttpOnly: true,
    clearInvalid: false,
    strictHeader: true
  },
  batchGeneratorEnabled: process.env.BATCH_GENERATOR_ENABLED || true
}
