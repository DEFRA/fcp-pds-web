const Joi = require('joi')
const { MIN_FRN, MAX_FRN } = require('../../../constants/min-max-values')
const {
  FRN_BETWEEN_ERROR,
  FRN_NOT_A_NUMBER_ERROR,
  INVALID_FRN_ERROR
} = require('../../../constants/validation-errors')

const FRN_ERRORS = {
  'any.required': INVALID_FRN_ERROR,
  'number.base': FRN_NOT_A_NUMBER_ERROR,
  'number.integer': FRN_NOT_A_NUMBER_ERROR,
  'number.min': FRN_BETWEEN_ERROR,
  'number.max': FRN_BETWEEN_ERROR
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
