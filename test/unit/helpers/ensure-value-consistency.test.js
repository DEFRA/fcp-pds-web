const { ensureValueConsistency } = require('../../../app/helpers/ensure-value-consistency')

const createPaymentRequest = (value, lines) => ({
  value,
  invoiceLines: lines.map(([description, lineValue]) => ({ description, value: lineValue }))
})

describe('ensureValueConsistency', () => {
  describe('when line total matches the payment request value', () => {
    test('does not change any invoice line', () => {
      const paymentRequest = createPaymentRequest(300, [['G00 - Gross', 100], ['P02 - Penalty', 200]])

      ensureValueConsistency(paymentRequest)

      expect(paymentRequest.invoiceLines.map(x => x.value)).toEqual([100, 200])
    })

    test('does not change a request with negative values that sum correctly', () => {
      const paymentRequest = createPaymentRequest(-50, [['G00 - Gross', -100], ['P02 - Penalty', 50]])

      ensureValueConsistency(paymentRequest)

      expect(paymentRequest.invoiceLines.map(x => x.value)).toEqual([-100, 50])
    })
  })

  describe('when line total is lower than the payment request value', () => {
    test('adds the positive variation to the first gross line', () => {
      const paymentRequest = createPaymentRequest(310, [['P02 - Penalty', 100], ['G00 - Gross', 200]])

      ensureValueConsistency(paymentRequest)

      expect(paymentRequest.invoiceLines.map(x => x.value)).toEqual([100, 210])
    })
  })

  describe('when line total is higher than the payment request value', () => {
    test('subtracts the variation from the first gross line', () => {
      const paymentRequest = createPaymentRequest(290, [['P02 - Penalty', 100], ['G00 - Gross', 200]])

      ensureValueConsistency(paymentRequest)

      expect(paymentRequest.invoiceLines.map(x => x.value)).toEqual([100, 190])
    })
  })

  describe('when there are multiple gross lines', () => {
    test('applies the variation only to the first gross line', () => {
      const paymentRequest = createPaymentRequest(310, [['P02 - Penalty', 50], ['G00 - Gross', 100], ['G00 - Gross', 150]])

      ensureValueConsistency(paymentRequest)

      expect(paymentRequest.invoiceLines.map(x => x.value)).toEqual([50, 110, 150])
    })
  })

  describe('when there is no gross line', () => {
    test('applies the variation to the first line', () => {
      const paymentRequest = createPaymentRequest(310, [['P02 - Penalty', 100], ['P03 - Other', 200]])

      ensureValueConsistency(paymentRequest)

      expect(paymentRequest.invoiceLines.map(x => x.value)).toEqual([110, 200])
    })
  })

  describe('when the first line is the gross line', () => {
    test('applies the variation to the first line (index 0 is treated as no gross line)', () => {
      const paymentRequest = createPaymentRequest(310, [['G00 - Gross', 100], ['P02 - Penalty', 200]])

      ensureValueConsistency(paymentRequest)

      expect(paymentRequest.invoiceLines.map(x => x.value)).toEqual([110, 200])
    })

    test('applies the variation to the first line when a later gross line also exists', () => {
      const paymentRequest = createPaymentRequest(310, [['G00 - Gross', 100], ['G00 - Gross', 200]])

      ensureValueConsistency(paymentRequest)

      expect(paymentRequest.invoiceLines.map(x => x.value)).toEqual([110, 200])
    })
  })

  describe('when there is a single invoice line', () => {
    test('applies the variation to that line', () => {
      const paymentRequest = createPaymentRequest(150, [['G00 - Gross', 100]])

      ensureValueConsistency(paymentRequest)

      expect(paymentRequest.invoiceLines[0].value).toBe(150)
    })
  })

  describe('gross line matching', () => {
    test('only matches descriptions that start with G00', () => {
      const paymentRequest = createPaymentRequest(310, [['P02 - Penalty', 100], ['Not G00', 100], ['G00 - Gross', 100]])

      ensureValueConsistency(paymentRequest)

      expect(paymentRequest.invoiceLines.map(x => x.value)).toEqual([100, 100, 110])
    })
  })

  describe('after adjustment', () => {
    test.each([
      [500, [['A', 100], ['G00', 100]]],
      [50, [['A', 100], ['G00', 100]]],
      [-20, [['A', 10], ['G00', 10]]]
    ])('line total equals payment request value %s', (value, lines) => {
      const paymentRequest = createPaymentRequest(value, lines)

      ensureValueConsistency(paymentRequest)

      const total = paymentRequest.invoiceLines.reduce((sum, line) => sum + line.value, 0)
      expect(total).toBe(value)
    })

    test('mutates the payment request in place and returns undefined', () => {
      const paymentRequest = createPaymentRequest(210, [['A', 100], ['G00', 100]])

      const result = ensureValueConsistency(paymentRequest)

      expect(result).toBeUndefined()
      expect(paymentRequest.invoiceLines[1].value).toBe(110)
    })

    test('does not change the payment request value', () => {
      const paymentRequest = createPaymentRequest(210, [['A', 100], ['G00', 100]])

      ensureValueConsistency(paymentRequest)

      expect(paymentRequest.value).toBe(210)
    })
  })

  describe('invalid input', () => {
    test('throws when there are no invoice lines and the value does not match', () => {
      const paymentRequest = createPaymentRequest(100, [])

      expect(() => ensureValueConsistency(paymentRequest)).toThrow()
    })

    test('does not throw when there are no invoice lines and the value is 0', () => {
      const paymentRequest = createPaymentRequest(0, [])

      expect(() => ensureValueConsistency(paymentRequest)).not.toThrow()
    })

    test('throws when invoiceLines is missing', () => {
      expect(() => ensureValueConsistency({ value: 100 })).toThrow()
    })
  })
})
