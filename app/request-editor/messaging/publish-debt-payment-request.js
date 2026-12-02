const createMessage = require('./create-message')
const { updateQualityCheckStatus } = require('../quality-check')
const { checkAwaitingManualLedgerDebtData } = require('../ledger')
const {
  getDebtPaymentRequests,
  updatePaymentRequestReleased,
  updatePaymentRequestCategory
} = require('../payment-request')
const { PASSED, PROCESSED } = require('../../constants/request-editor/statuses')
const { LEDGER_CHECK } = require('../../constants/request-editor/categories')

const publishDebtPaymentRequests = async (debtSender) => {
  try {
    const debtPaymentRequests = await getDebtPaymentRequests()

    for (const paymentRequest of debtPaymentRequests) {
      const { paymentRequestId } = paymentRequest
      const inManualLedgerAwaitingDebtData = await checkAwaitingManualLedgerDebtData(paymentRequestId)

      if (inManualLedgerAwaitingDebtData) {
        await updatePaymentRequestCategory(paymentRequestId, LEDGER_CHECK)
        await updateQualityCheckStatus(paymentRequestId, PASSED)
      } else {
        delete paymentRequest.paymentRequestId
        await publishPaymentRequest(paymentRequest, debtSender)
        await updatePaymentRequestReleased(paymentRequestId)
        await updateQualityCheckStatus(paymentRequestId, PROCESSED)
      }
    }
  } catch (err) {
    console.error('Unable to process payment request message:', err)
  }
}

const publishPaymentRequest = async (paymentRequest, debtSender) => {
  const message = createMessage(paymentRequest, 'uk.gov.defra.ffc.pay.debt.check')
  await debtSender.sendMessages(message)

  console.log('Completed request sent:', { frn: paymentRequest.frn, invoiceNumber: paymentRequest.invoiceNumber })
}

module.exports = {
  publishDebtPaymentRequests,
  publishPaymentRequest
}
