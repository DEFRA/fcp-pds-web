const { formatDate } = require('../../../app/helpers/format-date')

describe('formatDate', () => {
  test.each([
    [1, '01'],
    [9, '09'],
    [0, '00']
  ])('pads single digit number %s to %s', (input, expected) => {
    expect(formatDate(input)).toBe(expected)
  })

  test.each([
    [10, '10'],
    [12, '12'],
    [99, '99'],
    [2026, '2026']
  ])('does not pad number %s with two or more digits', (input, expected) => {
    expect(formatDate(input)).toBe(expected)
  })

  test.each([
    ['1', '01'],
    ['09', '09'],
    ['12', '12']
  ])('accepts string input %s', (input, expected) => {
    expect(formatDate(input)).toBe(expected)
  })

  test('truncates decimal values', () => {
    expect(formatDate('5.9')).toBe('05')
  })

  test('does not pad negative numbers correctly (documents existing behaviour)', () => {
    expect(formatDate(-5)).toBe('0-5')
  })

  test.each(['abc', '', undefined, null])('returns "NaN" for non-numeric input %s', (input) => {
    expect(formatDate(input)).toBe('NaN')
  })

  test('returns a string', () => {
    expect(typeof formatDate(3)).toBe('string')
  })
})
