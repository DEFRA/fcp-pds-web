const Joi = require('joi')
const frn = require('./frn')
const { INVALID_PARSED_HOLD_FRN_ERROR } = require('../../../constants/validation-errors')

module.exports = Joi.object({
  frn: frn(INVALID_PARSED_HOLD_FRN_ERROR).required()
})
