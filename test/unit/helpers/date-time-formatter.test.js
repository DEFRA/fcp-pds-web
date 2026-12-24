const {
  formatDateFromParts,
  formatDateFromString,
  formatDateTimeFromString
} = require('../../../app/helpers/date-time-formatter')

describe('date-time-formatter', () => {
  describe('formatDateFromParts', () => {
    test('should format a complete date', () => {
      expect(formatDateFromParts(5, 3, 2025))
        .toBe('2025-03-05')
    })

    test('should pad single-digit days and months', () => {
      expect(formatDateFromParts(1, 1, 2025))
        .toBe('2025-01-01')
    })

    test('should return null when day is missing', () => {
      expect(formatDateFromParts(null, 3, 2025))
        .toBeNull()
    })

    test('should return null when month is missing', () => {
      expect(formatDateFromParts(5, null, 2025))
        .toBeNull()
    })

    test('should return null when year is missing', () => {
      expect(formatDateFromParts(5, 3, null))
        .toBeNull()
    })

    test('should return null when all parts are missing', () => {
      expect(formatDateFromParts())
        .toBeNull()
    })

    test('should handle string date parts', () => {
      expect(formatDateFromParts('9', '7', '2025'))
        .toBe('2025-07-09')
    })
  })

  describe('formatDateFromString', () => {
    test('should format a date using the default input format', () => {
      expect(formatDateFromString('25/12/2025 14:30'))
        .toBe('25/12/2025')
    })

    test('should format a date using a custom input format', () => {
      expect(formatDateFromString('2025-06-15', 'YYYY-MM-DD'))
        .toBe('15/06/2025')
    })

    test('should return Unknown when date is null', () => {
      expect(formatDateFromString(null))
        .toBe('Unknown')
    })

    test('should return Unknown when date is undefined', () => {
      expect(formatDateFromString(undefined))
        .toBe('Unknown')
    })

    test('should return Unknown when date is empty', () => {
      expect(formatDateFromString(''))
        .toBe('Unknown')
    })
  })

  describe('formatDateTimeFromString', () => {
    test('should format a valid ISO timestamp', () => {
      expect(formatDateTimeFromString('2025-12-25T14:30:00Z'))
        .toBe('25/12/2025 - 14:30')
    })

    test('should format a timestamp using a custom input format', () => {
      expect(formatDateTimeFromString(
        '15/06/2025 09:45',
        'DD/MM/YYYY HH:mm'
      )).toBe('15/06/2025 - 09:45')
    })

    test('should return Unknown when date is null', () => {
      expect(formatDateTimeFromString(null))
        .toBe('Unknown')
    })

    test('should return Unknown when date is undefined', () => {
      expect(formatDateTimeFromString(undefined))
        .toBe('Unknown')
    })

    test('should return Unknown when date is empty', () => {
      expect(formatDateTimeFromString(''))
        .toBe('Unknown')
    })

    test('should return Invalid date for an invalid timestamp', () => {
      expect(formatDateTimeFromString('not-a-date'))
        .toBe('Invalid date')
    })

    test('should return Invalid date for an impossible date', () => {
      expect(formatDateTimeFromString(
        '31/02/2025 10:00',
        'DD/MM/YYYY HH:mm'
      )).toBe('Invalid date')
    })
  })
})
