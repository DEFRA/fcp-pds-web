const { getSchemeIdFromSchemeName } = require('ffc-pay-schemes')
const db = require('../../database')
const { convertToPence, convertDateToDDMMYYYY } = require('../../helpers')
const { saveDebtData } = require('./save-debt-data')
const { getPaymentRequest, updatePaymentRequestCategory } = require('../payment-request')
const { getUser } = require('../../auth')
const { updateQualityCheckStatus } = require('../quality-check/update-quality-check-status')
const { LEDGER_CHECK, LEDGER_ENRICHMENT } = require('../../constants/request-editor/categories')
const { PENDING } = require('../../constants/request-editor/statuses')

const captureDebtData = async (request) => {
  const { scheme, frn, applicationIdentifier, net, debtType } = request.payload
  const netValue = convertToPence(String(net))
  const schemeId = await getSchemeIdFromSchemeName(scheme)
  const recoveryDate = convertDateToDDMMYYYY(...['debt-discovered-day', 'debt-discovered-month', 'debt-discovered-year'].map(key => request.payload[key]))
  const { userId, username } = getUser(request)

  const transaction = await db.transaction()
  try {
    const debtData = {
      paymentRequestId: undefined,
      schemeId,
      frn,
      reference: applicationIdentifier,
      netValue,
      debtType,
      recoveryDate,
      attachedDate: undefined,
      createdDate: new Date(),
      createdBy: username,
      createdById: userId
    }

    const matchingPaymentRequest = await getPaymentRequest({ schemeId, frn, applicationIdentifier, netValue })

    if (matchingPaymentRequest) {
      debtData.paymentRequestId = matchingPaymentRequest.paymentRequestId

      if (matchingPaymentRequest.categoryId === LEDGER_ENRICHMENT) {
        const paymentRequestId = matchingPaymentRequest.paymentRequestId
        await updatePaymentRequestCategory(paymentRequestId, LEDGER_CHECK)
        await updateQualityCheckStatus(paymentRequestId, PENDING)
      }
    }

    await saveDebtData(debtData, transaction)
    await transaction.commit()
  } catch (error) {
    await transaction.rollback()
    throw (error)
  }
}

module.exports = {
  captureDebtData
}
