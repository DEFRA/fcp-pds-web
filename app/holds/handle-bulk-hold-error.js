const { BAD_REQUEST, CONTENT_TOO_LARGE } = require('../constants/http-status-codes')
const { HOLD_FILE_TOO_LARGE_ERROR } = require('../constants/validation-errors')
const { HOLDS_VIEWS } = require('../constants/views')
const { getHoldCategories } = require('./get-hold-categories')
const { mapHoldCategoriesToRadios } = require('./map-hold-categories-to-radios')

const handleBulkHoldError = async (request, h, error) => {
  const { schemes, paymentHoldCategories } = await getHoldCategories()
  const holdCategoryRadios = mapHoldCategoriesToRadios(schemes, paymentHoldCategories)

  // try getting the crumb from request.payload and fall back to the crumb in state
  const crumb = request.payload?.crumb ?? request.state.crumb

  const errors = error?.output?.statusCode === CONTENT_TOO_LARGE
    ? { details: [{ message: HOLD_FILE_TOO_LARGE_ERROR, path: ['file'], context: { key: 'file' } }] }
    : error

  return h
    .view(HOLDS_VIEWS.BULK, {
      holdCategoryRadios,
      errors,
      selectScheme: request.payload?.selectScheme,
      selectHoldCategoryId: request.payload?.holdCategoryId,
      crumb,
      type: request.payload?.type
    })
    .code(BAD_REQUEST)
    .takeover()
}

module.exports = {
  handleBulkHoldError
}
