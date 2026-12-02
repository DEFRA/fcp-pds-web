const { formatDate } = require('../../helpers')
const { updatePaymentRequestCategory } = require('../payment-request')
const { saveDebt } = require('./save-debt')
const { updateQualityCheckStatus } = require('../quality-check/update-quality-check-status')
const { sendEnrichRequestEvent } = require('../../event/send-enrich-request-event')
const { checkAwaitingManualLedgerDebtData } = require('../ledger/check-awaiting-manual-ledger-debt-data')
const { LEDGER_CHECK, LEDGER_ENRICHMENT } = require('../../constants/request-editor/categories')
const { PENDING, PASSED } = require('../../constants/request-editor/statuses')

const enrichRequest = async (user, payload, paymentRequest) => {
  const paymentRequestId = Number.parseInt(payload['payment-request-id'])

  if (paymentRequest.categoryId === LEDGER_ENRICHMENT) {
    await updatePaymentRequestCategory(paymentRequestId, LEDGER_CHECK)
    await updateQualityCheckStatus(paymentRequestId, PENDING)
  }

  const { schemeId, frn } = paymentRequest
  await saveDebt({
    paymentRequestId,
    schemeId,
    frn,
    reference: paymentRequest.agreementNumber,
    netValue: paymentRequest.netValue ?? paymentRequest.value,
    debtType: payload['debt-type'],
    recoveryDate: `${formatDate(payload.day)}/${formatDate(payload.month)}/${payload.year}`,
    createdDate: new Date(),
    createdBy: user.username,
    createdById: user.userId
  })

  const isAwaitingManualLedgerDebtData = await checkAwaitingManualLedgerDebtData(paymentRequestId)
  if (isAwaitingManualLedgerDebtData) {
    await updatePaymentRequestCategory(paymentRequestId, LEDGER_CHECK)
    await updateQualityCheckStatus(paymentRequestId, PASSED)
  } else {
    await updateQualityCheckStatus(paymentRequestId, PENDING)
    await sendEnrichRequestEvent(paymentRequest, user)
  }
}

module.exports = { enrichRequest }
