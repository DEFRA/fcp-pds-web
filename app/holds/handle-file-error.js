const { BAD_REQUEST } = require('../constants/http-status-codes')
const { FILE_READ_ERROR } = require('../constants/validation-errors')
const { HOLDS_VIEWS } = require('../constants/views')
const { getHoldCategories } = require('./get-hold-categories')

const handleFileError = async (h) => {
  const { schemes, paymentHoldCategories } = await getHoldCategories()
  return h
    .view(HOLDS_VIEWS.BULK, {
      schemes,
      paymentHoldCategories,
      errors: {
        details: [{
          message: FILE_READ_ERROR
        }]
      }
    })
    .code(BAD_REQUEST)
    .takeover()
}

module.exports = {
  handleFileError
}
