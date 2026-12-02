const Joi = require('joi')
const {
  ADMINISTRATIVE,
  IRREGULAR
} = require('../../../constants/request-editor/debt-types')
const { INVALID_DEBT_TYPE_ERROR } = require('../../../constants/validation-errors')

module.exports = {
  debtType: Joi.string().valid(ADMINISTRATIVE, IRREGULAR).required()
    .messages({
      'any.only': INVALID_DEBT_TYPE_ERROR,
      'any.required': INVALID_DEBT_TYPE_ERROR
    })
}
