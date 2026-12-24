const { isLeapYear } = require('../../../app/helpers/is-leap-year')
const { NOT_A_LEAP_YEAR_ERROR } = require('../../../app/constants/validation-errors')

describe('isLeapYear', () => {
  let errorMessage

  beforeEach(() => {
    errorMessage = {}
  })

  describe('29 February in a leap year', () => {
    test.each(['2024', '2028', '2000', '2400'])('does not set an error for %s', (year) => {
      isLeapYear({ day: '29', month: '02', year }, errorMessage)

      expect(errorMessage).toEqual({})
    })
  })

  describe('29 February in a non-leap year', () => {
    test.each(['2023', '2025', '2026', '1900', '2100'])('sets a date error for %s', (year) => {
      isLeapYear({ day: '29', month: '02', year }, errorMessage)

      expect(errorMessage['date-error']).toEqual({ text: NOT_A_LEAP_YEAR_ERROR })
    })

    test('only sets the date-error key', () => {
      isLeapYear({ day: '29', month: '02', year: '2025' }, errorMessage)

      expect(Object.keys(errorMessage)).toEqual(['date-error'])
    })

    test('overwrites an existing date error', () => {
      errorMessage['date-error'] = { text: 'previous error' }

      isLeapYear({ day: '29', month: '02', year: '2025' }, errorMessage)

      expect(errorMessage['date-error']).toEqual({ text: NOT_A_LEAP_YEAR_ERROR })
    })

    test('retains other existing errors', () => {
      errorMessage.other = { text: 'other error' }

      isLeapYear({ day: '29', month: '02', year: '2025' }, errorMessage)

      expect(errorMessage.other).toEqual({ text: 'other error' })
    })
  })

  describe('dates that are not 29 February', () => {
    test.each([
      ['28', '02', '2025'],
      ['01', '02', '2025'],
      ['29', '01', '2025'],
      ['29', '03', '2025'],
      ['31', '12', '2025']
    ])('does not set an error for %s/%s/%s', (day, month, year) => {
      isLeapYear({ day, month, year }, errorMessage)

      expect(errorMessage).toEqual({})
    })
  })

  describe('format sensitivity', () => {
    test('ignores unpadded day and month values (documents existing behaviour)', () => {
      isLeapYear({ day: '29', month: '2', year: '2025' }, errorMessage)

      expect(errorMessage).toEqual({})
    })

    test('ignores numeric day and month values (documents existing behaviour)', () => {
      isLeapYear({ day: 29, month: 2, year: '2025' }, errorMessage)

      expect(errorMessage).toEqual({})
    })
  })

  describe('missing input', () => {
    test.each([undefined, null, {}])('does not throw or set an error when payload is %p', (payload) => {
      expect(() => isLeapYear(payload, errorMessage)).not.toThrow()
      expect(errorMessage).toEqual({})
    })
  })

  test('returns undefined', () => {
    expect(isLeapYear({ day: '29', month: '02', year: '2025' }, errorMessage)).toBeUndefined()
  })
})
