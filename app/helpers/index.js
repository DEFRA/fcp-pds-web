const { addDebtDataFields, addInvoiceLineFields, addPaymentRequestFields } = require('./computed-field-functions')
const { convertDateToDDMMYYYY, convertDebtIdToText, convertToCSV, convertToPence, convertToPounds, convertValueToStringFormat } = require('./conversion-functions')
const { addDateErrorIfRequired, isValidDate, isValidDatePart } = require('./date-error-helpers')
const { ensureValueConsistency } = require('./ensure-value-consistency')
const { isLeapYear } = require('./is-leap-year')
const { formatDate } = require('./format-date')
const { getAssetPath } = require('./get-asset-path')
const { getSchemesForClosures } = require('./get-schemes-for-closures')
const { getSchemes } = require('./get-schemes')
const { getObjectKey, getObjectKeyEquals } = require('./object-checks')
const { buildPaginationItems, parsePaginationParams, redirectWithFilters, withPagination, filterAndPaginateHolds } = require('./pagination')
const { toCurrencyString } = require('./to-currency-string')
const { validateDate } = require('./validate-date')

module.exports = {
  addDateErrorIfRequired,
  addDebtDataFields,
  addInvoiceLineFields,
  addPaymentRequestFields,
  buildPaginationItems,
  convertDateToDDMMYYYY,
  convertDebtIdToText,
  convertToCSV,
  convertToPence,
  convertToPounds,
  convertValueToStringFormat,
  ensureValueConsistency,
  filterAndPaginateHolds,
  formatDate,
  getAssetPath,
  getObjectKey,
  getObjectKeyEquals,
  getSchemesForClosures,
  getSchemes,
  isLeapYear,
  isValidDate,
  isValidDatePart,
  parsePaginationParams,
  redirectWithFilters,
  toCurrencyString,
  validateDate,
  withPagination
}
