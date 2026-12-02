const Joi = require('joi')
const { DEBT_DAY_TOO_HIGH_ERROR, DEBT_DAY_TOO_LOW_ERROR, INVALID_DEBT_DAY_ERROR } = require('../../../constants/validation-errors')

module.exports = {
  'debt-discovered-day': Joi.number().integer().min(1).max(31).required()
    .messages({
      'number.max': DEBT_DAY_TOO_HIGH_ERROR,
      'number.min': DEBT_DAY_TOO_LOW_ERROR,
      'number.unsafe': INVALID_DEBT_DAY_ERROR,
      'number.base': INVALID_DEBT_DAY_ERROR,
      'any.required': INVALID_DEBT_DAY_ERROR,
      '*': INVALID_DEBT_DAY_ERROR
    })
}
