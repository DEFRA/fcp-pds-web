const Joi = require('joi')
const frn = require('./frn')
const { INVALID_HOLD_FRN_ERROR } = require('../../../constants/validation-errors')

module.exports = Joi.object({
  frn: frn(INVALID_HOLD_FRN_ERROR).empty('').optional(),
  name: Joi.string().empty('').optional()
})
