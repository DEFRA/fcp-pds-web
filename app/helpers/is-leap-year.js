const { NOT_A_LEAP_YEAR_ERROR } = require('../constants/validation-errors')
const { MAX_DAY_IN_LEAP_MONTH } = require('../constants/min-max-values')

const isLeapYear = (payload, errorMessage) => {
  if (payload?.day === '29' && payload?.month === '02') {
    const isLeap = new Date(payload?.year, 1, MAX_DAY_IN_LEAP_MONTH).getDate() === MAX_DAY_IN_LEAP_MONTH
    if (!isLeap) {
      errorMessage['date-error'] = { text: NOT_A_LEAP_YEAR_ERROR }
    }
  }
}

module.exports = {
  isLeapYear
}
