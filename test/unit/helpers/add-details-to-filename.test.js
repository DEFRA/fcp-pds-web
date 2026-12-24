const { addDetailsToFilename } = require('../../../app/helpers/add-details-to-filename')

describe('addDetailsToFilename', () => {
  const reportName = 'report.csv'

  test('should throw an error when filename does not end with .csv', () => {
    expect(() => addDetailsToFilename('report.xlsx', {}))
      .toThrow('Filename must end with .csv')
  })

  test('should return the original filename when no query parameters are provided', () => {
    expect(addDetailsToFilename(reportName, {}))
      .toBe('report.csv')
  })

  test('should append schemeId when provided', () => {
    expect(addDetailsToFilename(reportName, { schemeId: '123' }))
      .toBe('report_schemeId_123.csv')
  })

  test('should append year when provided', () => {
    expect(addDetailsToFilename(reportName, { year: '2025' }))
      .toBe('report_year_2025.csv')
  })

  test('should append prn when provided', () => {
    expect(addDetailsToFilename(reportName, { prn: '123456789' }))
      .toBe('report_123456789.csv')
  })

  test('should append frn when provided', () => {
    expect(addDetailsToFilename(reportName, { frn: '987654321' }))
      .toBe('report_frn_987654321.csv')
  })

  test('should append revenueOrCapital when provided', () => {
    expect(addDetailsToFilename(reportName, { revenueOrCapital: 'Revenue' }))
      .toBe('report_Revenue.csv')
  })

  test('should trim whitespace from revenueOrCapital', () => {
    expect(addDetailsToFilename(reportName, { revenueOrCapital: '  Revenue  ' }))
      .toBe('report_Revenue.csv')
  })

  test('should handle null revenueOrCapital', () => {
    expect(addDetailsToFilename(reportName, { revenueOrCapital: null }))
      .toBe('report.csv')
  })

  test('should handle empty revenueOrCapital', () => {
    expect(addDetailsToFilename(reportName, { revenueOrCapital: '' }))
      .toBe('report.csv')
  })

  test('should append date range when both dates are provided', () => {
    expect(addDetailsToFilename(reportName, {
      startDate: '01/01/2025',
      endDate: '31/12/2025'
    })).toBe('report_from_01/01/2025_to_31/12/2025.csv')
  })

  test('should not append date range when only startDate is provided', () => {
    expect(addDetailsToFilename(reportName, {
      startDate: '01/01/2025'
    })).toBe('report.csv')
  })

  test('should not append date range when only endDate is provided', () => {
    expect(addDetailsToFilename(reportName, {
      endDate: '31/12/2025'
    })).toBe('report.csv')
  })

  test('should append multiple query parameters', () => {
    expect(addDetailsToFilename(reportName, {
      schemeId: '123',
      year: '2025',
      revenueOrCapital: 'Revenue',
      prn: '456',
      frn: '789'
    })).toBe('report_schemeId_123_year_2025_Revenue_456_frn_789.csv')
  })

  test('should ignore undefined query parameters', () => {
    expect(addDetailsToFilename(reportName, {
      schemeId: undefined,
      year: undefined,
      revenueOrCapital: undefined,
      prn: undefined,
      frn: undefined
    })).toBe('report.csv')
  })
})
