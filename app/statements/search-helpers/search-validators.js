const { DEFAULT_STATEMENT_SEARCH_LIMIT } = require('../../constants/default-pagination-values')
const { MAX_STATEMENTS_PER_PAGE } = require('../../constants/min-max-values')

const validateAndNormalizeLimit = (limit) => {
  const normalized = Number(limit)
  if (Number.isNaN(normalized)) {
    return DEFAULT_STATEMENT_SEARCH_LIMIT
  }
  return Math.min(normalized, MAX_STATEMENTS_PER_PAGE)
}

const validateOffset = (offset) => {
  const normalized = Number(offset)
  return Number.isInteger(normalized) && normalized > 0 ? normalized : 0
}

const hasCriteria = (criteria) => {
  return !!(
    criteria?.filename ||
    criteria?.schemeId ||
    criteria?.marketingYear ||
    criteria?.frn ||
    criteria?.timestamp
  )
}

module.exports = {
  validateAndNormalizeLimit,
  validateOffset,
  hasCriteria
}
