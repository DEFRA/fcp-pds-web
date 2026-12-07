const Joi = require('joi')
const { MIN_FRN, MAX_FRN } = require('../../../constants/min-max-values')
const {
  FRN_NOT_A_NUMBER_ERROR,
  FRN_REQUIRED_ERROR,
  FRN_TOO_LONG_ERROR,
  FRN_TOO_SHORT_ERROR,
  INVALID_FRN_ERROR
} = require('../../../constants/validation-errors')

const FRN_ERRORS = {
  'any.required': FRN_REQUIRED_ERROR,
  'number.base': FRN_NOT_A_NUMBER_ERROR,
  'number.integer': FRN_NOT_A_NUMBER_ERROR,
  'number.min': FRN_TOO_SHORT_ERROR,
  'number.max': FRN_TOO_LONG_ERROR
}

const frn = Joi.number()
  .integer()
  .min(MIN_FRN)
  .max(MAX_FRN)
  .error(errors => {
    errors.forEach(err => {
      err.message = FRN_ERRORS[err.code] ?? INVALID_FRN_ERROR
    })
    return errors
  })

module.exports = frn
