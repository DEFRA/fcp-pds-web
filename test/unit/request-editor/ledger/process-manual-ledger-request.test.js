jest.mock('../../../../app/database', () => ({
  transaction: jest.fn()
}))

jest.mock('../../../../app/request-editor/ledger/save-manual-ledger', () => ({
  saveManualLedger: jest.fn()
}))

jest.mock('../../../../app/request-editor/quality-check', () => ({
  updateQualityCheck: jest.fn()
}))

jest.mock('../../../../app/request-editor/payment-request', () => ({
  getExistingPaymentRequest: jest.fn(),
  savePaymentAndInvoiceLines: jest.fn()
}))

const db = require('../../../../app/database')
const {
  saveManualLedger
} = require('../../../../app/request-editor/ledger/save-manual-ledger')
const {
  updateQualityCheck
} = require('../../../../app/request-editor/quality-check')
const {
  getExistingPaymentRequest,
  savePaymentAndInvoiceLines
} = require('../../../../app/request-editor/payment-request')
const {
  LEDGER_CHECK,
  PROVISIONAL_LEDGER_CHECK
} = require('../../../../app/constants/request-editor/categories')
const {
  processManualLedgerRequest
} = require('../../../../app/request-editor/ledger/process-manual-ledger-request')

describe('processManualLedgerRequest', () => {
  let transaction
  let manualLedgerRequest
  let consoleSpy

  beforeEach(() => {
    jest.clearAllMocks()

    transaction = {
      commit: jest.fn().mockResolvedValue(),
      rollback: jest.fn().mockResolvedValue()
    }
    db.transaction.mockResolvedValue(transaction)

    manualLedgerRequest = {
      paymentRequest: {
        invoiceNumber: 'S123456789A123456V001',
        referenceId: 'reference-1',
        netValue: 4000,
        invoiceLines: [
          { description: 'G00', value: 90000 }
        ]
      },
      paymentRequests: [
        {
          invoiceNumber: 'S123456789A123456V001',
          invoiceLines: [
            { description: 'G00', value: -10000 }
          ]
        }
      ]
    }

    getExistingPaymentRequest.mockResolvedValue(null)
    savePaymentAndInvoiceLines
      .mockResolvedValueOnce(10)
      .mockResolvedValueOnce(20)
  })

  afterEach(() => {
    consoleSpy?.mockRestore()
  })

  test('saves a new manual ledger and commits the transaction', async () => {
    await processManualLedgerRequest(manualLedgerRequest)

    expect(db.transaction).toHaveBeenCalledTimes(1)
    expect(getExistingPaymentRequest).toHaveBeenCalledWith(
      'S123456789A123456V001',
      'reference-1',
      LEDGER_CHECK,
      transaction
    )
    expect(savePaymentAndInvoiceLines).toHaveBeenNthCalledWith(
      1,
      manualLedgerRequest.paymentRequest,
      LEDGER_CHECK,
      transaction
    )
    expect(savePaymentAndInvoiceLines).toHaveBeenNthCalledWith(
      2,
      manualLedgerRequest.paymentRequests[0],
      PROVISIONAL_LEDGER_CHECK,
      transaction
    )
    expect(saveManualLedger).toHaveBeenCalledWith(
      10,
      20,
      true,
      transaction
    )
    expect(updateQualityCheck).toHaveBeenCalledWith(10, transaction)
    expect(transaction.commit).toHaveBeenCalledTimes(1)
    expect(transaction.rollback).not.toHaveBeenCalled()
  })

  test('saves and links each provisional payment request', async () => {
    manualLedgerRequest.paymentRequests = [
      { invoiceNumber: 'PROVISIONAL-1' },
      { invoiceNumber: 'PROVISIONAL-2' }
    ]
    savePaymentAndInvoiceLines
      .mockReset()
      .mockResolvedValueOnce(10)
      .mockResolvedValueOnce(20)
      .mockResolvedValueOnce(30)

    await processManualLedgerRequest(manualLedgerRequest)

    expect(saveManualLedger).toHaveBeenNthCalledWith(
      1,
      10,
      20,
      true,
      transaction
    )
    expect(saveManualLedger).toHaveBeenNthCalledWith(
      2,
      10,
      30,
      true,
      transaction
    )
  })

  test('rolls back and skips saving for a duplicate payment request', async () => {
    consoleSpy = jest.spyOn(console, 'info').mockImplementation()
    getExistingPaymentRequest.mockResolvedValue({
      invoiceNumber: manualLedgerRequest.paymentRequest.invoiceNumber
    })

    await processManualLedgerRequest(manualLedgerRequest)

    expect(consoleSpy).toHaveBeenCalledWith(
      `Duplicate payment request received, skipping ${manualLedgerRequest.paymentRequest.invoiceNumber}`
    )
    expect(savePaymentAndInvoiceLines).not.toHaveBeenCalled()
    expect(saveManualLedger).not.toHaveBeenCalled()
    expect(updateQualityCheck).not.toHaveBeenCalled()
    expect(transaction.rollback).toHaveBeenCalledTimes(1)
    expect(transaction.commit).not.toHaveBeenCalled()
  })

  test('rolls back and rethrows errors', async () => {
    const error = new Error('Unable to save payment request')
    savePaymentAndInvoiceLines.mockReset()
    savePaymentAndInvoiceLines.mockRejectedValue(error)

    await expect(
      processManualLedgerRequest(manualLedgerRequest)
    ).rejects.toThrow(error.message)

    expect(transaction.rollback).toHaveBeenCalledTimes(1)
    expect(transaction.commit).not.toHaveBeenCalled()
  })
})
