const Joi = require('joi').extend(require('@joi/date'))
const { DATE_IN_FUTURE_ERROR, INVALID_DATE_ERROR, INVALID_DATE_FORMAT_ERROR } = require('../../../constants/validation-errors')

const dateValidation = (inputDate, arrivalDate = 'now') => {
  let lessErrorMessage = DATE_IN_FUTURE_ERROR
  let anyErrorMessage = INVALID_DATE_ERROR
  if (arrivalDate !== 'now') {
    lessErrorMessage = `Date cannot be after ${formatDate(arrivalDate)}`
    anyErrorMessage = `Date must be valid and cannot be after ${formatDate(arrivalDate)}`
  }

  return Joi.object({
    date: Joi.date().format('YYYY-MM-DD').less(arrivalDate).required()
      .messages({
        'any.required': INVALID_DATE_ERROR,
        'date.format': INVALID_DATE_FORMAT_ERROR,
        'date.less': lessErrorMessage,
        '*': anyErrorMessage
      })
  }).validate(inputDate)
}

const formatDate = (date) => {
  const formattedDate = new Date(date)
  const day = formattedDate.getDate()
  const month = formattedDate.getMonth() + 1
  const year = formattedDate.getFullYear()
  return `${day} ${month} ${year}`
}

module.exports = dateValidation
