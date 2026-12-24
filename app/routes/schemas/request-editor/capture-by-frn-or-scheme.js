const Joi = require('joi')
const { getSchemeNames } = require('ffc-pay-schemes')
const { MIN_FRN, MAX_FRN } = require('../../../constants/min-max-values')
const { SCHEME_NOT_SUPPORTED_ERROR, INVALID_FRN_ERROR } = require('../../../constants/validation-errors')

const schemeNames = Object.values(getSchemeNames())

module.exports = Joi.object({
  scheme: Joi.string().valid(...schemeNames).allow('').optional()
    .messages({
      'any.only': SCHEME_NOT_SUPPORTED_ERROR
    }),
  frn: Joi.number().integer().min(MIN_FRN).max(MAX_FRN).allow('').optional()
    .messages({
      'number.base': INVALID_FRN_ERROR,
      'number.min': INVALID_FRN_ERROR,
      'number.max': INVALID_FRN_ERROR,
      '*': INVALID_FRN_ERROR
    })
})
