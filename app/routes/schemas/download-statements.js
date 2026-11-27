const Joi = require('joi')
const { MIN_FRN, MAX_FRN, MIN_MARKETING_YEAR, MAX_MARKETING_YEAR, MAX_STATEMENTS_PER_PAGE } = require('../../constants/min-max-values')
const {
  INVALID_FRN_ERROR,
  INVALID_MARKETING_YEAR_ERROR,
  INVALID_STATEMENT_FILENAME_ERROR,
  INVALID_STATEMENT_TIMESTAMP_ERROR,
  NO_STATEMENT_SEARCH_CRITERIA_ERROR,
  STATEMENT_SEARCH_COMBINED_CRITERIA_ERROR
} = require('../../constants/validation-errors')

const STATEMENT_FILENAME_PATTERN = /^FFC_(PaymentDelinkedStatement|PaymentSfi23QuarterlyStatement)_[A-Z]+_\d{4}_\d{10}_\d{16}\.pdf$/i
const DATE_PATTERN = /^(0[1-9]|[12]\d|3[01])-(0[1-9]|1[0-2])-\d{4}$/
const DATE_TIME_PATTERN = /^(0[1-9]|[12]\d|3[01])-(0[1-9]|1[0-2])-\d{4}\s([01]\d|2[0-3]):[0-5]\d$/
const SIXTEEN_DIGIT_TIMESTAMP_PATTERN = /^\d{16}$/

const withMessage = (message) => (errors) => {
  errors.forEach(err => {
    err.message = message
  })
  return errors
}

const isProvided = value => value !== undefined && value !== null && String(value).trim() !== ''

module.exports = Joi.object({
  filename: Joi.string()
    .optional()
    .allow('', null)
    .pattern(STATEMENT_FILENAME_PATTERN)
    .error(withMessage(INVALID_STATEMENT_FILENAME_ERROR)),
  schemeId: Joi.number()
    .integer()
    .optional()
    .allow('', null),
  marketingYear: Joi.number()
    .integer()
    .min(MIN_MARKETING_YEAR)
    .max(MAX_MARKETING_YEAR)
    .optional()
    .allow('', null)
    .error(withMessage(INVALID_MARKETING_YEAR_ERROR)),
  frn: Joi.number()
    .integer()
    .min(MIN_FRN)
    .max(MAX_FRN)
    .optional()
    .allow('', null)
    .error(withMessage(INVALID_FRN_ERROR)),
  timestamp: Joi.alternatives().try(
    Joi.string().pattern(DATE_PATTERN),
    Joi.string().pattern(DATE_TIME_PATTERN),
    Joi.string().pattern(SIXTEEN_DIGIT_TIMESTAMP_PATTERN)
  )
    .optional()
    .allow('', null)
    .error(withMessage(INVALID_STATEMENT_TIMESTAMP_ERROR)),
  page: Joi.number()
    .integer()
    .min(1)
    .optional(),
  perPage: Joi.number()
    .integer()
    .min(1)
    .max(MAX_STATEMENTS_PER_PAGE)
    .optional()
}).custom((value, helpers) => {
  const hasFilename = isProvided(value.filename)
  const hasOtherCriteria = [value.schemeId, value.marketingYear, value.frn, value.timestamp]
    .some(criterion => isProvided(criterion) && criterion !== 0)

  if (!hasFilename && !hasOtherCriteria) {
    return helpers.message(NO_STATEMENT_SEARCH_CRITERIA_ERROR)
  }

  if (hasFilename && hasOtherCriteria) {
    return helpers.message(STATEMENT_SEARCH_COMBINED_CRITERIA_ERROR)
  }

  return value
})
