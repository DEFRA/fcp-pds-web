const Joi = require('joi')
const { MIN_FRN, MAX_FRN } = require('../../../constants/min-max-values')

const frn = (message) => Joi.number()
  .integer()
  .min(MIN_FRN)
  .max(MAX_FRN)
  .error(errors => {
    errors.forEach(err => {
      err.message = message
    })
    return errors
  })

module.exports = frn
