const { buildViewContext, handleSchemesError, prepareSearchParams, performSearch } = require('../statements/search-helpers/download-helper')
const schema = require('./schemas/download-statements')
const { getStatementSchemes } = require('../helpers')
const { downloadStatement, sendRequestsLog } = require('../statements')

const { GET, POST } = require('../constants/api-methods')
const { DEFAULT_PER_PAGE } = require('../constants/default-pagination-values')
const { BAD_REQUEST, SEE_OTHER, SUCCESS, NOT_FOUND, INTERNAL_SERVER_ERROR, FORBIDDEN } = require('../constants/http-status-codes')
const { STATEMENT_PATHS } = require('../constants/paths')
const { applicationAdmin, statementViewer } = require('../auth/permissions')
const { STATEMENT_REQUEST_TYPES } = require('../constants/statement-request-types')
const {
  SCHEMES_LOAD_ERROR,
  STATEMENT_ACCESS_DENIED_ERROR,
  STATEMENT_DOWNLOAD_ERROR,
  STATEMENT_NOT_FOUND_ERROR,
  STATEMENT_SEARCH_ERROR
} = require('../constants/validation-errors')
const { STATEMENT_VIEWS } = require('../constants/views')

const SEARCH_PARAM_FIELDS = ['filename', 'schemeId', 'marketingYear', 'frn', 'timestamp', 'limit']
const AUTH_SCOPE = { scope: [applicationAdmin, statementViewer] }

const getUsername = (request) => {
  const account = request.auth?.credentials?.account
  return account?.name || account?.username || account?.email
}

const handleGetDownloadStatements = async (request, h) => {
  try {
    const schemes = await getStatementSchemes()
    return h.view(STATEMENT_VIEWS.DOWNLOAD_STATEMENTS, buildViewContext(schemes, {}, { crumb: request.plugins.crumb }))
  } catch (err) {
    console.error('Error fetching schemes:', err)
    return handleSchemesError(h, SCHEMES_LOAD_ERROR)
  }
}

const handleDownloadStatementsValidationFailure = async (request, h, error) => {
  try {
    const schemes = await getStatementSchemes()
    return h
      .view(STATEMENT_VIEWS.DOWNLOAD_STATEMENTS, buildViewContext(schemes, request.payload, { additionalContext: { error }, crumb: request.plugins.crumb }))
      .code(BAD_REQUEST)
      .takeover()
  } catch (err) {
    console.error('Error fetching schemes in validation failure:', err)
    return handleSchemesError(h, SCHEMES_LOAD_ERROR)
  }
}

const handlePostDownloadStatements = (request, h) => {
  const params = new URLSearchParams()
  for (const field of SEARCH_PARAM_FIELDS) {
    const value = request.payload[field]
    if (value !== undefined && value !== null && String(value) !== '') {
      params.set(field, value)
    }
  }
  params.set('pageNumber', '0')
  return h.redirect(`${STATEMENT_PATHS.STATEMENT_RESULTS}?${params.toString()}`).code(SEE_OTHER)
}

const handleStatementResultsValidationFailure = (request, h, error) => {
  return h
    .view(STATEMENT_VIEWS.STATEMENT_RESULTS, buildViewContext(null, request.query, { additionalContext: { error } }))
    .code(BAD_REQUEST)
    .takeover()
}

const handleGetStatementResults = async (request, h) => {
  try {
    const { searchCriteria, limit, offsetOrToken } = prepareSearchParams(request.query, DEFAULT_PER_PAGE)
    const searchResult = await performSearch(searchCriteria, limit, offsetOrToken, getUsername(request))

    if (searchResult?.error) {
      return h.view(STATEMENT_VIEWS.STATEMENT_RESULTS, buildViewContext(null, request.query, {
        additionalContext: { error: { message: searchResult.error } }
      }))
    }

    const { statements, continuationToken, totalCount } = searchResult
    return h.view(STATEMENT_VIEWS.STATEMENT_RESULTS, buildViewContext(null, request.query, {
      additionalContext: { statements, continuationToken, totalCount }
    }))
  } catch (err) {
    console.error('Error in GET statement-results handler:', err)
    const error = { message: err.message || STATEMENT_SEARCH_ERROR }
    return h.view(STATEMENT_VIEWS.STATEMENT_RESULTS, buildViewContext(null, request.query, { additionalContext: { error } }))
  }
}

const handleDownloadFile = async (request, h) => {
  try {
    const { filename } = request.params

    await sendRequestsLog({
      username: getUsername(request),
      searchTerms: { filename },
      type: STATEMENT_REQUEST_TYPES.DOWNLOAD,
      timestamp: new Date().toISOString()
    })

    const download = await downloadStatement(filename)

    return h.response(download.readableStreamBody)
      .type('application/pdf')
      .header('Content-Disposition', `attachment; filename="${filename}"`)
      .code(SUCCESS)
  } catch (err) {
    console.error('Download error:', err)
    if (err.statusCode === FORBIDDEN) {
      return h.response({ error: STATEMENT_ACCESS_DENIED_ERROR }).code(FORBIDDEN)
    }
    if (err.statusCode === NOT_FOUND || err.code === 'BlobNotFound') {
      return h.response({ error: STATEMENT_NOT_FOUND_ERROR }).code(NOT_FOUND)
    }
    return h.response({ error: STATEMENT_DOWNLOAD_ERROR }).code(INTERNAL_SERVER_ERROR)
  }
}

module.exports = [
  {
    method: GET,
    path: STATEMENT_PATHS.DOWNLOAD_STATEMENTS,
    options: {
      auth: AUTH_SCOPE,
      handler: handleGetDownloadStatements
    }
  },
  {
    method: POST,
    path: STATEMENT_PATHS.DOWNLOAD_STATEMENTS,
    options: {
      auth: AUTH_SCOPE,
      validate: {
        payload: schema,
        failAction: handleDownloadStatementsValidationFailure
      },
      handler: handlePostDownloadStatements
    }
  },
  {
    method: GET,
    path: STATEMENT_PATHS.STATEMENT_RESULTS,
    options: {
      auth: AUTH_SCOPE,
      validate: {
        query: schema,
        failAction: handleStatementResultsValidationFailure
      },
      handler: handleGetStatementResults
    }
  },
  {
    method: GET,
    path: STATEMENT_PATHS.DOWNLOAD_STATEMENT_FILE,
    options: {
      auth: AUTH_SCOPE,
      handler: handleDownloadFile
    }
  }
]
