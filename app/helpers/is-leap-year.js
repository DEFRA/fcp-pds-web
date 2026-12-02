const { NOT_A_LEAP_YEAR_ERROR } = require('../constants/validation-errors')

const isLeapYear = (payload, errorMessage) => {
  if (payload?.day === '29' && payload?.month === '02') {
    const isLeap = new Date(payload?.year, 1, 29).getDate() === 29
    if (!isLeap) {
      errorMessage['date-error'] = { text: NOT_A_LEAP_YEAR_ERROR }
    }
  }
}

module.exports = {
  isLeapYear
}
