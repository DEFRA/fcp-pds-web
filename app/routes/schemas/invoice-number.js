const Joi = require('joi')
const { INVALID_INVOICE_NUMBER_ERROR } = require('../../constants/validation-errors')

module.exports = Joi.object({
  invoiceNumber: Joi.string()
    .trim()
    .required()
    .messages({
      'string.empty': INVALID_INVOICE_NUMBER_ERROR,
      'any.required': INVALID_INVOICE_NUMBER_ERROR
    })
})
