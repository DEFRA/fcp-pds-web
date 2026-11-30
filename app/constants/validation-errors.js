const { MIN_SEQUENCE_NUMBER, MAX_SEQUENCE_NUMBER_CS, MAX_SEQUENCE_NUMBER, MIN_MARKETING_YEAR, MAX_MARKETING_YEAR } = require('./min-max-values')
const { CLOSURE_MAX_MEGA_BYTES } = require('./payload-sizes')

module.exports = {
  BULK_UPLOAD_ERROR: 'An error occurred whilst processing the bulk upload',
  CLOSURE_EXISTS_ERROR: 'A closure already exists for the selected FRN, agreement number and scheme. In order to update this, please remove the existing record',
  EMPTY_FILE_ERROR: 'File is empty or could not be read',
  EMAIL_DOMAIN_NOT_ALLOWED: 'The email address is not allowed. Please contact the Payment & Document Services team if you believe this is a mistake.',
  FILE_TOO_LARGE_ERROR: `The uploaded file is too large. Please upload a file smaller than ${CLOSURE_MAX_MEGA_BYTES} MB.`,
  INVALID_AGREEMENT_ERROR: 'Enter a valid agreement number',
  INVALID_CSV_ERROR: 'Provide a CSV file',
  INVALID_DATE_ERROR: 'Enter a valid date',
  INVALID_DAY_ERROR: 'Enter a valid day',
  INVALID_FRN_ERROR: 'Enter a 10-digit FRN',
  INVALID_MARKETING_YEAR_ERROR: `Enter a marketing year between ${MIN_MARKETING_YEAR} and ${MAX_MARKETING_YEAR}`,
  INVALID_MONTH_ERROR: 'Enter a valid month',
  INVALID_STATEMENT_FILENAME_ERROR: 'Filename must match format either: FFC_PaymentDelinkedStatement_ or FFC_PaymentSfi23QuarterlyStatement_ Then: [Scheme]_[Year]_[FRN]_[Timestamp].pdf',
  INVALID_STATEMENT_TIMESTAMP_ERROR: 'Timestamp must be in the format DD-MM-YYYY, DD-MM-YYYY HH:MM or a 16 digit timestamp (e.g., 2026122514300000)',
  INVALID_SEQUENCE_CS_ERROR: `Sequence number must be between ${MIN_SEQUENCE_NUMBER} and ${MAX_SEQUENCE_NUMBER_CS}`,
  INVALID_SEQUENCE_ERROR: `Sequence number must be between ${MIN_SEQUENCE_NUMBER} and ${MAX_SEQUENCE_NUMBER}`,
  INVALID_YEAR_ERROR: 'Enter a valid year',
  NO_DATA_ERROR: 'No data was found for the selected report criteria. Please review your filters, such as date range or report type, and try again',
  NO_SCHEME_SELECTED_ERROR: 'Select a scheme',
  NO_STATEMENT_SEARCH_CRITERIA_ERROR: 'At least one search criterion must be provided',
  NO_STATUS_REPORT_FILENAME_ERROR: 'A report filename is required.',
  NO_STATUS_REPORT_SCHEME_ERROR: 'A scheme is required to search for status reports.',
  SEQUENCE_TOO_LOW_ERROR: `Sequence number must be a whole number greater than or equal to ${MIN_SEQUENCE_NUMBER}`,
  STATEMENT_SEARCH_COMBINED_CRITERIA_ERROR: 'Please search using either the full filename OR individual criteria, not both',
  UNEXPECTED_FILE_FORMAT_ERROR: 'The file is not in the expected format'
}
