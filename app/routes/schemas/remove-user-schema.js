const Joi = require('joi')
const { INVALID_CONTACT_ID_ERROR, INVALID_ACTION_ERROR } = require('../../constants/validation-errors')

module.exports = Joi.object({
  contactId: Joi.number().integer().required().messages({
    'number.base': INVALID_CONTACT_ID_ERROR,
    'any.required': INVALID_CONTACT_ID_ERROR
  }),
  action: Joi.string()
    .required()
    .valid('remove')
    .messages({
      'any.required': INVALID_ACTION_ERROR,
      'string.base': INVALID_ACTION_ERROR,
      'string.empty': INVALID_ACTION_ERROR,
      'string.valid': INVALID_ACTION_ERROR
    })
}).unknown(true)
