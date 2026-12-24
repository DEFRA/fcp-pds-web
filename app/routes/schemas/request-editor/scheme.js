const { getSchemeNames } = require('ffc-pay-schemes')
const Joi = require('joi')
const { NO_SCHEME_SELECTED_ERROR, SCHEME_NOT_SUPPORTED_ERROR } = require('../../../constants/validation-errors')

const schemeNames = Object.values(getSchemeNames())

module.exports = {
  scheme: Joi.string().valid(...schemeNames).required()
    .error(errors => errors[0])
    .messages({
      'any.only': SCHEME_NOT_SUPPORTED_ERROR,
      'any.required': NO_SCHEME_SELECTED_ERROR
    })
}
