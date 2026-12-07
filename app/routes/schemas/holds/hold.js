const Joi = require('joi')
const frn = require('./frn')
const { NO_HOLD_CATEGORY_SELECTED_ERROR } = require('../../../constants/validation-errors')

module.exports = Joi.object({
  frn: frn.required(),
  selectScheme: Joi.string().optional(),
  holdCategoryId: Joi.number()
    .integer()
    .required()
    .error(errors => {
      errors.forEach(err => {
        err.message = NO_HOLD_CATEGORY_SELECTED_ERROR
      })
      return errors
    })
})
