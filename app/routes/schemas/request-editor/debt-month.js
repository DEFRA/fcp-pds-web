const Joi = require('joi')
const { DEBT_MONTH_TOO_HIGH_ERROR, DEBT_MONTH_TOO_LOW_ERROR, INVALID_DEBT_MONTH_ERROR } = require('../../../constants/validation-errors')
const { MIN_MONTH, MAX_MONTH } = require('../../../constants/min-max-values')

module.exports = {
  'debt-discovered-month': Joi.number().integer().min(MIN_MONTH).max(MAX_MONTH).required()
    .messages({
      'number.max': DEBT_MONTH_TOO_HIGH_ERROR,
      'number.min': DEBT_MONTH_TOO_LOW_ERROR,
      'number.unsafe': INVALID_DEBT_MONTH_ERROR,
      'number.base': INVALID_DEBT_MONTH_ERROR,
      'any.required': INVALID_DEBT_MONTH_ERROR,
      '*': INVALID_DEBT_MONTH_ERROR
    })
}
