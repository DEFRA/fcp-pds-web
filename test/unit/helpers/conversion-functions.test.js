jest.mock('../../../app/helpers/to-currency-string')

const { toCurrencyString } = require('../../../app/helpers/to-currency-string')
const {
  convertDateToDDMMYYYY,
  convertDebtIdToText,
  convertToCSV,
  convertToPence,
  convertToPounds,
  convertValueToStringFormat
} = require('../../../app/helpers/conversion-functions')
const {
  ADMINISTRATIVE,
  ADMINISTRATIVE_TEXT,
  IRREGULAR,
  IRREGULAR_TEXT
} = require('../../../app/constants/request-editor/debt-types')

describe('conversion functions', () => {
  beforeEach(() => {
    jest.resetAllMocks()
  })

  describe('convertDateToDDMMYYYY', () => {
    test('pads single digit day and month', () => {
      expect(convertDateToDDMMYYYY(1, 2, 2026)).toBe('01/02/2026')
    })

    test('does not pad double digit day and month', () => {
      expect(convertDateToDDMMYYYY(12, 11, 2026)).toBe('12/11/2026')
    })

    test('accepts string values', () => {
      expect(convertDateToDDMMYYYY('3', '4', '2026')).toBe('03/04/2026')
    })
  })

  describe('convertDebtIdToText', () => {
    test('returns administrative text for administrative id', () => {
      expect(convertDebtIdToText(ADMINISTRATIVE)).toBe(ADMINISTRATIVE_TEXT)
    })

    test('returns irregular text for irregular id', () => {
      expect(convertDebtIdToText(IRREGULAR)).toBe(IRREGULAR_TEXT)
    })

    test.each(['unknown', '', undefined, null])('returns empty string for invalid id %s', (id) => {
      expect(convertDebtIdToText(id)).toBe('')
    })
  })

  describe('convertToCSV', () => {
    test('uses object keys as the header row', () => {
      const csv = convertToCSV([{ a: 1, b: 2 }])

      expect(csv.split('\n')[0]).toBe('"a","b"')
    })

    test('creates a quoted row for each record', () => {
      const csv = convertToCSV([{ a: 1, b: 2 }, { a: 3, b: 4 }])

      expect(csv).toBe('"a","b"\n"1","2"\n"3","4"')
    })

    test('handles a single column', () => {
      expect(convertToCSV([{ a: 'x' }])).toBe('"a"\n"x"')
    })

    test('throws when data is empty', () => {
      expect(() => convertToCSV([])).toThrow()
    })
  })

  describe('convertToPence', () => {
    test.each([
      [10, 1000],
      [10.5, 1050],
      [10.55, 1055],
      [0.5, 50],
      [0, 0],
      ['12.3', 1230],
      ['7', 700]
    ])('converts %s pounds to %s pence', (pounds, expected) => {
      expect(convertToPence(pounds)).toBe(expected)
    })
  })

  describe('convertToPounds', () => {
    test.each([
      [100, 1],
      [12345, 123.45],
      [5, 0.05],
      [0, 0],
      [-250, -2.5]
    ])('converts %s pence to %s pounds', (pence, expected) => {
      expect(convertToPounds(pence)).toBe(expected)
    })
  })

  describe('convertValueToStringFormat', () => {
    test('converts pence to pounds before formatting', () => {
      toCurrencyString.mockReturnValue('£123.45')

      convertValueToStringFormat(12345)

      expect(toCurrencyString).toHaveBeenCalledWith(123.45)
    })

    test('returns the formatted currency string', () => {
      toCurrencyString.mockReturnValue('£123.45')

      expect(convertValueToStringFormat(12345)).toBe('£123.45')
    })
  })
})
