jest.mock('../../../../app/request-editor/ledger/get-manual-ledger')
jest.mock('../../../../app/request-editor/ledger/reset-manual-ledger')
jest.mock('../../../../app/request-editor/ledger/update-manual-ledger-with-debt-data')
jest.mock('../../../../app/request-editor/quality-check/update-quality-check-status')
jest.mock('../../../../app/event/send-manual-ledger-review-event')
jest.mock('../../../../app/auth')

const { getManualLedger } = require('../../../../app/request-editor/ledger/get-manual-ledger')
const { resetManualLedger } = require('../../../../app/request-editor/ledger/reset-manual-ledger')
const { updateManualLedgerWithDebtData } = require('../../../../app/request-editor/ledger/update-manual-ledger-with-debt-data')
const { updateQualityCheckStatus } = require('../../../../app/request-editor/quality-check/update-quality-check-status')
const { sendManualLedgerReviewEvent } = require('../../../../app/event/send-manual-ledger-review-event')
const { getUser } = require('../../../../app/auth')
const { ledgerReview } = require('../../../../app/request-editor/ledger/ledger-review')
const {
  PASSED,
  FAILED,
  PENDING,
  AWAITING_ENRICHMENT
} = require('../../../../app/constants/request-editor/statuses')

describe('ledgerReview', () => {
  let request
  const userId = 'df18f8eb-ebd5-483b-9918-6e76fb93ac16'

  beforeEach(() => {
    jest.clearAllMocks()

    request = {
      payload: {
        status: PASSED,
        paymentRequestId: 1
      },
      auth: {
        credentials: {
          account: {
            homeAccountId: userId
          }
        }
      }
    }

    getUser.mockReturnValue({ userId })
  })

  describe('when paymentRequestId is missing', () => {
    beforeEach(() => {
      delete request.payload.paymentRequestId
    })

    test('does not call getManualLedger', async () => {
      await ledgerReview(request)

      expect(getManualLedger).not.toHaveBeenCalled()
    })

    test('does not call getUser', async () => {
      await ledgerReview(request)

      expect(getUser).not.toHaveBeenCalled()
    })

    test('does not send a review event', async () => {
      await ledgerReview(request)

      expect(sendManualLedgerReviewEvent).not.toHaveBeenCalled()
    })
  })

  describe('getManualLedger and getUser calls', () => {
    test('calls getManualLedger and getUser', async () => {
      getManualLedger.mockResolvedValue({
        manualLedgerChecks: [{ createdById: 'other-id' }]
      })

      await ledgerReview(request)

      expect(getManualLedger).toHaveBeenCalledWith(1)
      expect(getUser).toHaveBeenCalledWith(request)
    })

    test('sends the review event', async () => {
      getManualLedger.mockResolvedValue({
        manualLedgerChecks: [{ createdById: 'other-id' }]
      })

      await ledgerReview(request)

      expect(sendManualLedgerReviewEvent).toHaveBeenCalledWith(
        1,
        { userId },
        PASSED
      )
    })
  })

  describe('manual ledger update behavior', () => {
    test('does not update if no manual ledger is returned', async () => {
      getManualLedger.mockResolvedValue(null)

      await ledgerReview(request)

      expect(updateManualLedgerWithDebtData).not.toHaveBeenCalled()
      expect(updateQualityCheckStatus).not.toHaveBeenCalled()
      expect(resetManualLedger).not.toHaveBeenCalled()
    })

    test('does not update when the creator matches the reviewing user', async () => {
      getManualLedger.mockResolvedValue({
        manualLedgerChecks: [{ createdById: userId }]
      })

      await ledgerReview(request)

      expect(updateManualLedgerWithDebtData).not.toHaveBeenCalled()
      expect(updateQualityCheckStatus).not.toHaveBeenCalled()
      expect(resetManualLedger).not.toHaveBeenCalled()
    })

    test('updates debt data when the creator differs and status is PASSED', async () => {
      getManualLedger.mockResolvedValue({
        manualLedgerChecks: [{ createdById: 'other-id' }]
      })

      await ledgerReview(request)

      expect(updateManualLedgerWithDebtData).toHaveBeenCalledWith(1, PASSED)
    })
  })

  describe('status-based actions', () => {
    beforeEach(() => {
      getManualLedger.mockResolvedValue({
        manualLedgerChecks: [{ createdById: 'other-id' }]
      })
    })

    test('PASSED updates manual ledger debt data', async () => {
      request.payload.status = PASSED

      await ledgerReview(request)

      expect(updateManualLedgerWithDebtData).toHaveBeenCalledWith(1, PASSED)
      expect(updateQualityCheckStatus).not.toHaveBeenCalled()
      expect(resetManualLedger).not.toHaveBeenCalled()
    })

    test('FAILED updates quality-check status and resets the manual ledger', async () => {
      request.payload.status = FAILED

      await ledgerReview(request)

      expect(updateQualityCheckStatus).toHaveBeenCalledWith(1, FAILED)
      expect(resetManualLedger).toHaveBeenCalledWith(1)
      expect(updateManualLedgerWithDebtData).not.toHaveBeenCalled()
    })

    test('AWAITING_ENRICHMENT updates quality-check status', async () => {
      request.payload.status = AWAITING_ENRICHMENT

      await ledgerReview(request)

      expect(updateQualityCheckStatus).toHaveBeenCalledWith(
        1,
        AWAITING_ENRICHMENT
      )
      expect(resetManualLedger).not.toHaveBeenCalled()
      expect(updateManualLedgerWithDebtData).not.toHaveBeenCalled()
    })

    test('PENDING is used when status is missing', async () => {
      delete request.payload.status
      getManualLedger.mockResolvedValue({
        manualLedgerChecks: [{ createdById: 'other-id' }]
      })

      await ledgerReview(request)

      expect(updateQualityCheckStatus).toHaveBeenCalledWith(1, PENDING)
      expect(sendManualLedgerReviewEvent).toHaveBeenCalledWith(
        1,
        { userId },
        PENDING
      )
    })
  })
})
