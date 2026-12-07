const moment = require('moment')
const { getSchemeNames } = require('ffc-pay-schemes')
const { getProcessingData } = require('../api')
const { PROCESSING_GET } = require('../constants/api-calls')

const { BPS } = getSchemeNames()

const ALL = 'All'
const OPTIONAL_HOLD_FIELDS = ['marketingYear', 'agreementNumber', 'contractNumber']

const formatHold = (hold) => {
  const formatted = {
    ...hold,
    dateTimeAdded: moment(hold.dateTimeAdded).format('DD/MM/YYYY HH:mm')
  }

  OPTIONAL_HOLD_FIELDS.forEach(field => {
    if (!formatted[field]) {
      formatted[field] = ALL
      if (formatted.holdCategorySchemeName !== BPS || field === 'marketingYear') {
        formatted.canBeRemoved = true
      }
    }
  })

  return formatted
}

const getHolds = async () => {
  const { payload } = await getProcessingData(PROCESSING_GET.HOLDS)
  return (payload.paymentHolds ?? [])
    .filter(hold => hold.dateTimeClosed == null)
    .map(formatHold)
}

module.exports = {
  getHolds
}
