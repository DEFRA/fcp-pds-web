const { getManualLedger } = require('./get-manual-ledger')
const { resetManualLedger } = require('./reset-manual-ledger')
const { updateManualLedgerWithDebtData } = require('./update-manual-ledger-with-debt-data')
const { updateQualityCheckStatus } = require('../quality-check/update-quality-check-status')
const { sendManualLedgerReviewEvent } = require('../../event/send-manual-ledger-review-event')
const { getUser } = require('../../auth')
const { PASSED, FAILED, PENDING } = require('../../constants/request-editor/statuses')

const ledgerReview = async (request) => {
  const status = request.payload.status ? request.payload.status : PENDING
  const paymentRequestId = request.payload.paymentRequestId

  if (paymentRequestId) {
    const manualLedgerData = await getManualLedger(paymentRequestId)
    const user = getUser(request)

    if (manualLedgerData && manualLedgerData.manualLedgerChecks[0].createdById !== user.userId) {
      switch (status) {
        case PASSED:
          await updateManualLedgerWithDebtData(paymentRequestId, status)
          break
        case FAILED:
          await updateQualityCheckStatus(paymentRequestId, status)
          await resetManualLedger(paymentRequestId)
          break
        default:
          await updateQualityCheckStatus(paymentRequestId, status)
          break
      }
    }
    await sendManualLedgerReviewEvent(paymentRequestId, user, status)
  }
}

module.exports = {
  ledgerReview
}
