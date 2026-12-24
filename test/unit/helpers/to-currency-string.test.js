const { toCurrencyString } = require('../../../app/helpers/to-currency-string')

describe('toCurrencyString', () => {
  describe('positive values', () => {
    test.each([
      [0, '£0.00'],
      [5, '£5.00'],
      [5.5, '£5.50'],
      [100, '£100.00'],
      [999.99, '£999.99'],
      [1000, '£1,000.00'],
      [1234.5, '£1,234.50'],
      [1234567.89, '£1,234,567.89'],
      [1000000000, '£1,000,000,000.00']
    ])('formats %s as %s', (input, expected) => {
      expect(toCurrencyString(input)).toBe(expected)
    })
  })

  describe('negative values', () => {
    test.each([
      [-5, '-£5.00'],
      [-0.5, '-£0.50'],
      [-1234.5, '-£1,234.50'],
      [-1234567.89, '-£1,234,567.89']
    ])('formats %s as %s', (input, expected) => {
      expect(toCurrencyString(input)).toBe(expected)
    })

    test('treats negative zero as positive', () => {
      expect(toCurrencyString(-0)).toBe('£0.00')
    })

    test('keeps the minus sign when a small negative rounds to zero (documents existing behaviour)', () => {
      expect(toCurrencyString(-0.001)).toBe('-£0.00')
    })
  })

  describe('rounding', () => {
    test.each([
      [0.999, '£1.00'],
      [999.999, '£1,000.00'],
      [1.239, '£1.24'],
      [1.231, '£1.23'],
      [-999.999, '-£1,000.00']
    ])('rounds %s to %s', (input, expected) => {
      expect(toCurrencyString(input)).toBe(expected)
    })
  })

  describe('input types', () => {
    test('accepts numeric strings', () => {
      expect(toCurrencyString('1234.5')).toBe('£1,234.50')
    })

    test('returns "-£NaN" for NaN (documents existing behaviour)', () => {
      expect(toCurrencyString(NaN)).toBe('-£NaN')
    })
  })

  test('always returns a string with two decimal places', () => {
    expect(toCurrencyString(42)).toMatch(/^-?£[\d,]+\.\d{2}$/)
  })
})
