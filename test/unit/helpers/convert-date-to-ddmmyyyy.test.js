const { convertDateToDDMMYYYY } = require('../../../app/helpers/convert-date-to-ddmmyyyy')

describe('convertDateToDDMMYYYY', () => {
  test('should convert an ISO date to DD/MM/YYYY format', () => {
    const result = convertDateToDDMMYYYY('2025-01-15')

    expect(result).toBe('15/01/2025')
  })

  test('should convert a date with a timestamp', () => {
    const result = convertDateToDDMMYYYY('2025-06-20T12:00:00Z')

    expect(result).toBe('20/06/2025')
  })

  test('should return null when date is null', () => {
    expect(convertDateToDDMMYYYY(null)).toBeNull()
  })

  test('should return null when date is undefined', () => {
    expect(convertDateToDDMMYYYY(undefined)).toBeNull()
  })

  test('should return null when date is an empty string', () => {
    expect(convertDateToDDMMYYYY('')).toBeNull()
  })

  test('should return Invalid Date when date is invalid', () => {
    expect(convertDateToDDMMYYYY('not-a-date')).toBe('Invalid Date')
  })

  test('should convert a Date object', () => {
    const date = new Date('2025-12-25T12:00:00Z')

    expect(convertDateToDDMMYYYY(date)).toBe('25/12/2025')
  })

  test('should handle leap year dates', () => {
    expect(convertDateToDDMMYYYY('2024-02-29')).toBe('29/02/2024')
  })
})
