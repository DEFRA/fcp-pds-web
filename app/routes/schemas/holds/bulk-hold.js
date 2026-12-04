const Joi = require('joi')
const fileSchema = require('../file-schema')
const { BULK_HOLD_CATEGORY_REQUIRED_ERROR, BULK_HOLD_SCHEME_REQUIRED_ERROR, BULK_HOLD_TYPE_ERROR } = require('../../../constants/validation-errors')

const withMessage = (schema, message) => schema.error(errors => {
  errors.forEach(err => {
    err.message = message
  })
  return errors
})

module.exports = Joi.object({
  file: fileSchema,
  type: withMessage(Joi.string().required().valid('add', 'remove'), BULK_HOLD_TYPE_ERROR),
  selectScheme: withMessage(Joi.string().required(), BULK_HOLD_SCHEME_REQUIRED_ERROR),
  holdCategoryId: withMessage(Joi.number().integer().required(), BULK_HOLD_CATEGORY_REQUIRED_ERROR)
})
