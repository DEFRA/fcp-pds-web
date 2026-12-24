const { createKnexMock } = require('../../../helpers/mock-knex')

const mockDb = createKnexMock()

jest.mock('../../../../app/database', () => ({
  client: mockDb.knex,
  transaction: mockDb.transaction,
  close: mockDb.close
}))

jest.mock('../../../../app/request-editor/retention/find-payment-requests', () => ({
  findPaymentRequests: jest.fn()
}))
jest.mock('../../../../app/request-editor/retention/remove-debt-data', () => ({
  removeDebtData: jest.fn()
}))
jest.mock('../../../../app/request-editor/retention/remove-quality-checks', () => ({
  removeQualityChecks: jest.fn()
}))
jest.mock('../../../../app/request-editor/retention/remove-manual-ledger-payment-request', () => ({
  removeManualLedgerPaymentRequest: jest.fn()
}))
jest.mock('../../../../app/request-editor/retention/remove-invoice-lines', () => ({
  removeInvoiceLines: jest.fn()
}))
jest.mock('../../../../app/request-editor/retention/remove-payment-requests', () => ({
  removePaymentRequests: jest.fn()
}))

const {
  findPaymentRequests
} = require('../../../../app/request-editor/retention/find-payment-requests')
const {
  removeDebtData
} = require('../../../../app/request-editor/retention/remove-debt-data')
const {
  removeManualLedgerPaymentRequest
} = require('../../../../app/request-editor/retention/remove-manual-ledger-payment-request')
const {
  removeInvoiceLines
} = require('../../../../app/request-editor/retention/remove-invoice-lines')
const {
  removePaymentRequests
} = require('../../../../app/request-editor/retention/remove-payment-requests')
const { removeQualityChecks } = require('../../../../app/request-editor/retention/remove-quality-checks')

const { removeAgreementData } = require('../../../../app/request-editor/retention')

describe('removeAgreementData', () => {
  const retentionData = {
    agreementNumber: 'AGR123',
    frn: 456789,
    schemeId: 10,
    usesContractNumber: false
  }
  const transaction = mockDb.trx

  beforeEach(() => {
    jest.clearAllMocks()
  })

  test('commits transaction and returns early if no payment requests found', async () => {
    findPaymentRequests.mockResolvedValue([])

    await removeAgreementData(retentionData)

    expect(mockDb.transaction).toHaveBeenCalledTimes(1)
    expect(findPaymentRequests).toHaveBeenCalledWith(
      retentionData.agreementNumber,
      retentionData.frn,
      retentionData.schemeId,
      retentionData.usesContractNumber,
      transaction
    )
    expect(transaction.commit).toHaveBeenCalledTimes(1)
    expect(transaction.rollback).not.toHaveBeenCalled()
  })

  test('removes payment requests and related data when paymentRequestIds exist', async () => {
    const paymentRequests = [
      { paymentRequestId: 1 },
      { paymentRequestId: 2 }
    ]

    findPaymentRequests.mockResolvedValue(paymentRequests)
    removeDebtData.mockResolvedValue()
    removeQualityChecks.mockResolvedValue()
    removeManualLedgerPaymentRequest.mockResolvedValue()
    removeInvoiceLines.mockResolvedValue()
    removePaymentRequests.mockResolvedValue()

    await removeAgreementData(retentionData)

    expect(mockDb.transaction).toHaveBeenCalledTimes(1)
    expect(findPaymentRequests).toHaveBeenCalledWith(
      retentionData.agreementNumber,
      retentionData.frn,
      retentionData.schemeId,
      retentionData.usesContractNumber,
      transaction
    )
    expect(removeDebtData).toHaveBeenCalledWith(
      [1, 2],
      transaction
    )
    expect(removeQualityChecks).toHaveBeenCalledWith(
      [1, 2],
      transaction
    )
    expect(removeManualLedgerPaymentRequest).toHaveBeenCalledWith(
      [1, 2],
      transaction
    )
    expect(removeInvoiceLines).toHaveBeenCalledWith(
      [1, 2],
      transaction
    )
    expect(removePaymentRequests).toHaveBeenCalledWith(
      [1, 2],
      transaction
    )
    expect(transaction.commit).toHaveBeenCalledTimes(1)
    expect(transaction.rollback).not.toHaveBeenCalled()
  })

  test('rolls back transaction and throws error if any step fails', async () => {
    const error = new Error('Something went wrong')
    removeDebtData.mockRejectedValue(error)

    await expect(removeAgreementData(retentionData)).rejects.toThrow('Something went wrong')
    expect(transaction.rollback).toHaveBeenCalledTimes(1)
    expect(transaction.commit).not.toHaveBeenCalled()
  })
})
