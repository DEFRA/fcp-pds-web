const db = require('../../database')
const { getExistingPaymentRequest } = require('./get-existing-payment-request')
const { savePaymentRequest } = require('./save-payment-request')
const { saveInvoiceLines } = require('./save-invoice-lines')
const { updateQualityCheck } = require('../quality-check')
const { attachDebtInformationIfExists } = require('../debt/attach-debt-information-if-exists')

const processPaymentRequest = async (paymentRequest) => {
  const transaction = await db.transaction()
  try {
    const existingPaymentRequest = await getExistingPaymentRequest(paymentRequest.invoiceNumber, paymentRequest.referenceId, 1, transaction)
    if (existingPaymentRequest) {
      console.info(`Duplicate payment request received, skipping ${paymentRequest.invoiceNumber}`)
      await transaction.rollback()
    } else {
      delete paymentRequest.paymentRequestId
      paymentRequest.categoryId = 1
      const { paymentRequestId } = await savePaymentRequest(paymentRequest)
      paymentRequest.paymentRequestId = paymentRequestId
      await saveInvoiceLines(paymentRequest.invoiceLines, paymentRequest.paymentRequestId)
      await updateQualityCheck(paymentRequest.paymentRequestId)
      await attachDebtInformationIfExists(paymentRequest, transaction)
      await transaction.commit()
    }
  } catch (error) {
    await transaction.rollback()
    throw (error)
  }
}

module.exports = {
  processPaymentRequest
}
