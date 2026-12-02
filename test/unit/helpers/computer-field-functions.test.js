jest.mock('../../../app/helpers/conversion-functions')
jest.mock('../../../app/helpers/to-currency-string')

const { convertValueToStringFormat, convertToPounds, convertDebtIdToText } = require('../../../app/helpers/conversion-functions')
const { toCurrencyString } = require('../../../app/helpers/to-currency-string')
const {
  addInvoiceLineFields,
  addPaymentRequestFields,
  addDebtDataFields
} = require('../../../app/helpers/computed-field-functions')

const MILLISECONDS_PER_DAY = 1000 * 60 * 60 * 24

describe('computed field functions', () => {
  beforeEach(() => {
    jest.resetAllMocks()
    convertValueToStringFormat.mockImplementation(value => `text-${value}`)
  })

  describe('addInvoiceLineFields', () => {
    test('adds valueText from the converted value', () => {
      const result = addInvoiceLineFields({ invoiceLineId: 1, value: 100 })

      expect(convertValueToStringFormat).toHaveBeenCalledWith(100)
      expect(result.valueText).toBe('text-100')
    })

    test('retains existing properties', () => {
      const result = addInvoiceLineFields({ invoiceLineId: 1, value: 100 })

      expect(result).toMatchObject({ invoiceLineId: 1, value: 100 })
    })

    test('does not mutate the input', () => {
      const input = { invoiceLineId: 1, value: 100 }

      addInvoiceLineFields(input)

      expect(input).toEqual({ invoiceLineId: 1, value: 100 })
    })
  })

  describe('addPaymentRequestFields', () => {
    const NOW = new Date('2026-12-02T12:00:00.000Z').getTime()

    beforeEach(() => {
      jest.useFakeTimers().setSystemTime(NOW)
    })

    afterEach(() => {
      jest.useRealTimers()
    })

    test('adds valueText from the value', () => {
      const result = addPaymentRequestFields({ value: 500 })

      expect(result.valueText).toBe('text-500')
    })

    test('uses netValue for netValueText when present', () => {
      const result = addPaymentRequestFields({ value: 500, netValue: 300 })

      expect(result.netValueText).toBe('text-300')
    })

    test('falls back to value for netValueText when netValue is missing', () => {
      const result = addPaymentRequestFields({ value: 500 })

      expect(result.netValueText).toBe('text-500')
    })

    test('falls back to value for netValueText when netValue is 0', () => {
      const result = addPaymentRequestFields({ value: 500, netValue: 0 })

      expect(result.netValueText).toBe('text-500')
    })

    test('calculates daysWaiting from received date', () => {
      const received = new Date(NOW - 5 * MILLISECONDS_PER_DAY)

      const result = addPaymentRequestFields({ value: 500, received })

      expect(result.daysWaiting).toBe(5)
    })

    test('rounds daysWaiting to the nearest day', () => {
      const received = new Date(NOW - 2.6 * MILLISECONDS_PER_DAY)

      const result = addPaymentRequestFields({ value: 500, received })

      expect(result.daysWaiting).toBe(3)
    })

    test('returns 0 daysWaiting when received now', () => {
      const result = addPaymentRequestFields({ value: 500, received: new Date(NOW) })

      expect(result.daysWaiting).toBe(0)
    })

    test('formats received date as dd/mm/yyyy', () => {
      const received = new Date(2026, 10, 7)

      const result = addPaymentRequestFields({ value: 500, received })

      expect(result.receivedFormatted).toBe('07/11/2026')
    })

    test.each([undefined, null])('returns empty daysWaiting and receivedFormatted when received is %s', (received) => {
      const result = addPaymentRequestFields({ value: 500, received })

      expect(result.daysWaiting).toBe('')
      expect(result.receivedFormatted).toBe('')
    })

    test('retains existing properties', () => {
      const result = addPaymentRequestFields({ paymentRequestId: 1, value: 500 })

      expect(result).toMatchObject({ paymentRequestId: 1, value: 500 })
    })

    test('does not mutate the input', () => {
      const input = { paymentRequestId: 1, value: 500 }

      addPaymentRequestFields(input)

      expect(input).toEqual({ paymentRequestId: 1, value: 500 })
    })
  })

  describe('addDebtDataFields', () => {
    beforeEach(() => {
      convertToPounds.mockImplementation(value => value / 100)
      toCurrencyString.mockImplementation(value => `£${value}`)
      convertDebtIdToText.mockImplementation(id => `debt-${id}`)
    })

    test('adds netValueText converted to pounds and formatted as currency', () => {
      const result = addDebtDataFields({ netValue: 12345, debtType: 'adm' })

      expect(convertToPounds).toHaveBeenCalledWith(12345)
      expect(toCurrencyString).toHaveBeenCalledWith(123.45)
      expect(result.netValueText).toBe('£123.45')
    })

    test('adds debtTypeText from the debt type', () => {
      const result = addDebtDataFields({ netValue: 100, debtType: 'irr' })

      expect(convertDebtIdToText).toHaveBeenCalledWith('irr')
      expect(result.debtTypeText).toBe('debt-irr')
    })

    test('retains existing properties', () => {
      const result = addDebtDataFields({ debtDataId: 1, netValue: 100, debtType: 'adm' })

      expect(result).toMatchObject({ debtDataId: 1, netValue: 100, debtType: 'adm' })
    })

    test('does not mutate the input', () => {
      const input = { netValue: 100, debtType: 'adm' }

      addDebtDataFields(input)

      expect(input).toEqual({ netValue: 100, debtType: 'adm' })
    })
  })
})
