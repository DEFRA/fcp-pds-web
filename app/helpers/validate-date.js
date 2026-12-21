const { MAX_DAY_IN_LEAP_MONTH } = require('../constants/min-max-values')
const dateSchema = require('../routes/schemas/request-editor/date')
const { formatDate } = require('./format-date')

const validateDate = async (payload, received) => {
  const day = formatDate(payload.day)
  const month = formatDate(payload.month)
  const year = payload.year

  const validDate = dateSchema({
    date: `${year}-${month}-${day}`
  }, received)

  if (validDate.error) {
    return validDate.error
  }

  if (payload?.day === '29' && payload?.month === '02') {
    const isLeap = new Date(payload?.year, 1, MAX_DAY_IN_LEAP_MONTH).getDate() === MAX_DAY_IN_LEAP_MONTH
    if (!isLeap) {
      return {
        details: [{
          context: {
            label: 'date-not-leap-year'
          }
        }]
      }
    }
  }
  return null
}

module.exports = {
  validateDate
}
