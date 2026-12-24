jest.mock('../../../../app/database', () => ({
  transaction: jest.fn(),
  manualLedgerPaymentRequest: jest.fn()
}))

jest.mock('../../../../app/request-editor/payment-request', () => ({
  savePaymentAndInvoiceLines: jest.fn()
}))

jest.mock('../../../../app/request-editor/ledger/save-manual-ledger', () => ({
  saveManualLedger: jest.fn()
}))

const db = require('../../../../app/database')
const {
  manualLedgerPaymentRequest
} = db
const {
  savePaymentAndInvoiceLines
} = require('../../../../app/request-editor/payment-request')
const {
  saveManualLedger
} = require('../../../../app/request-editor/ledger/save-manual-ledger')
const {
  PROVISIONAL_LEDGER_CHECK
} = require('../../../../app/constants/request-editor/categories')
const {
  saveCalculatedManualLedger
} = require('../../../../app/request-editor/ledger/save-calculated-manual-ledger')

describe('saveCalculatedManualLedger', () => {
  let transaction
  let query
  let calculatedManualLedgers

  beforeEach(() => {
    jest.clearAllMocks()

    transaction = {
      commit: jest.fn().mockResolvedValue(),
      rollback: jest.fn().mockResolvedValue()
    }
    db.transaction.mockResolvedValue(transaction)

    query = {
      where: jest.fn(),
      update: jest.fn().mockResolvedValue(1),
      select: jest.fn(),
      innerJoin: jest.fn(),
      first: jest.fn().mockResolvedValue(null)
    }

    query.where.mockReturnValue(query)
    query.select.mockReturnValue(query)
    query.innerJoin.mockReturnValue(query)

    manualLedgerPaymentRequest.mockReturnValue(query)

    calculatedManualLedgers = {
      paymentRequestId: 1,
      provisionalLedgerData: [
        {
          ledgerPaymentRequest: {
            paymentRequestId: 2,
            ledger: 'AR',
            value: 800
          }
        }
      ]
    }
  })

  test('deactivates existing manual ledgers and commits', async () => {
    await saveCalculatedManualLedger(calculatedManualLedgers)

    expect(manualLedgerPaymentRequest).toHaveBeenCalledWith(transaction)
    expect(query.where).toHaveBeenCalledWith({
      paymentRequestId: 1
    })
    expect(query.update).toHaveBeenCalledWith({ active: false })
    expect(transaction.commit).toHaveBeenCalledTimes(1)
    expect(transaction.rollback).not.toHaveBeenCalled()
  })

  test('reactivates an existing matching provisional ledger', async () => {
    query.first.mockResolvedValue({
      manualLedgerPaymentRequestId: 20
    })

    await saveCalculatedManualLedger(calculatedManualLedgers)

    expect(query.select).toHaveBeenCalledWith(
      'manualLedgerPaymentRequest.manualLedgerPaymentRequestId'
    )
    expect(query.innerJoin).toHaveBeenCalledWith(
      'paymentRequests',
      'paymentRequests.paymentRequestId',
      'manualLedgerPaymentRequest.ledgerPaymentRequestId'
    )
    expect(query.first).toHaveBeenCalledTimes(1)
    expect(query.where).toHaveBeenCalledWith({
      manualLedgerPaymentRequestId: 20
    })
    expect(query.update).toHaveBeenCalledWith({ active: true })
    expect(savePaymentAndInvoiceLines).not.toHaveBeenCalled()
    expect(saveManualLedger).not.toHaveBeenCalled()
  })

  test('saves a new provisional ledger when no matching ledger exists', async () => {
    query.first.mockResolvedValue(null)
    savePaymentAndInvoiceLines.mockResolvedValue(30)

    await saveCalculatedManualLedger(calculatedManualLedgers)

    expect(savePaymentAndInvoiceLines).toHaveBeenCalledWith(
      calculatedManualLedgers.provisionalLedgerData[0].ledgerPaymentRequest,
      PROVISIONAL_LEDGER_CHECK,
      transaction
    )
    expect(saveManualLedger).toHaveBeenCalledWith(
      1,
      30,
      false,
      transaction
    )
  })

  test('processes each provisional ledger entry', async () => {
    calculatedManualLedgers.provisionalLedgerData = [
      {
        ledgerPaymentRequest: { ledger: 'AR', value: 800 }
      },
      {
        ledgerPaymentRequest: { ledger: 'AP', value: 200 }
      }
    ]
    query.first.mockResolvedValue(null)
    savePaymentAndInvoiceLines
      .mockResolvedValueOnce(20)
      .mockResolvedValueOnce(21)

    await saveCalculatedManualLedger(calculatedManualLedgers)

    expect(savePaymentAndInvoiceLines).toHaveBeenCalledTimes(2)
    expect(saveManualLedger).toHaveBeenNthCalledWith(
      1,
      1,
      20,
      false,
      transaction
    )
    expect(saveManualLedger).toHaveBeenNthCalledWith(
      2,
      1,
      21,
      false,
      transaction
    )
  })

  test('rolls back and rethrows when saving fails', async () => {
    const error = new Error('Unable to save calculated ledger')
    savePaymentAndInvoiceLines.mockRejectedValue(error)

    await expect(
      saveCalculatedManualLedger(calculatedManualLedgers)
    ).rejects.toThrow(error.message)

    expect(transaction.rollback).toHaveBeenCalledTimes(1)
    expect(transaction.commit).not.toHaveBeenCalled()
  })
})
