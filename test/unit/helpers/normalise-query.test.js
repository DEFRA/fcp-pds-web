const { normaliseQuery } = require('../../../app/helpers/normalise-query')

describe('normaliseQuery', () => {
  test('should return null dates when schemeId is provided', () => {
    const query = {
      'select-type': 'payments',
      schemeId: '123',
      year: '2025',
      prn: 'PRN123',
      frn: 'FRN456',
      revenueOrCapital: 'Revenue'
    }

    const result = normaliseQuery(query)

    expect(result).toEqual({
      reportType: 'payments',
      schemeId: '123',
      year: '2025',
      prn: 'PRN123',
      revenueOrCapital: 'Revenue',
      frn: 'FRN456',
      startDate: null,
      endDate: null
    })
  })

  test('should generate dates when schemeId is not provided', () => {
    const query = {
      'select-type': 'ap',
      'start-date-day': '1',
      'start-date-month': '2',
      'start-date-year': '2025',
      'end-date-day': '28',
      'end-date-month': '2',
      'end-date-year': '2025'
    }

    const result = normaliseQuery(query)

    expect(result.startDate).toBe('2025-02-01')
    expect(result.endDate).toBe('2025-02-28')
    expect(result.reportType).toBe('ap')
  })

  test('should use default start date when start date is incomplete', () => {
    const query = {
      'select-type': 'ap',
      'start-date-day': '',
      'start-date-month': '',
      'start-date-year': '',
      'end-date-day': '31',
      'end-date-month': '12',
      'end-date-year': '2025'
    }

    const result = normaliseQuery(query)

    expect(result.startDate).toBe('2015-01-01')
    expect(result.endDate).toBe('2025-12-31')
  })

  test('should use current date when end date is incomplete', () => {
    jest.useFakeTimers().setSystemTime(new Date('2025-06-15T12:00:00Z'))

    const query = {
      'select-type': 'ap',
      'start-date-day': '1',
      'start-date-month': '1',
      'start-date-year': '2025',
      'end-date-day': '',
      'end-date-month': '',
      'end-date-year': ''
    }

    const result = normaliseQuery(query)

    expect(result.startDate).toBe('2025-01-01')
    expect(result.endDate).toBe('2025-06-15')

    jest.useRealTimers()
  })

  test('should generate dates when schemeId is provided with a complete date range', () => {
    const query = {
      schemeId: '123',
      'start-date-day': '1',
      'start-date-month': '1',
      'start-date-year': '2025',
      'end-date-day': '31',
      'end-date-month': '12',
      'end-date-year': '2025'
    }

    const result = normaliseQuery(query)

    expect(result.startDate).toBe('2025-01-01')
    expect(result.endDate).toBe('2025-12-31')
  })

  test('should preserve all other query parameters', () => {
    const query = {
      'select-type': 'report',
      schemeId: '456',
      year: '2024',
      prn: '123456',
      frn: '987654',
      revenueOrCapital: 'Capital'
    }

    const result = normaliseQuery(query)

    expect(result).toEqual({
      reportType: 'report',
      schemeId: '456',
      year: '2024',
      prn: '123456',
      revenueOrCapital: 'Capital',
      frn: '987654',
      startDate: null,
      endDate: null
    })
  })

  test('should return undefined for missing optional parameters', () => {
    const result = normaliseQuery({
      schemeId: '123'
    })

    expect(result).toEqual({
      reportType: undefined,
      schemeId: '123',
      year: undefined,
      prn: undefined,
      revenueOrCapital: undefined,
      frn: undefined,
      startDate: null,
      endDate: null
    })
  })
})
