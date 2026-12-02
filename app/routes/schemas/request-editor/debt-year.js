const Joi = require('joi')
const { DEBT_YEAR_TOO_HIGH_ERROR, DEBT_YEAR_TOO_LOW_ERROR, INVALID_DEBT_YEAR_ERROR } = require('../../../constants/validation-errors')
const { MIN_DEBT_YEAR } = require('../../../constants/min-max-values')

const debtYearSchema = (yearNow) => {
  return {
    'debt-discovered-year': Joi.number().integer().min(MIN_DEBT_YEAR).max(yearNow).required()
      .messages({
        'number.max': DEBT_YEAR_TOO_HIGH_ERROR,
        'number.min': DEBT_YEAR_TOO_LOW_ERROR,
        'number.unsafe': INVALID_DEBT_YEAR_ERROR,
        'number.base': INVALID_DEBT_YEAR_ERROR,
        'any.required': INVALID_DEBT_YEAR_ERROR,
        '*': INVALID_DEBT_YEAR_ERROR
      })
  }
}

module.exports = debtYearSchema
