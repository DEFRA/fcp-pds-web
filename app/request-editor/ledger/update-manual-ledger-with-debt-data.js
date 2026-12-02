const { updateQualityCheckStatus } = require('../quality-check')
const { updatePaymentRequestCategory } = require('../payment-request')
const { getManualLedgerRequests } = require('./get-manual-ledger-requests')
const { checkForARLedger } = require('./check-for-ar-ledger')
const { AWAITING_ENRICHMENT } = require('../../constants/request-editor/statuses')
const { LEDGER_ENRICHMENT } = require('../../constants/request-editor/categories')

const updateManualLedgerWithDebtData = async (paymentRequestId, status) => {
  const manualLedgerRequest = await getManualLedgerRequests(paymentRequestId)
  status = await checkForARLedger(manualLedgerRequest, status)

  await updateStatus(paymentRequestId, status)
}

const updateStatus = async (paymentRequestId, status) => {
  if (status === AWAITING_ENRICHMENT) {
    await updatePaymentRequestCategory(paymentRequestId, LEDGER_ENRICHMENT)
  }

  await updateQualityCheckStatus(paymentRequestId, status)
}

module.exports = {
  updateManualLedgerWithDebtData
}
