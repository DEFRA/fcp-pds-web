const { saveDebtData } = require('./save-debt-data')

const checkIfCapture = (debtData, arLedger) => {
  if (!debtData.paymentRequestId) {
    debtData.paymentRequestId = arLedger.paymentRequestId
  }
}

const copyDebtInformationFromARLedger = async (debtData, arLedger) => {
  if (debtData) {
    checkIfCapture(debtData, arLedger)
    await saveDebtData(debtData)
  }
}

module.exports = {
  copyDebtInformationFromARLedger
}
