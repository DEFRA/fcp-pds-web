const { getPoundValue } = require('../../../app/helpers/get-pound-value')

describe('getPoundValue', () => {
  test('should convert pence to pounds', () => {
    expect(getPoundValue(12345)).toBe('123.45')
  })

  test('should convert 100 pence to one pound', () => {
    expect(getPoundValue(100)).toBe('1.00')
  })

  test('should return 0.00 when value is zero', () => {
    expect(getPoundValue(0)).toBe('0.00')
  })

  test('should return 0.00 when value is null', () => {
    expect(getPoundValue(null)).toBe('0.00')
  })

  test('should return 0.00 when value is undefined', () => {
    expect(getPoundValue(undefined)).toBe('0.00')
  })

  test('should return 0.00 when value is an empty string', () => {
    expect(getPoundValue('')).toBe('0.00')
  })

  test('should convert string values to pounds', () => {
    expect(getPoundValue('25050')).toBe('250.50')
  })

  test('should round to two decimal places', () => {
    expect(getPoundValue(123.456)).toBe('1.23')
  })

  test('should handle negative values', () => {
    expect(getPoundValue(-12345)).toBe('-123.45')
  })

  test('should handle small values', () => {
    expect(getPoundValue(1)).toBe('0.01')
  })
})
