const Joi = require('joi')
const mandatoryHoldTypes = require('../../../constants/mandatory-hold-types')
const { MAX_HOLD_TYPE_NAME_LENGTH } = require('../../../constants/min-max-values')
const {
  HOLD_TYPE_NAME_LENGTH_ERROR,
  HOLD_TYPE_NAME_REQUIRED_ERROR,
  HOLD_TYPE_NAME_RESERVED_ERROR,
  NO_HOLD_CATEGORY_TO_EDIT_ERROR,
  NO_HOLD_SCHEME_SELECTED_ERROR
} = require('../../../constants/validation-errors')

const categoryName = Joi.string()
  .max(MAX_HOLD_TYPE_NAME_LENGTH)
  .required()
  .invalid(...mandatoryHoldTypes)
  .error(errors => {
    errors.forEach(error => {
      if (error.code === 'any.invalid') {
        error.message = HOLD_TYPE_NAME_RESERVED_ERROR
      } else if (error.code === 'string.max') {
        error.message = HOLD_TYPE_NAME_LENGTH_ERROR
      } else {
        error.message = HOLD_TYPE_NAME_REQUIRED_ERROR
      }
    })
    return errors
  })

const integerWithMessage = (message) => Joi.number()
  .integer()
  .required()
  .error(errors => {
    errors.forEach(error => {
      error.message = message
    })
    return errors
  })

const addHoldType = Joi.object({
  schemeId: integerWithMessage(NO_HOLD_SCHEME_SELECTED_ERROR),
  categoryName
})

const editHoldType = Joi.object({
  holdCategoryId: integerWithMessage(NO_HOLD_CATEGORY_TO_EDIT_ERROR),
  categoryName
})

module.exports = {
  addHoldType,
  editHoldType
}
