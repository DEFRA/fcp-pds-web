const createMessage = require('./create-message')
const { updateQualityCheckStatus, getQualityCheckedPaymentRequests } = require('../quality-check')
const { updatePaymentRequestReleased } = require('../payment-request')
const { attachDebtToManualLedger } = require('../ledger')
const { PROCESSED } = require('../../constants/request-editor/statuses')

const publishQualityCheckedPaymentRequests = async (qualityCheckSender) => {
  try {
    const qualityCheckedPaymentRequests = await getQualityCheckedPaymentRequests()
    console.log('Quality checked payment requests:', qualityCheckedPaymentRequests)
    for (const qualityCheckedPaymentRequest of qualityCheckedPaymentRequests) {
      await attachDebtToManualLedger(qualityCheckedPaymentRequest, true)
      const paymentRequestId = qualityCheckedPaymentRequest.paymentRequest.paymentRequestId
      await publishPaymentRequest(qualityCheckedPaymentRequest, qualityCheckSender)
      await updatePaymentRequestReleased(paymentRequestId)
      await updateQualityCheckStatus(paymentRequestId, PROCESSED)
    }
  } catch (err) {
    console.error('Unable to process payment request message:', err)
  }
}

const publishPaymentRequest = async (paymentRequest, qualityCheckSender) => {
  const message = createMessage(paymentRequest, 'uk.gov.defra.ffc.pay.quality.check')
  await qualityCheckSender.sendMessages(message)

  console.log('Completed request sent:', { frn: message.body.paymentRequest.frn, invoiceNumber: message.body.paymentRequest.invoiceNumber })
}

module.exports = {
  publishQualityCheckedPaymentRequests,
  publishPaymentRequest
}
