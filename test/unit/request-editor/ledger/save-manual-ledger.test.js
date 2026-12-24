jest.mock('../../../../app/database', () => ({
  manualLedgerPaymentRequest: jest.fn()
}))

const db = require('../../../../app/database')
const { manualLedgerPaymentRequest } = db
const { saveManualLedger } = require('../../../../app/request-editor/ledger/save-manual-ledger')

describe('saveManualLedger', () => {
  const paymentRequestId = 1
  const ledgerPaymentRequestId = 2
  const now = new Date('2026-12-07T10:00:00.000Z')

  let query
  let transaction

  beforeEach(() => {
    jest.clearAllMocks()
    jest.useFakeTimers().setSystemTime(now)

    query = {
      insert: jest.fn().mockResolvedValue([1])
    }
    manualLedgerPaymentRequest.mockReturnValue(query)

    transaction = {
      commit: jest.fn(),
      rollback: jest.fn()
    }
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  test('uses the provided transaction', async () => {
    await saveManualLedger(paymentRequestId, ledgerPaymentRequestId, false, transaction)

    expect(manualLedgerPaymentRequest).toHaveBeenCalledTimes(1)
    expect(manualLedgerPaymentRequest).toHaveBeenCalledWith(transaction)
  })

  test('uses undefined when transaction is not provided', async () => {
    await saveManualLedger(paymentRequestId, ledgerPaymentRequestId, false)

    expect(manualLedgerPaymentRequest).toHaveBeenCalledWith(undefined)
  })

  test('uses undefined when transaction is null', async () => {
    await saveManualLedger(paymentRequestId, ledgerPaymentRequestId, false, null)

    expect(manualLedgerPaymentRequest).toHaveBeenCalledWith(undefined)
  })

  test('inserts an active record with the expected values', async () => {
    await saveManualLedger(paymentRequestId, ledgerPaymentRequestId, false, transaction)

    expect(query.insert).toHaveBeenCalledTimes(1)
    expect(query.insert).toHaveBeenCalledWith({
      paymentRequestId,
      ledgerPaymentRequestId,
      active: true,
      original: false,
      createdDate: now
    })
  })

  test.each([true, false])('passes original = %s through to the insert', async (original) => {
    await saveManualLedger(paymentRequestId, ledgerPaymentRequestId, original, transaction)

    expect(query.insert).toHaveBeenCalledWith(
      expect.objectContaining({ original })
    )
  })

  test('returns the result of the insert', async () => {
    query.insert.mockResolvedValue([42])

    const result = await saveManualLedger(paymentRequestId, ledgerPaymentRequestId, true, transaction)

    expect(result).toEqual([42])
  })

  test('rethrows when the insert fails', async () => {
    const error = new Error('Insert failed')
    query.insert.mockRejectedValue(error)

    await expect(
      saveManualLedger(paymentRequestId, ledgerPaymentRequestId, true, transaction)
    ).rejects.toThrow(error.message)
  })

  test('does not commit or rollback the transaction itself', async () => {
    await saveManualLedger(paymentRequestId, ledgerPaymentRequestId, true, transaction)

    expect(transaction.commit).not.toHaveBeenCalled()
    expect(transaction.rollback).not.toHaveBeenCalled()
  })
})
