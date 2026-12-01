const { executeApiCall } = require('./search-helpers/api-client')
const { CircuitBreaker } = require('./search-helpers/circuit-breaker')
const config = require('../config')
const { buildFilenameQueryPath, buildSearchQueryPath } = require('./search-helpers/query-builder')

const TIMEOUT_MS = config.get('statementDbTimeoutMs')
const FAILURE_THRESHOLD = config.get('statementDbFailureThreshold')
const RESET_TIMEOUT_MS = config.get('statementDbResetTimeoutMs')

const breaker = new CircuitBreaker(TIMEOUT_MS, FAILURE_THRESHOLD, RESET_TIMEOUT_MS)

const getByFilename = async (filename) => {
  const path = buildFilenameQueryPath(filename)
  const payload = await executeApiCall(path, config.get('statementPublisherEndpoint'), breaker, TIMEOUT_MS)

  if (!payload) {
    return null
  }

  const rows = payload?.statements ?? (Array.isArray(payload) ? payload : [payload])
  return rows[0] || null
}

const search = async (criteria = {}, limit = 100, offset = 0) => {
  const path = buildSearchQueryPath(criteria, limit, offset)
  const payload = await executeApiCall(path, config.get('statementPublisherEndpoint'), breaker, TIMEOUT_MS)

  const rows = payload?.statements ?? payload?.rows ?? (Array.isArray(payload) ? payload : [])
  const continuationToken = payload?.continuationToken ?? (rows.length < limit ? null : offset + rows.length)

  const totalCount = payload?.total ?? null

  return { statements: rows, continuationToken, totalCount }
}

const getCircuitState = () => breaker.getState()

module.exports = { getByFilename, search, getCircuitState }
