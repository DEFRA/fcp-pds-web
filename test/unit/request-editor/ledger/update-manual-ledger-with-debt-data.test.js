jest.mock('../../../../app/request-editor/quality-check', () => ({
  updateQualityCheckStatus: jest.fn()
}))

jest.mock('../../../../app/request-editor/payment-request', () => ({
  updatePaymentRequestCategory: jest.fn()
}))

jest.mock('../../../../app/request-editor/ledger/get-manual-ledger-requests', () => ({
  getManualLedgerRequests: jest.fn()
}))

jest.mock('../../../../app/request-editor/ledger/check-for-ar-ledger', () => ({
  checkForARLedger: jest.fn()
}))

const { updateQualityCheckStatus } = require('../../../../app/request-editor/quality-check')
const { updatePaymentRequestCategory } = require('../../../../app/request-editor/payment-request')
const { getManualLedgerRequests } = require('../../../../app/request-editor/ledger/get-manual-ledger-requests')
const { checkForARLedger } = require('../../../../app/request-editor/ledger/check-for-ar-ledger')
const { AWAITING_ENRICHMENT } = require('../../../../app/constants/request-editor/statuses')
const { LEDGER_ENRICHMENT } = require('../../../../app/constants/request-editor/categories')
const { updateManualLedgerWithDebtData } = require('../../../../app/request-editor/ledger/update-manual-ledger-with-debt-data')

describe('updateManualLedgerWithDebtData', () => {
  const paymentRequestId = 1
  const manualLedgerRequest = [{ paymentRequestId: 2, ledger: 'AR', value: 800 }]
  const initialStatus = 'Pending'
  const otherStatus = 'Complete'

  beforeEach(() => {
    jest.clearAllMocks()

    getManualLedgerRequests.mockResolvedValue(manualLedgerRequest)
    checkForARLedger.mockResolvedValue(otherStatus)
    updatePaymentRequestCategory.mockResolvedValue()
    updateQualityCheckStatus.mockResolvedValue()
  })

  test('gets manual ledger requests for the payment request', async () => {
    await updateManualLedgerWithDebtData(paymentRequestId, initialStatus)

    expect(getManualLedgerRequests).toHaveBeenCalledTimes(1)
    expect(getManualLedgerRequests).toHaveBeenCalledWith(paymentRequestId)
  })

  test('checks for an AR ledger using the manual ledger requests and initial status', async () => {
    await updateManualLedgerWithDebtData(paymentRequestId, initialStatus)

    expect(checkForARLedger).toHaveBeenCalledTimes(1)
    expect(checkForARLedger).toHaveBeenCalledWith(manualLedgerRequest, initialStatus)
  })

  test('updates the quality check status with the status returned from checkForARLedger', async () => {
    await updateManualLedgerWithDebtData(paymentRequestId, initialStatus)

    expect(updateQualityCheckStatus).toHaveBeenCalledTimes(1)
    expect(updateQualityCheckStatus).toHaveBeenCalledWith(paymentRequestId, otherStatus)
  })

  test('does not update the category when status is not awaiting enrichment', async () => {
    checkForARLedger.mockResolvedValue(otherStatus)

    await updateManualLedgerWithDebtData(paymentRequestId, initialStatus)

    expect(updatePaymentRequestCategory).not.toHaveBeenCalled()
  })

  test('updates the category to ledger enrichment when status is awaiting enrichment', async () => {
    checkForARLedger.mockResolvedValue(AWAITING_ENRICHMENT)

    await updateManualLedgerWithDebtData(paymentRequestId, initialStatus)

    expect(updatePaymentRequestCategory).toHaveBeenCalledTimes(1)
    expect(updatePaymentRequestCategory).toHaveBeenCalledWith(paymentRequestId, LEDGER_ENRICHMENT)
  })

  test('updates the quality check status with awaiting enrichment when returned', async () => {
    checkForARLedger.mockResolvedValue(AWAITING_ENRICHMENT)

    await updateManualLedgerWithDebtData(paymentRequestId, initialStatus)

    expect(updateQualityCheckStatus).toHaveBeenCalledWith(paymentRequestId, AWAITING_ENRICHMENT)
  })

  test('updates the category before the quality check status', async () => {
    checkForARLedger.mockResolvedValue(AWAITING_ENRICHMENT)

    await updateManualLedgerWithDebtData(paymentRequestId, initialStatus)

    expect(updatePaymentRequestCategory.mock.invocationCallOrder[0])
      .toBeLessThan(updateQualityCheckStatus.mock.invocationCallOrder[0])
  })

  test('uses the status from checkForARLedger rather than the initial status', async () => {
    checkForARLedger.mockResolvedValue(otherStatus)

    await updateManualLedgerWithDebtData(paymentRequestId, AWAITING_ENRICHMENT)

    expect(updatePaymentRequestCategory).not.toHaveBeenCalled()
    expect(updateQualityCheckStatus).toHaveBeenCalledWith(paymentRequestId, otherStatus)
  })

  test('rethrows when getting manual ledger requests fails', async () => {
    const error = new Error('Unable to get manual ledger requests')
    getManualLedgerRequests.mockRejectedValue(error)

    await expect(
      updateManualLedgerWithDebtData(paymentRequestId, initialStatus)
    ).rejects.toThrow(error.message)

    expect(checkForARLedger).not.toHaveBeenCalled()
    expect(updateQualityCheckStatus).not.toHaveBeenCalled()
  })

  test('rethrows when checking for an AR ledger fails', async () => {
    const error = new Error('Unable to check for AR ledger')
    checkForARLedger.mockRejectedValue(error)

    await expect(
      updateManualLedgerWithDebtData(paymentRequestId, initialStatus)
    ).rejects.toThrow(error.message)

    expect(updatePaymentRequestCategory).not.toHaveBeenCalled()
    expect(updateQualityCheckStatus).not.toHaveBeenCalled()
  })

  test('rethrows when updating the category fails and does not update the status', async () => {
    const error = new Error('Unable to update category')
    checkForARLedger.mockResolvedValue(AWAITING_ENRICHMENT)
    updatePaymentRequestCategory.mockRejectedValue(error)

    await expect(
      updateManualLedgerWithDebtData(paymentRequestId, initialStatus)
    ).rejects.toThrow(error.message)

    expect(updateQualityCheckStatus).not.toHaveBeenCalled()
  })

  test('rethrows when updating the quality check status fails', async () => {
    const error = new Error('Unable to update quality check status')
    updateQualityCheckStatus.mockRejectedValue(error)

    await expect(
      updateManualLedgerWithDebtData(paymentRequestId, initialStatus)
    ).rejects.toThrow(error.message)
  })
})
