jest.mock('../../../../app/database', () => ({
  debtData: jest.fn()
}))
const { debtData } = require('../../../../app/database')

jest.mock('../../../../app/request-editor/debt/to-debt-row', () => ({
  toDebtRow: jest.fn()
}))
const { toDebtRow } = require('../../../../app/request-editor/debt/to-debt-row')

const { saveDebt } = require('../../../../app/request-editor/debt/save-debt')

describe('saveDebt', () => {
  let query
  let debt
  let row

  beforeEach(() => {
    jest.resetAllMocks()

    query = {
      insert: jest.fn().mockResolvedValue([1])
    }
    debtData.mockReturnValue(query)

    debt = { frn: 1234567890, reference: 'REF1', netValue: 15000 }
    row = { frn: 1234567890, reference: 'REF1', netValue: 15000, mapped: true }
    toDebtRow.mockReturnValue(row)
  })

  test('should convert the debt to a row', async () => {
    await saveDebt(debt)

    expect(toDebtRow).toHaveBeenCalledTimes(1)
    expect(toDebtRow).toHaveBeenCalledWith(debt)
  })

  test('should query debtData without a transaction', async () => {
    await saveDebt(debt)

    expect(debtData).toHaveBeenCalledTimes(1)
    expect(debtData).toHaveBeenCalledWith()
  })

  test('should insert the converted row', async () => {
    await saveDebt(debt)

    expect(query.insert).toHaveBeenCalledTimes(1)
    expect(query.insert).toHaveBeenCalledWith(row)
  })

  test('should convert the debt before inserting', async () => {
    await saveDebt(debt)

    const convertOrder = toDebtRow.mock.invocationCallOrder[0]
    const insertOrder = query.insert.mock.invocationCallOrder[0]
    expect(convertOrder).toBeLessThan(insertOrder)
  })

  test('should resolve with undefined', async () => {
    await expect(saveDebt(debt)).resolves.toBeUndefined()
  })

  test('should propagate errors from toDebtRow and not insert', async () => {
    toDebtRow.mockImplementation(() => { throw new Error('convert failed') })

    await expect(saveDebt(debt)).rejects.toThrow('convert failed')

    expect(query.insert).not.toHaveBeenCalled()
  })

  test('should propagate database errors', async () => {
    query.insert.mockRejectedValue(new Error('db failed'))

    await expect(saveDebt(debt)).rejects.toThrow('db failed')
  })
})
