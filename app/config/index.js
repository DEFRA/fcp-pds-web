const convict = require('convict')
const convictFormatWithValidator = require('convict-format-with-validator')
const authConfig = require('./auth')
const storageConfig = require('./storage')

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
  googleTagManagerContainerId: {
    doc: 'Google Tag Manager container ID',
    format: String,
    default: '',
    env: 'GOOGLE_TAG_MANAGER_CONTAINER_ID'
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
  },
  redisHost: {
    doc: 'Redis hostname for report job caching',
    format: String,
    default: '',
    env: 'REDIS_HOSTNAME'
  },
  redisPort: {
    doc: 'Redis port',
    format: 'port',
    default: 6379,
    env: 'REDIS_PORT'
  },
  redisPassword: {
    doc: 'Redis password',
    format: String,
    default: '',
    sensitive: true,
    env: 'REDIS_PASSWORD'
  },
  redisPartition: {
    doc: 'Redis cache partition',
    format: String,
    default: 'fcp-pds-web',
    env: 'REDIS_PARTITION'
  },
  redisCacheName: {
    doc: 'Report preparation cache name',
    format: String,
    default: 'reportPreparation',
    env: 'REDIS_CACHE_NAME'
  },
  redisSegment: {
    doc: 'Report status cache segment',
    format: String,
    default: 'reportStatus',
    env: 'REDIS_STATEMENT_SEGMENT'
  },
  redisTtl: {
    doc: 'Report cache TTL in milliseconds',
    format: Number,
    default: 600000,
    env: 'REDIS_TTL'
  }
})

config.set('approvedEmailDomains', config.get('approvedEmailDomains')
  .flatMap(domain => domain.split(';'))
  .map(domain => domain.trim())
  .filter(Boolean))

config.validate({ allowed: 'strict' })

// Attach auth config
const configWithAuth = config.getProperties()
configWithAuth.authConfig = authConfig
configWithAuth.storageConfig = storageConfig

module.exports = {
  get: config.get.bind(config),
  getProperties: config.getProperties.bind(config),
  has: config.has.bind(config),
  validate: config.validate.bind(config),
  isDev: config.get('isDev'),
  isProd: config.get('env') === 'production',
  authConfig,
  storageConfig,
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
