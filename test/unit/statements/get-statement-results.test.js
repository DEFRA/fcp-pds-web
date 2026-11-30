jest.mock('../../../app/statements/statement-search', () => ({
  searchStatements: jest.fn()
}))

const { searchStatements } = require('../../../app/statements/statement-search')
const { getStatementResults, buildStatementResultsViewModel } = require('../../../app/statements/get-statement-results')

const STATEMENT = { filename: 'statement.pdf', scheme: 'DP', year: '2024', frn: '1100021264', timestamp: '15-10-2025 08:22' }

describe('get-statement-results', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    jest.spyOn(console, 'error').mockImplementation(() => {})
  })

  describe('getStatementResults', () => {
    test('searches with criteria built from the query using the default page size', async () => {
      searchStatements.mockResolvedValue({ statements: [STATEMENT], totalCount: 1 })

      await getStatementResults({ frn: '1100021264', marketingYear: '2024' }, 'Test User')

      expect(searchStatements).toHaveBeenCalledWith(
        { filename: null, schemeId: null, marketingYear: 2024, frn: 1100021264, timestamp: undefined },
        2500,
        0,
        'Test User'
      )
    })

    test('converts page and perPage to an offset', async () => {
      searchStatements.mockResolvedValue({ statements: [STATEMENT], totalCount: 12000 })

      await getStatementResults({ frn: '1100021264', page: '3', perPage: '5000' }, 'Test User')

      expect(searchStatements).toHaveBeenCalledWith(expect.any(Object), 5000, 10000, 'Test User')
    })

    test('returns statements with pagination for multi-page results', async () => {
      searchStatements.mockResolvedValue({ statements: [STATEMENT], totalCount: 6000 })

      const result = await getStatementResults({ frn: '1100021264', page: '2' }, 'Test User')

      expect(result).toEqual(expect.objectContaining({
        frn: '1100021264',
        statements: [STATEMENT],
        totalCount: 6000,
        page: 2,
        perPage: 2500,
        totalPages: 3,
        extraQuery: '&frn=1100021264',
        errors: null
      }))
      expect(result.paginationItems).toEqual([
        { number: 1, href: '?page=1&perPage=2500&frn=1100021264', current: false },
        { number: 2, href: '?page=2&perPage=2500&frn=1100021264', current: true },
        { number: 3, href: '?page=3&perPage=2500&frn=1100021264', current: false }
      ])
    })

    test('returns no pages when the total count is unknown', async () => {
      searchStatements.mockResolvedValue({ statements: [STATEMENT], totalCount: null })

      const result = await getStatementResults({ frn: '1100021264' }, 'Test User')

      expect(result.totalPages).toBe(0)
      expect(result.paginationItems).toEqual([])
    })

    test('returns the search error as a view error', async () => {
      searchStatements.mockResolvedValue({ statements: [], error: 'At least one search criterion must be provided' })

      const result = await getStatementResults({}, 'Test User')

      expect(result.statements).toEqual([])
      expect(result.errors).toEqual({ details: [{ message: 'At least one search criterion must be provided' }] })
    })

    test('returns a generic view error without internal detail when the search throws', async () => {
      searchStatements.mockRejectedValue(new Error('connect ECONNREFUSED 127.0.0.1:3010'))

      const result = await getStatementResults({ frn: '1100021264' }, 'Test User')

      expect(result.errors).toEqual({ details: [{ message: 'Statements could not be searched at this time. Please try again later.' }] })
      expect(result.statements).toEqual([])
      expect(console.error).toHaveBeenCalledWith('Error searching for statements:', expect.any(Error))
    })
  })

  describe('buildStatementResultsViewModel', () => {
    test('encodes filter values in the extra query', () => {
      const result = buildStatementResultsViewModel({ filters: { timestamp: '01-01-2025 10:00' }, page: 1, perPage: 2500 })

      expect(result.extraQuery).toBe('&timestamp=01-01-2025%2010%3A00')
    })
  })
})
