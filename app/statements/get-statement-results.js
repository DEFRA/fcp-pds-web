const { searchStatements } = require('./statement-search')
const { getSearchFilters, buildSearchCriteria } = require('./search-criteria')
const { buildPaginationItems, parsePaginationParams } = require('../helpers/pagination')
const { DEFAULT_PER_PAGE } = require('../constants/default-pagination-values')

const SEARCH_ERROR = 'Statements could not be searched at this time. Please try again later.'

const buildExtraQuery = filters => Object.entries(filters)
  .map(([key, value]) => `&${key}=${encodeURIComponent(value)}`)
  .join('')

const toErrors = message => ({ details: [{ message }] })

const buildStatementResultsViewModel = ({ filters, page, perPage, statements = [], totalCount = null, errors = null }) => {
  const totalPages = totalCount ? Math.ceil(totalCount / perPage) : 0

  return {
    ...filters,
    statements,
    totalCount,
    page,
    perPage,
    totalPages,
    paginationItems: buildPaginationItems(page, totalPages, perPage, filters),
    extraQuery: buildExtraQuery(filters),
    errors
  }
}

const getStatementResults = async (query, username) => {
  const { page, perPage } = parsePaginationParams(query, DEFAULT_PER_PAGE)
  const filters = getSearchFilters(query)
  const offset = (page - 1) * perPage

  try {
    const { statements, totalCount, error } = await searchStatements(buildSearchCriteria(filters), perPage, offset, username)

    if (error) {
      return buildStatementResultsViewModel({ filters, page, perPage, errors: toErrors(error) })
    }

    return buildStatementResultsViewModel({ filters, page, perPage, statements, totalCount })
  } catch (err) {
    console.error('Error searching for statements:', err)
    return buildStatementResultsViewModel({ filters, page, perPage, errors: toErrors(SEARCH_ERROR) })
  }
}

module.exports = {
  buildStatementResultsViewModel,
  getStatementResults
}
