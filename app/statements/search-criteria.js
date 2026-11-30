const { parseStatementFilename } = require('../helpers/parse-statement-filename')

const SEARCH_FILTER_FIELDS = ['filename', 'schemeId', 'marketingYear', 'frn', 'timestamp']

const getSearchFilters = (source = {}) => {
  const filters = {}
  for (const field of SEARCH_FILTER_FIELDS) {
    const value = source[field]
    if (value !== undefined && value !== null && String(value) !== '') {
      filters[field] = value
    }
  }
  return filters
}

const parseAndMergeFilename = (filters) => {
  if (!filters.filename) {
    return filters
  }

  const parsed = parseStatementFilename(filters.filename)
  if (!parsed?.isValid) {
    return filters
  }

  return {
    filename: filters.filename,
    schemeId: filters.schemeId || parsed.schemeId,
    marketingYear: filters.marketingYear || parsed.marketingYear,
    frn: filters.frn || parsed.frn,
    timestamp: filters.timestamp || parsed.timestamp
  }
}

const toInteger = value => value ? Number.parseInt(value) : null

const buildSearchCriteria = (filters) => {
  const merged = parseAndMergeFilename(filters)

  return {
    filename: merged.filename || null,
    schemeId: toInteger(merged.schemeId),
    marketingYear: toInteger(merged.marketingYear),
    frn: toInteger(merged.frn),
    timestamp: merged.timestamp
  }
}

module.exports = {
  SEARCH_FILTER_FIELDS,
  getSearchFilters,
  parseAndMergeFilename,
  buildSearchCriteria
}
