const Joi = require('joi')
const { MIN_NET_VALUE, MAX_NET_VALUE } = require('../../../constants/min-max-values')
const { NET_VALUE_NEGATIVE_ERROR, NET_VALUE_TOO_HIGH_ERROR, NET_VALUE_NOT_NUMERIC_ERROR, INVALID_NET_VALUE_ERROR } = require('../../../constants/validation-errors')

module.exports = {
  net: Joi.number().positive().allow(MIN_NET_VALUE).less(MAX_NET_VALUE).required()
    .messages({
      'number.positive': NET_VALUE_NEGATIVE_ERROR,
      'number.less': NET_VALUE_TOO_HIGH_ERROR,
      'number.unsafe': NET_VALUE_TOO_HIGH_ERROR,
      'number.base': NET_VALUE_NOT_NUMERIC_ERROR,
      'any.required': INVALID_NET_VALUE_ERROR,
      '*': INVALID_NET_VALUE_ERROR
    })
}
