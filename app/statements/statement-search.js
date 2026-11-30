const { filenameSearch } = require('./search-helpers/filename-search')
const { constructedFilenameSearch } = require('./search-helpers/constructed-filename-search')
const { dbSearch } = require('./search-helpers/db-search')
const { apiBlobSearch } = require('./search-helpers/api-blob-search')
const { downloadStatement } = require('./search-helpers/download-statement')
const { DEFAULT_SEARCH_LIMIT, validateAndNormalizeLimit, validateOffset, hasCriteria } = require('./search-helpers/search-validators')
const { sendRequestsLog } = require('./search-helpers/send-requests-log')
const { STATEMENT_REQUEST_TYPES } = require('../constants/statement-request-types')
const { NO_STATEMENT_SEARCH_CRITERIA_ERROR } = require('../constants/validation-errors')
const unknown = require('../constants/unknown')

const EMPTY_RESULT = { statements: [], continuationToken: null }

const safeDbSearch = async (pageLimit, offset, criteria) => {
  try {
    return await dbSearch(pageLimit, offset, criteria)
  } catch (err) {
    console.warn('DB search failed, falling back to blob listing:', err?.message || err)
    return null
  }
}

const hasStatements = result => Array.isArray(result?.statements) && result.statements.length > 0

const searchStatements = async (criteria, limit = DEFAULT_SEARCH_LIMIT, offset = 0, username = unknown) => {
  const pageLimit = validateAndNormalizeLimit(limit)
  const pageOffset = validateOffset(offset)

  if (!hasCriteria(criteria)) {
    return { ...EMPTY_RESULT, error: NO_STATEMENT_SEARCH_CRITERIA_ERROR }
  }

  await sendRequestsLog({
    username,
    searchTerms: criteria,
    type: STATEMENT_REQUEST_TYPES.SEARCH,
    timestamp: new Date().toISOString()
  })

  const filenameResult = await filenameSearch(criteria)
  if (filenameResult) {
    // A full filename search is exact, so an empty result is final
    return filenameResult
  }

  const fallbackSteps = [
    () => constructedFilenameSearch(criteria),
    () => safeDbSearch(pageLimit, pageOffset, criteria),
    () => apiBlobSearch(pageLimit, pageOffset, criteria)
  ]

  for (const step of fallbackSteps) {
    const result = await step()
    if (hasStatements(result)) {
      return result
    }
  }

  return EMPTY_RESULT
}

module.exports = {
  searchStatements,
  downloadStatement
}
