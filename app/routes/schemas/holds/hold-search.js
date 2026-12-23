const Joi = require('joi')
const frn = require('./frn')

module.exports = Joi.object({
  frn: frn.empty('').optional(),
  name: Joi.string().empty('').optional()
})
