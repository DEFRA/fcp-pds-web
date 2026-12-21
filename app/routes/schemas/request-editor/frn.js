const Joi = require('joi')
const { MIN_FRN, MAX_FRN } = require('../../../constants/min-max-values')
const { INVALID_FRN_ERROR, FRN_NOT_NUMERIC_ERROR } = require('../../../constants/validation-errors')

module.exports = {
  frn: Joi.number().integer().min(MIN_FRN).max(MAX_FRN).required()
    .messages({
      'number.base': FRN_NOT_NUMERIC_ERROR,
      'number.min': INVALID_FRN_ERROR,
      'number.max': INVALID_FRN_ERROR,
      '*': INVALID_FRN_ERROR
    })
}
