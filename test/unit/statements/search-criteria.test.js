const { getSearchFilters, parseAndMergeFilename, buildSearchCriteria } = require('../../../app/statements/search-criteria')

const FILENAME = 'FFC_PaymentDelinkedStatement_DP_2024_1100021264_2025101508224868.pdf'

describe('search-criteria', () => {
  describe('getSearchFilters', () => {
    test('returns only provided search fields', () => {
      const result = getSearchFilters({
        frn: 1100021264,
        marketingYear: '',
        schemeId: null,
        timestamp: undefined,
        page: 2,
        perPage: 5000,
        crumb: 'abc'
      })

      expect(result).toEqual({ frn: 1100021264 })
    })

    test('keeps every search field when all are provided', () => {
      const source = { filename: FILENAME, schemeId: 4, marketingYear: 2024, frn: 1100021264, timestamp: '01-01-2025' }

      expect(getSearchFilters(source)).toEqual(source)
    })

    test('returns an empty object when no source is provided', () => {
      expect(getSearchFilters()).toEqual({})
    })
  })

  describe('parseAndMergeFilename', () => {
    test('returns filters unchanged when there is no filename', () => {
      const filters = { frn: 1100021264 }

      expect(parseAndMergeFilename(filters)).toBe(filters)
    })

    test('returns filters unchanged when the filename cannot be parsed', () => {
      const filters = { filename: 'not-a-statement.pdf' }

      expect(parseAndMergeFilename(filters)).toBe(filters)
    })

    test('fills criteria from a valid filename', () => {
      expect(parseAndMergeFilename({ filename: FILENAME })).toEqual({
        filename: FILENAME,
        schemeId: expect.any(Number),
        marketingYear: 2024,
        frn: 1100021264,
        timestamp: '2025101508224868'
      })
    })

    test('prefers explicitly provided criteria over parsed values', () => {
      const result = parseAndMergeFilename({ filename: FILENAME, frn: 1234567890 })

      expect(result.frn).toBe(1234567890)
    })
  })

  describe('buildSearchCriteria', () => {
    test('converts numeric fields to integers', () => {
      expect(buildSearchCriteria({ schemeId: '4', marketingYear: '2024', frn: '1100021264', timestamp: '01-01-2025' })).toEqual({
        filename: null,
        schemeId: 4,
        marketingYear: 2024,
        frn: 1100021264,
        timestamp: '01-01-2025'
      })
    })

    test('sets missing fields to null', () => {
      expect(buildSearchCriteria({ frn: 1100021264 })).toEqual({
        filename: null,
        schemeId: null,
        marketingYear: null,
        frn: 1100021264,
        timestamp: undefined
      })
    })

    test('merges criteria parsed from the filename', () => {
      const result = buildSearchCriteria({ filename: FILENAME })

      expect(result).toEqual(expect.objectContaining({ filename: FILENAME, marketingYear: 2024, frn: 1100021264 }))
    })
  })
})
