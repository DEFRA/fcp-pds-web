jest.mock('../../../../app/database', () => ({
  debtData: jest.fn()
}))
const { debtData } = require('../../../../app/database')

const { deleteDebt } = require('../../../../app/request-editor/debt/delete-debt')

describe('deleteDebt', () => {
  let query

  beforeEach(() => {
    jest.resetAllMocks()

    query = {
      where: jest.fn(),
      whereNull: jest.fn(),
      del: jest.fn()
    }
    query.where.mockReturnValue(query)
    query.whereNull.mockReturnValue(query)
    query.del.mockResolvedValue(1)

    debtData.mockReturnValue(query)
  })

  test('should query the debtData table once', async () => {
    await deleteDebt(1)

    expect(debtData).toHaveBeenCalledTimes(1)
    expect(debtData).toHaveBeenCalledWith()
  })

  test('should filter by debtDataId', async () => {
    await deleteDebt(1)

    expect(query.where).toHaveBeenCalledWith({ debtDataId: 1 })
  })

  test('should only delete debt not attached to a payment request', async () => {
    await deleteDebt(1)

    expect(query.whereNull).toHaveBeenCalledWith('paymentRequestId')
  })

  test('should delete the matching debt', async () => {
    await deleteDebt(1)

    expect(query.del).toHaveBeenCalledTimes(1)
  })

  test('should apply filters before deleting', async () => {
    await deleteDebt(1)

    const whereOrder = query.where.mock.invocationCallOrder[0]
    const whereNullOrder = query.whereNull.mock.invocationCallOrder[0]
    const delOrder = query.del.mock.invocationCallOrder[0]

    expect(whereOrder).toBeLessThan(delOrder)
    expect(whereNullOrder).toBeLessThan(delOrder)
  })

  test('should resolve with undefined', async () => {
    await expect(deleteDebt(1)).resolves.toBeUndefined()
  })

  test('should not throw when no rows are deleted', async () => {
    query.del.mockResolvedValue(0)

    await expect(deleteDebt(1)).resolves.toBeUndefined()
  })

  test('should propagate database errors', async () => {
    query.del.mockRejectedValue(new Error('db failed'))

    await expect(deleteDebt(1)).rejects.toThrow('db failed')
  })
})
