const Joi = require('joi')
const { MIN_FRN, MAX_FRN, MIN_MARKETING_YEAR, MAX_YEAR, MIN_STATEMENTS_PER_PAGE, MAX_STATEMENTS_PER_PAGE } = require('../../constants/min-max-values')
const {
  FRN_NOT_INTEGER_ERROR,
  FRN_NOT_NUMBER_ERROR,
  FRN_TOO_HIGH_ERROR,
  FRN_TOO_LOW_ERROR,
  INVALID_STATEMENT_FILENAME_ERROR,
  INVALID_STATEMENT_TIMESTAMP_ERROR,
  MARKETING_YEAR_NOT_INTEGER_ERROR,
  MARKETING_YEAR_NOT_NUMBER_ERROR,
  MARKETING_YEAR_TOO_HIGH_ERROR,
  MARKETING_YEAR_TOO_LOW_ERROR,
  NO_STATEMENT_SEARCH_CRITERIA_ERROR,
  STATEMENT_SEARCH_COMBINED_CRITERIA_ERROR
} = require('../../constants/validation-errors')

module.exports = Joi.object({
  filename: Joi.string()
    .optional()
    .allow('', null)
    .pattern(/^FFC_(PaymentDelinkedStatement|PaymentSfi23QuarterlyStatement)_[A-Z]+_\d{4}_\d{10}_\d{16}\.pdf$/i)
    .error(errors => {
      errors.forEach(err => {
        err.message = INVALID_STATEMENT_FILENAME_ERROR
      })
      return errors
    }),
  schemeId: Joi.number()
    .integer()
    .optional()
    .allow('', null),
  marketingYear: Joi.number()
    .integer()
    .min(MIN_MARKETING_YEAR)
    .max(MAX_YEAR)
    .optional()
    .allow('', null)
    .messages({
      'number.base': MARKETING_YEAR_NOT_NUMBER_ERROR,
      'number.integer': MARKETING_YEAR_NOT_INTEGER_ERROR,
      'number.min': MARKETING_YEAR_TOO_LOW_ERROR,
      'number.max': MARKETING_YEAR_TOO_HIGH_ERROR
    }),
  frn: Joi.number()
    .integer()
    .min(MIN_FRN)
    .max(MAX_FRN)
    .optional()
    .allow('', null)
    .messages({
      'number.base': FRN_NOT_NUMBER_ERROR,
      'number.integer': FRN_NOT_INTEGER_ERROR,
      'number.min': FRN_TOO_LOW_ERROR,
      'number.max': FRN_TOO_HIGH_ERROR
    }),
  timestamp: Joi.alternatives().try(
    // Format 1: DD-MM-YYYY (e.g., 25-12-2026)
    Joi.string().pattern(/^(0[1-9]|[12]\d|3[01])-(0[1-9]|1[0-2])-\d{4}$/),
    // Format 2: DD-MM-YYYY HH:MM (e.g., 25-12-2026 14:30)
    Joi.string().pattern(/^(0[1-9]|[12]\d|3[01])-(0[1-9]|1[0-2])-\d{4}\s([01]\d|2[0-3]):[0-5]\d$/),
    // Format 3: 16 digit timestamp (e.g., 2026122514300000)
    Joi.string().pattern(/^\d{16}$/)
  )
    .optional()
    .allow('', null)
    .error(errors => {
      errors.forEach(err => {
        err.message = INVALID_STATEMENT_TIMESTAMP_ERROR
      })
      return errors
    }),
  limit: Joi.number()
    .integer()
    .min(MIN_STATEMENTS_PER_PAGE)
    .max(MAX_STATEMENTS_PER_PAGE)
    .optional(),
  continuationToken: Joi.string()
    .optional()
    .allow(null),
  pageNumber: Joi.number()
    .integer()
    .min(0)
    .optional()
    .allow(null)
}).custom((value, helpers) => {
  // Determine presence of numeric fields treating 0 as NOT provided
  const numberPresent = v => v !== undefined && v !== '' && v !== null && Number(v) !== 0

  const hasFilename = value.filename && String(value.filename).trim() !== ''
  const hasOtherCriteria = (
    numberPresent(value.schemeId) ||
    numberPresent(value.marketingYear) ||
    numberPresent(value.frn) ||
    (value.timestamp && String(value.timestamp).trim() !== '')
  )

  if (!hasFilename && !hasOtherCriteria) {
    return helpers.message(NO_STATEMENT_SEARCH_CRITERIA_ERROR)
  }

  if (hasFilename && hasOtherCriteria) {
    return helpers.message(STATEMENT_SEARCH_COMBINED_CRITERIA_ERROR)
  }

  return value
})
