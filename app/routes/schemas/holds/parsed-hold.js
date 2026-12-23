const Joi = require('joi')
const frn = require('./frn')

module.exports = Joi.object({
  frn: frn.required()
})
