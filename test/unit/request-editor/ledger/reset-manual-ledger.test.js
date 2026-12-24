jest.mock('../../../../app/database', () => ({
  transaction: jest.fn(),
  manualLedgerPaymentRequest: jest.fn(),
  invoiceLine: jest.fn(),
  paymentRequest: jest.fn()
}))

const db = require('../../../../app/database')
const {
  resetManualLedger
} = require('../../../../app/request-editor/ledger/reset-manual-ledger')

describe('resetManualLedger', () => {
  let transaction
  let manualLedgerQuery
  let invoiceLineQuery
  let paymentRequestQuery
  let consoleErrorSpy

  beforeEach(() => {
    jest.clearAllMocks()

    transaction = {
      commit: jest.fn().mockResolvedValue(),
      rollback: jest.fn().mockResolvedValue()
    }
    db.transaction.mockResolvedValue(transaction)

    manualLedgerQuery = {
      where: jest.fn(),
      del: jest.fn().mockResolvedValue(1),
      update: jest.fn().mockResolvedValue(1)
    }

    invoiceLineQuery = {
      whereIn: jest.fn().mockReturnValue({
        del: jest.fn().mockResolvedValue(1)
      })
    }

    paymentRequestQuery = {
      whereIn: jest.fn().mockReturnValue({
        del: jest.fn().mockResolvedValue(1)
      })
    }

    db.manualLedgerPaymentRequest.mockReturnValue(manualLedgerQuery)
    db.invoiceLine.mockReturnValue(invoiceLineQuery)
    db.paymentRequest.mockReturnValue(paymentRequestQuery)
  })

  afterEach(() => {
    consoleErrorSpy?.mockRestore()
  })

  test('cleans up provisional ledgers and activates the original ledger', async () => {
    manualLedgerQuery.where
      .mockResolvedValueOnce([
        { ledgerPaymentRequestId: 3 },
        { ledgerPaymentRequestId: 4 }
      ])
      .mockReturnValueOnce(manualLedgerQuery)

    manualLedgerQuery.where
      .mockReturnValueOnce(manualLedgerQuery)
      .mockReturnValueOnce(manualLedgerQuery)

    await resetManualLedger(1)

    expect(db.manualLedgerPaymentRequest)
      .toHaveBeenCalledWith(transaction)
    expect(manualLedgerQuery.where).toHaveBeenCalledWith({
      active: true,
      original: false,
      paymentRequestId: 1
    })
    expect(manualLedgerQuery.where).toHaveBeenCalledWith({
      paymentRequestId: 1,
      active: true,
      original: false
    })
    expect(manualLedgerQuery.where).toHaveBeenCalledWith({
      paymentRequestId: 1,
      original: true
    })

    expect(manualLedgerQuery.del).toHaveBeenCalledTimes(1)
    expect(invoiceLineQuery.whereIn).toHaveBeenCalledWith(
      'paymentRequestId',
      [3, 4]
    )
    expect(paymentRequestQuery.whereIn).toHaveBeenCalledWith(
      'paymentRequestId',
      [3, 4]
    )
    expect(manualLedgerQuery.update).toHaveBeenCalledWith({
      active: true,
      createdById: null,
      createdBy: null
    })
    expect(transaction.commit).toHaveBeenCalledTimes(1)
  })

  test('commits the transaction after a successful reset', async () => {
    manualLedgerQuery.where
      .mockResolvedValueOnce([])
      .mockReturnValueOnce(manualLedgerQuery)
      .mockReturnValueOnce(manualLedgerQuery)

    await resetManualLedger(1)

    expect(invoiceLineQuery.whereIn).toHaveBeenCalledWith(
      'paymentRequestId',
      []
    )
    expect(paymentRequestQuery.whereIn).toHaveBeenCalledWith(
      'paymentRequestId',
      []
    )
    expect(manualLedgerQuery.update).toHaveBeenCalledWith({
      active: true,
      createdById: null,
      createdBy: null
    })
    expect(transaction.commit).toHaveBeenCalledTimes(1)
    expect(transaction.rollback).not.toHaveBeenCalled()
  })

  test('rolls back and rethrows an error', async () => {
    const error = new Error('Database reset failed')

    manualLedgerQuery.where
      .mockRejectedValueOnce(error)

    await expect(resetManualLedger(1)).rejects.toThrow(error.message)

    expect(transaction.rollback).toHaveBeenCalledTimes(1)
    expect(transaction.commit).not.toHaveBeenCalled()
  })
})
