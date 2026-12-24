jest.mock('../../../../app/database', () => ({
  manualLedgerPaymentRequest: jest.fn()
}))

const db = require('../../../../app/database')
const { manualLedgerPaymentRequest } = db
const { updateManualLedgerUser } = require('../../../../app/request-editor/ledger/update-manual-ledger-user')

describe('updateManualLedgerUser', () => {
  const paymentRequestId = 1
  const user = {
    userId: 123,
    username: 'test.user@example.com'
  }

  let query

  beforeEach(() => {
    jest.clearAllMocks()

    query = {
      where: jest.fn(),
      update: jest.fn().mockResolvedValue(1)
    }
    query.where.mockReturnValue(query)

    manualLedgerPaymentRequest.mockReturnValue(query)
  })

  test('queries the manual ledger table without a transaction', async () => {
    await updateManualLedgerUser(paymentRequestId, user)

    expect(manualLedgerPaymentRequest).toHaveBeenCalledTimes(1)
    expect(manualLedgerPaymentRequest).toHaveBeenCalledWith()
  })

  test('filters by paymentRequestId and active records only', async () => {
    await updateManualLedgerUser(paymentRequestId, user)

    expect(query.where).toHaveBeenCalledTimes(1)
    expect(query.where).toHaveBeenCalledWith({
      paymentRequestId,
      active: true
    })
  })

  test('updates createdBy and createdById from the user', async () => {
    await updateManualLedgerUser(paymentRequestId, user)

    expect(query.update).toHaveBeenCalledTimes(1)
    expect(query.update).toHaveBeenCalledWith({
      createdBy: user.username,
      createdById: user.userId
    })
  })

  test('applies the filter before the update', async () => {
    await updateManualLedgerUser(paymentRequestId, user)

    expect(query.where.mock.invocationCallOrder[0])
      .toBeLessThan(query.update.mock.invocationCallOrder[0])
  })

  test('returns the number of updated rows', async () => {
    query.update.mockResolvedValue(2)

    const result = await updateManualLedgerUser(paymentRequestId, user)

    expect(result).toBe(2)
  })

  test('returns 0 when no active ledger exists', async () => {
    query.update.mockResolvedValue(0)

    const result = await updateManualLedgerUser(paymentRequestId, user)

    expect(result).toBe(0)
  })

  test('rethrows when the update fails', async () => {
    const error = new Error('Update failed')
    query.update.mockRejectedValue(error)

    await expect(
      updateManualLedgerUser(paymentRequestId, user)
    ).rejects.toThrow(error.message)
  })

  test('throws when user is undefined', async () => {
    await expect(
      updateManualLedgerUser(paymentRequestId, undefined)
    ).rejects.toThrow(TypeError)

    expect(query.update).not.toHaveBeenCalled()
  })
})
