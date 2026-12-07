const bulkHoldSchema = require('./bulk-hold')
const holdSchema = require('./hold')
const holdResultsQuerySchema = require('./hold-results-query')
const holdSearchSchema = require('./hold-search')
const { addHoldType, editHoldType } = require('./hold-type')
const parsedHoldSchema = require('./parsed-hold')

module.exports = {
  addHoldType,
  bulkHold: bulkHoldSchema,
  editHoldType,
  hold: holdSchema,
  holdResultsQuery: holdResultsQuerySchema,
  holdSearch: holdSearchSchema,
  parsedHold: parsedHoldSchema
}
