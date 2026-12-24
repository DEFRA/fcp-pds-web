const { sendEnrichRequestBlockedEvent } = require('../../event')
const { checkForDebtData, copyDebtInformationFromARLedger } = require('../debt')
const { AR } = require('../../constants/ledgers')
const { AWAITING_ENRICHMENT } = require('../../constants/request-editor/statuses')

const checkForARLedger = async (manualLedgerRequest, status) => {
  const arLedger = manualLedgerRequest
    .find(x => x.ledgerPaymentRequest?.ledger === AR && x.ledgerPaymentRequest?.value !== 0)

  if (arLedger) {
    const debtData = await checkForDebtData(arLedger)
    if (!debtData) {
      console.log('No debt data found')
      status = AWAITING_ENRICHMENT
      await sendEnrichRequestBlockedEvent(arLedger.ledgerPaymentRequest)
    }

    await copyDebtInformationFromARLedger(debtData, arLedger)
  }

  return status
}

module.exports = {
  checkForARLedger
}
