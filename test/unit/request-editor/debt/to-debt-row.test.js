const { toDebtRow } = require('../../../../app/request-editor/debt/to-debt-row')

const EXPECTED_KEYS = [
  'paymentRequestId',
  'schemeId',
  'frn',
  'reference',
  'netValue',
  'debtType',
  'recoveryDate',
  'attachedDate',
  'createdDate',
  'createdBy',
  'createdById'
]

describe('toDebtRow', () => {
  let debt

  beforeEach(() => {
    debt = {
      paymentRequestId: 10,
      schemeId: 1,
      frn: 1234567890,
      reference: 'REF1',
      netValue: 15000,
      debtType: 'irregular',
      recoveryDate: '20/01/2023',
      attachedDate: new Date('2023-02-01T00:00:00.000Z'),
      createdDate: new Date('2023-01-01T00:00:00.000Z'),
      createdBy: 'test.user',
      createdById: 99
    }
  })

  test('should map all debt fields to the row', () => {
    expect(toDebtRow(debt)).toEqual(debt)
  })

  test.each(EXPECTED_KEYS)('should map %s', (key) => {
    expect(toDebtRow(debt)[key]).toBe(debt[key])
  })

  test('should return only the expected keys', () => {
    expect(Object.keys(toDebtRow(debt)).sort()).toEqual([...EXPECTED_KEYS].sort())
  })

  test('should strip unknown properties', () => {
    const result = toDebtRow({ ...debt, debtDataId: 5, schemes: { name: 'SFI' }, netValueText: '£150.00' })

    expect(result).not.toHaveProperty('debtDataId')
    expect(result).not.toHaveProperty('schemes')
    expect(result).not.toHaveProperty('netValueText')
  })

  test('should return a new object and not mutate the input', () => {
    const original = { ...debt }

    const result = toDebtRow(debt)

    expect(result).not.toBe(debt)
    expect(debt).toEqual(original)
  })

  test('should set missing fields to undefined while keeping the keys', () => {
    const result = toDebtRow({ frn: 1234567890 })

    expect(result.frn).toBe(1234567890)
    expect(Object.keys(result).sort()).toEqual([...EXPECTED_KEYS].sort())
    expect(result.paymentRequestId).toBeUndefined()
    expect(result.attachedDate).toBeUndefined()
  })

  test('should preserve null values', () => {
    const result = toDebtRow({ ...debt, paymentRequestId: null, debtType: null })

    expect(result.paymentRequestId).toBeNull()
    expect(result.debtType).toBeNull()
  })

  test('should preserve falsy values such as 0', () => {
    expect(toDebtRow({ ...debt, netValue: 0 }).netValue).toBe(0)
  })

  test('should keep Date instances by reference', () => {
    const result = toDebtRow(debt)

    expect(result.createdDate).toBe(debt.createdDate)
    expect(result.attachedDate).toBe(debt.attachedDate)
  })

  test('should throw when debt is undefined or null', () => {
    expect(() => toDebtRow(undefined)).toThrow(TypeError)
    expect(() => toDebtRow(null)).toThrow(TypeError)
  })
})
