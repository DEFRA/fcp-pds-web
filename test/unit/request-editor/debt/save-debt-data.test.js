jest.mock('../../../../app/database', () => ({
  debtData: jest.fn()
}))
const { debtData } = require('../../../../app/database')

jest.mock('../../../../app/request-editor/debt/to-debt-row', () => ({
  toDebtRow: jest.fn()
}))
const { toDebtRow } = require('../../../../app/request-editor/debt/to-debt-row')

const { saveDebtData } = require('../../../../app/request-editor/debt/save-debt-data')

describe('saveDebtData', () => {
  let query
  let debt
  let row
  let transaction

  beforeEach(() => {
    jest.resetAllMocks()

    query = {
      insert: jest.fn().mockResolvedValue([1])
    }
    debtData.mockReturnValue(query)

    debt = { frn: 1234567890, reference: 'REF1', netValue: 15000 }
    row = { frn: 1234567890, reference: 'REF1', netValue: 15000, mapped: true }
    toDebtRow.mockReturnValue(row)

    transaction = { id: 'transaction' }
  })

  test('should convert the debt to a row', async () => {
    await saveDebtData(debt, transaction)

    expect(toDebtRow).toHaveBeenCalledTimes(1)
    expect(toDebtRow).toHaveBeenCalledWith(debt)
  })

  test('should query debtData with the transaction', async () => {
    await saveDebtData(debt, transaction)

    expect(debtData).toHaveBeenCalledTimes(1)
    expect(debtData).toHaveBeenCalledWith(transaction)
  })

  test.each([undefined, null])('should pass undefined when transaction is %p', async (txn) => {
    await saveDebtData(debt, txn)

    expect(debtData).toHaveBeenCalledWith(undefined)
  })

  test('should insert the converted row', async () => {
    await saveDebtData(debt, transaction)

    expect(query.insert).toHaveBeenCalledTimes(1)
    expect(query.insert).toHaveBeenCalledWith(row)
  })

  test('should convert the debt before inserting', async () => {
    await saveDebtData(debt, transaction)

    const convertOrder = toDebtRow.mock.invocationCallOrder[0]
    const insertOrder = query.insert.mock.invocationCallOrder[0]
    expect(convertOrder).toBeLessThan(insertOrder)
  })

  test('should resolve with undefined', async () => {
    await expect(saveDebtData(debt, transaction)).resolves.toBeUndefined()
  })

  test('should propagate errors from toDebtRow and not insert', async () => {
    toDebtRow.mockImplementation(() => { throw new Error('convert failed') })

    await expect(saveDebtData(debt, transaction)).rejects.toThrow('convert failed')

    expect(query.insert).not.toHaveBeenCalled()
  })

  test('should propagate database errors', async () => {
    query.insert.mockRejectedValue(new Error('db failed'))

    await expect(saveDebtData(debt, transaction)).rejects.toThrow('db failed')
  })
})
