const { buildPaginationItems } = require('../helpers')

const buildHoldsViewModel = ({ results, page, perPage, frn, schemeName }) => {
  const totalPages = Math.ceil(results.numberOfHolds / perPage)
  const filters = { frn, name: schemeName }
  const extraQuery = Object.entries(filters)
    .filter(([, value]) => value)
    .map(([key, value]) => `&${key}=${encodeURIComponent(value)}`)
    .join('')

  return {
    ...results,
    frn,
    schemeName,
    page,
    perPage,
    totalPages,
    paginationItems: buildPaginationItems(page, totalPages, perPage, filters),
    extraQuery
  }
}

module.exports = {
  buildHoldsViewModel
}
