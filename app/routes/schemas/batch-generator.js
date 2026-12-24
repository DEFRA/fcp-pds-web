const Joi = require('joi')
const { getSchemeIds } = require('ffc-pay-schemes')
const { getBatchSchemes } = require('../../helpers/get-batch-schemes')
const { NO_SCHEME_SELECTED_ERROR, SCHEME_NOT_SUPPORTED_ERROR, SEQUENCE_BETWEEN_STUB_ERROR, NO_SEQUENCE_PROVIDED_ERROR, SEQUENCE_NOT_NUMERIC_ERROR, INVALID_NUMBER_OF_PR_ERROR, NUMBER_OF_PR_NOT_NUMERIC_ERROR, INVALID_VALUE_ERROR, VALUE_NOT_NUMERIC_ERROR, INVALID_PRN_ERROR, PRN_NOT_NUMERIC_ERROR, INVALID_INVOICE_NUMBER_ERROR, INVOICE_NUMBER_NOT_NUMERIC_ERROR, FRN_BETWEEN_STUB_ERROR, INVALID_FRN_ERROR, MARKETING_YEAR_BETWEEN_ERROR, INVALID_MARKETING_YEAR_ERROR, INVALID_CHECKSUM_RADIO_ERROR, INVALID_CONTROL_RADIO_ERROR } = require('../../constants/validation-errors')
const { MAX_SEQUENCE_NUMBER_CS, MAX_SEQUENCE_NUMBER, MIN_YEAR, MAX_YEAR, MIN_FRN } = require('../../constants/min-max-values')

const { CS } = getSchemeIds()
const validSchemeIds = getBatchSchemes().map((scheme) => String(scheme.schemeId))

const numericField = (requiredMessage, formatMessage) =>
  Joi.string()
    .pattern(/^\d+$/)
    .required()
    .messages({
      'string.empty': requiredMessage,
      'any.required': requiredMessage,
      'string.pattern.base': formatMessage
    })

module.exports = Joi.object({
  schemeId: Joi.string()
    .required()
    .valid(...validSchemeIds)
    .messages({
      'string.empty': NO_SCHEME_SELECTED_ERROR,
      'any.required': NO_SCHEME_SELECTED_ERROR,
      'any.only': SCHEME_NOT_SUPPORTED_ERROR
    }),

  sequence: Joi.string()
    .pattern(/^\d+$/)
    .required()
    .custom((value, helpers) => {
      const payload = helpers.state.ancestors[0]
      const sequence = Number(value)
      const schemeId = Number(payload.schemeId)
      const maxSequence = schemeId === CS ? MAX_SEQUENCE_NUMBER_CS : MAX_SEQUENCE_NUMBER

      if (!Number.isInteger(sequence) || sequence < 1 || sequence > maxSequence) {
        return helpers.message(`${SEQUENCE_BETWEEN_STUB_ERROR} ${maxSequence}`)
      }

      return value
    })
    .messages({
      'string.empty': NO_SEQUENCE_PROVIDED_ERROR,
      'any.required': NO_SEQUENCE_PROVIDED_ERROR,
      'string.pattern.base': SEQUENCE_NOT_NUMERIC_ERROR
    }),

  numberOfPR: numericField(
    INVALID_NUMBER_OF_PR_ERROR,
    NUMBER_OF_PR_NOT_NUMERIC_ERROR
  ),

  value: numericField(
    INVALID_VALUE_ERROR,
    VALUE_NOT_NUMERIC_ERROR
  ),

  prn: numericField(
    INVALID_PRN_ERROR,
    PRN_NOT_NUMERIC_ERROR
  ),

  invoiceNumber: Joi.string()
    .pattern(/^\d+$/)
    .required()
    .custom((value, helpers) => {
      const invoiceNumber = Number(value)
      if (!Number.isInteger(invoiceNumber) || invoiceNumber < 1) {
        return helpers.message('Invoice number must be a positive integer')
      }
      return value
    })
    .messages({
      'string.empty': INVALID_INVOICE_NUMBER_ERROR,
      'any.required': INVALID_INVOICE_NUMBER_ERROR,
      'string.pattern.base': INVOICE_NUMBER_NOT_NUMERIC_ERROR
    }),

  frn: Joi.string()
    .pattern(/^\d+$/)
    .length(10)
    .required()
    .custom((value, helpers) => {
      const payload = helpers.state.ancestors[0]
      const frn = Number(value)
      const maxFrn = 10000000000 - Number(payload.numberOfPR || 0)

      if (frn < MIN_FRN || frn > maxFrn) {
        return helpers.message(
          `${FRN_BETWEEN_STUB_ERROR} ${maxFrn}`
        )
      }

      return value
    })
    .messages({
      'string.empty': INVALID_FRN_ERROR,
      'any.required': INVALID_FRN_ERROR,
      'string.pattern.base': INVALID_FRN_ERROR,
      'string.length': INVALID_FRN_ERROR
    }),

  marketingYear: Joi.string()
    .pattern(/^\d{4}$/)
    .required()
    .custom((value, helpers) => {
      const year = Number(value)
      if (!Number.isInteger(year) || year < MIN_YEAR || year > MAX_YEAR) {
        return helpers.message(MARKETING_YEAR_BETWEEN_ERROR)
      }
      return value
    })
    .messages({
      'string.empty': INVALID_MARKETING_YEAR_ERROR,
      'any.required': INVALID_MARKETING_YEAR_ERROR,
      'string.pattern.base': INVALID_MARKETING_YEAR_ERROR
    }),

  createChecksum: Joi.boolean()
    .truthy('true')
    .falsy('false')
    .required()
    .messages({
      'boolean.base': INVALID_CHECKSUM_RADIO_ERROR,
      'any.required': INVALID_CHECKSUM_RADIO_ERROR
    }),

  createControl: Joi.boolean()
    .truthy('true')
    .falsy('false')
    .required()
    .messages({
      'boolean.base': INVALID_CONTROL_RADIO_ERROR,
      'any.required': INVALID_CONTROL_RADIO_ERROR
    })
})
