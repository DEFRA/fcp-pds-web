const Joi = require('joi')
const { MIN_AGREEMENT_LENGTH, MAX_AGREEMENT_LENGTH } = require('../../../constants/min-max-values')
const { INVALID_AGREEMENT_OR_CLAIM_ERROR, AGREEMENT_OR_CLAIM_TOO_SHORT_ERROR, AGREEMENT_OR_CLAIM_TOO_LONG_ERROR } = require('../../../constants/validation-errors')

module.exports = {
  applicationIdentifier: Joi.string()
    .required()
    .regex(/^\w*$/)
    .min(MIN_AGREEMENT_LENGTH)
    .max(MAX_AGREEMENT_LENGTH)
    .messages({
      'any.required': INVALID_AGREEMENT_OR_CLAIM_ERROR,
      'string.empty': INVALID_AGREEMENT_OR_CLAIM_ERROR,
      'string.pattern.base': INVALID_AGREEMENT_OR_CLAIM_ERROR,
      'string.min': AGREEMENT_OR_CLAIM_TOO_SHORT_ERROR,
      'string.max': AGREEMENT_OR_CLAIM_TOO_LONG_ERROR,
      '*': INVALID_AGREEMENT_OR_CLAIM_ERROR
    })
}
