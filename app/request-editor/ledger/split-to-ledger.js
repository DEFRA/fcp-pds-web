const { createSplitInvoiceNumber } = require('ffc-pay-schemes')
const { randomUUID } = require('node:crypto')
const { ensureValueConsistency } = require('../../helpers')

const splitToLedger = (paymentRequest, targetValue, targetLedger) => {
  const originalValue = paymentRequest.value

  paymentRequest.originalInvoiceNumber = paymentRequest.invoiceNumber
  paymentRequest.invoiceNumber = createSplitInvoiceNumber(paymentRequest.invoiceNumber, 'A', paymentRequest.schemeId)

  const splitPaymentRequest = copyPaymentRequest(paymentRequest, targetLedger)

  const splitApportionmentPercent = Math.abs(targetValue) / Math.abs(paymentRequest.value)
  const apportionmentPercent = 1 - splitApportionmentPercent

  calculateInvoiceLines(paymentRequest.invoiceLines, apportionmentPercent)
  calculateInvoiceLines(splitPaymentRequest.invoiceLines, splitApportionmentPercent)

  paymentRequest.value = originalValue - targetValue
  splitPaymentRequest.value = originalValue - paymentRequest.value

  ensureValueConsistency(paymentRequest)
  ensureValueConsistency(splitPaymentRequest)

  return [paymentRequest, splitPaymentRequest]
}

const copyPaymentRequest = (paymentRequest, ledger) => {
  const copiedPaymentRequest = structuredClone(paymentRequest)
  return {
    ...copiedPaymentRequest,
    ledger,
    invoiceNumber: createSplitInvoiceNumber(paymentRequest.originalInvoiceNumber, 'B', paymentRequest.schemeId),
    referenceId: randomUUID()
  }
}

const calculateInvoiceLines = (invoiceLines, apportionmentPercent) => {
  invoiceLines.map(x => {
    x.value = Math.trunc(x.value * apportionmentPercent)
    return x
  })
}

module.exports = {
  splitToLedger
}
