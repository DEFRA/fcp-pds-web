const Joi = require('joi')
const frn = require('./frn')
const { INVALID_HOLD_FRN_ERROR } = require('../../../constants/validation-errors')
const { HOLDS_DEFAULT_PER_PAGE, HOLDS_PER_PAGE_OPTIONS } = require('../../../constants/holds-per-page-options')
const { DEFAULT_PAGE } = require('../../../constants/default-pagination-values')

module.exports = Joi.object({
  frn: frn(INVALID_HOLD_FRN_ERROR).empty('').optional(),
  name: Joi.string().empty('').optional(),
  perPage: Joi.number()
    .integer()
    .valid(...HOLDS_PER_PAGE_OPTIONS)
    .empty('')
    .default(HOLDS_DEFAULT_PER_PAGE),
  page: Joi.number()
    .integer()
    .min(DEFAULT_PAGE)
    .empty('')
    .default(DEFAULT_PAGE)
})
