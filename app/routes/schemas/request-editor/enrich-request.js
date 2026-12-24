const Joi = require('joi')

const {
  ADMINISTRATIVE,
  IRREGULAR
} = require('../../../constants/request-editor/debt-types')
const { MIN_DAY, MAX_DAY, MIN_MONTH, MAX_MONTH, MIN_YEAR, MAX_YEAR } = require('../../../constants/min-max-values')

module.exports = Joi.object({
  day: Joi.number().integer().min(MIN_DAY).max(MAX_DAY).required()
    .error(errors => {
      errors.forEach(err => {
        err.message = 'Enter valid day'
      })
      return errors
    }),
  month: Joi.number().integer().min(MIN_MONTH).max(MAX_MONTH).required().error(errors => {
    errors.forEach(err => {
      err.message = 'Enter valid month'
    })
    return errors
  }),
  year: Joi.number().integer().min(MIN_YEAR).max(MAX_YEAR).required().error(errors => {
    errors.forEach(err => {
      err.message = 'Enter valid year'
    })
    return errors
  }),
  'debt-type': Joi.string().valid(ADMINISTRATIVE, IRREGULAR).required(),
  'invoice-number': Joi.string().required(),
  'payment-request-id': Joi.number().integer().required()
})
