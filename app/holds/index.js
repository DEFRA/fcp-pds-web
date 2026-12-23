const { buildHoldsViewModel } = require('./build-holds-view-model')
const { getHoldCategories, findHoldCategory } = require('./get-hold-categories')
const { getHoldFormViewData } = require('./get-hold-form-view-data')
const { getHolds } = require('./get-holds')
const { groupHoldCategoriesByScheme } = require('./group-hold-categories-by-scheme')
const { handleBulkHold } = require('./handle-bulk-hold')
const { handleBulkHoldError } = require('./handle-bulk-hold-error')
const { handleFileError } = require('./handle-file-error')
const { mapHoldCategoriesToRadios } = require('./map-hold-categories-to-radios')
const { processHoldData } = require('./process-hold-data')
const { processUpload } = require('./process-upload')

module.exports = {
  buildHoldsViewModel,
  findHoldCategory,
  getHoldCategories,
  getHoldFormViewData,
  getHolds,
  groupHoldCategoriesByScheme,
  handleBulkHold,
  handleBulkHoldError,
  handleFileError,
  mapHoldCategoriesToRadios,
  processHoldData,
  processUpload
}
