const Joi = require('joi')
const { INVALID_EMAIL_ERROR, CONTACT_ID_UNABLE_TO_LINK_ERROR, INVALID_ACTION_ERROR, INVALID_ALERT_SELECTION_ERROR } = require('../../constants/validation-errors')

// .unknown(true) allows us to pass in multiple schemes as they are onboarded without needing to modify this schema.
// we may want to consider cost vs benefit of locking this down.
const schema = Joi.object({
  emailAddress: Joi.string()
    .email()
    .required()
    .messages({
      'any.required': INVALID_EMAIL_ERROR,
      'string.base': INVALID_EMAIL_ERROR,
      'string.email': INVALID_EMAIL_ERROR,
      'string.empty': INVALID_EMAIL_ERROR
    }),
  contactId: Joi.number()
    .optional()
    .allow('')
    .messages({
      'number.base': CONTACT_ID_UNABLE_TO_LINK_ERROR
    }),
  action: Joi.string()
    .required()
    .valid('edit', 'create')
    .messages({
      'any.required': INVALID_ACTION_ERROR,
      'string.base': INVALID_ACTION_ERROR,
      'string.empty': INVALID_ACTION_ERROR,
      'string.valid': INVALID_ACTION_ERROR,
      'any.only': INVALID_ACTION_ERROR
    })
})
  .unknown(true)
  .custom((value, helpers) => {
    const fixedFields = new Set(['emailAddress', 'contactId', 'action', 'crumb', 'schemeId'])

    const selectedAlertTypes = Object.entries(value)
      .filter(([key]) => !fixedFields.has(key))
      .flatMap(([, alertTypes]) =>
        Array.isArray(alertTypes) ? alertTypes : [alertTypes]
      )
      .filter(Boolean)

    if (selectedAlertTypes.length === 0) {
      return helpers.message({
        custom: INVALID_ALERT_SELECTION_ERROR
      })
    }

    return value
  })

module.exports = schema
