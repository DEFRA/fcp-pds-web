const {
  DEBT_IDS,
  ADMINISTRATIVE,
  ADMINISTRATIVE_TEXT,
  IRREGULAR_TEXT
} = require('../constants/request-editor/debt-types')
const { toCurrencyString } = require('./to-currency-string')

const convertDateToDDMMYYYY = (dd, mm, yyyy) => {
  const day = String(dd).padStart(2, '0')
  const month = String(mm).padStart(2, '0')
  const year = String(yyyy)

  return `${day}/${month}/${year}`
}

const convertDebtIdToText = (debtId) => {
  if (DEBT_IDS.includes(debtId)) {
    return debtId === ADMINISTRATIVE ? ADMINISTRATIVE_TEXT : IRREGULAR_TEXT
  }
  return ''
}

const convertToCSV = (data) => {
  let csv = ''
  csv = data.map(row => Object.values(row))
  csv.unshift(Object.keys(data[0]))
  return `"${csv.join('"\n"').replaceAll(',', '","')}"`
}

const convertToPence = (valueInPounds) => {
  const currencyArray = valueInPounds.toString().split('.')
  const pounds = currencyArray[0]
  const pence = (currencyArray[1] || '00').padEnd(2, '0')
  return Number(pounds + pence)
}

const convertToPounds = (valueInPence) => {
  return valueInPence / 100
}

const convertValueToStringFormat = (originalValue) => {
  const value = convertToPounds(originalValue)
  return toCurrencyString(value)
}

module.exports = {
  convertDateToDDMMYYYY,
  convertDebtIdToText,
  convertToCSV,
  convertToPence,
  convertToPounds,
  convertValueToStringFormat
}
