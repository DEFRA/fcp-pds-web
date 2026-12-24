const { mapDebtDataExtract } = require('../../../app/helpers/map-debt-data-extract')

const createDebtData = (overrides = {}) => ({
  schemes: { name: 'SFI' },
  frn: 1000000001,
  reference: 'AGR-001',
  netValueText: '1,234.56',
  debtTypeText: 'Administrative',
  recoveryDate: '2026-11-07',
  createdBy: 'Test User',
  paymentRequestId: 5,
  ...overrides
})

describe('mapDebtDataExtract', () => {
  test('maps all fields to the extract format', () => {
    const result = mapDebtDataExtract([createDebtData()])

    expect(result).toEqual([{
      scheme: 'SFI',
      frn: 1000000001,
      agreementNumber: 'AGR-001',
      netValue: '1234.56',
      debtType: 'Administrative',
      dateOfDiscovery: '2026-11-07',
      createdBy: 'Test User',
      status: 'Attached'
    }])
  })

  test('returns an empty array for empty input', () => {
    expect(mapDebtDataExtract([])).toEqual([])
  })

  test('maps every record and preserves order', () => {
    const result = mapDebtDataExtract([
      createDebtData({ frn: 1 }),
      createDebtData({ frn: 2 }),
      createDebtData({ frn: 3 })
    ])

    expect(result.map(x => x.frn)).toEqual([1, 2, 3])
  })

  describe('agreementNumber', () => {
    test('uses the reference when present', () => {
      const [result] = mapDebtDataExtract([createDebtData({ reference: 'AGR-999' })])

      expect(result.agreementNumber).toBe('AGR-999')
    })

    test.each([undefined, null])('uses "Manual enrichment" when reference is %s', (reference) => {
      const [result] = mapDebtDataExtract([createDebtData({ reference })])

      expect(result.agreementNumber).toBe('Manual enrichment')
    })

    test('keeps an empty string reference (?? only handles null and undefined)', () => {
      const [result] = mapDebtDataExtract([createDebtData({ reference: '' })])

      expect(result.agreementNumber).toBe('')
    })
  })

  describe('netValue', () => {
    test.each([
      ['1,234.56', '1234.56'],
      ['1,234,567.89', '1234567.89'],
      ['123.45', '123.45'],
      ['0.00', '0.00']
    ])('converts %s to %s', (netValueText, expected) => {
      const [result] = mapDebtDataExtract([createDebtData({ netValueText })])

      expect(result.netValue).toBe(expected)
    })

    test('throws when netValueText is missing', () => {
      expect(() => mapDebtDataExtract([createDebtData({ netValueText: undefined })])).toThrow()
    })
  })

  describe('status', () => {
    test('is "Attached" when a paymentRequestId exists', () => {
      const [result] = mapDebtDataExtract([createDebtData({ paymentRequestId: 10 })])

      expect(result.status).toBe('Attached')
    })

    test.each([undefined, null, 0])('is "Pending" when paymentRequestId is %s', (paymentRequestId) => {
      const [result] = mapDebtDataExtract([createDebtData({ paymentRequestId })])

      expect(result.status).toBe('Pending')
    })
  })

  describe('invalid input', () => {
    test('throws when schemes is missing', () => {
      expect(() => mapDebtDataExtract([createDebtData({ schemes: undefined })])).toThrow()
    })

    test.each([undefined, null])('throws when input is %s', (input) => {
      expect(() => mapDebtDataExtract(input)).toThrow()
    })
  })

  test('does not mutate the input', () => {
    const input = [createDebtData()]
    const copy = JSON.parse(JSON.stringify(input))

    mapDebtDataExtract(input)

    expect(input).toEqual(copy)
  })

  test('only returns the mapped fields', () => {
    const [result] = mapDebtDataExtract([createDebtData({ extra: 'value' })])

    expect(Object.keys(result)).toEqual([
      'scheme',
      'frn',
      'agreementNumber',
      'netValue',
      'debtType',
      'dateOfDiscovery',
      'createdBy',
      'status'
    ])
  })
})
