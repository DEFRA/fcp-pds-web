const { statementAbbreviations } = require('../constants/statement-abbreviations')
const { STATEMENT_FILENAME_PART_COUNT, STATEMENT_FILENAME_PARTS } = require('../constants/statement-filename-parts')

const abbreviationToScheme = Object.fromEntries(
  Object.entries(statementAbbreviations).map(([id, abbr]) => [abbr, Number(id)])
)

const parseStatementFilename = (filename) => {
  if (!filename || typeof filename !== 'string') {
    return null
  }

  const cleanFilename = filename.replace(/\.pdf$/i, '')
  const parts = cleanFilename.split('_')

  if (parts.length < STATEMENT_FILENAME_PART_COUNT) {
    return null
  }

  if (parts[STATEMENT_FILENAME_PARTS.PREFIX] !== 'FFC') {
    return null
  }

  const documentType = parts[STATEMENT_FILENAME_PARTS.DOCUMENT_TYPE]
  const schemeAbbreviation = parts[STATEMENT_FILENAME_PARTS.SCHEME]
  const year = parts[STATEMENT_FILENAME_PARTS.YEAR]
  const frn = parts[STATEMENT_FILENAME_PARTS.FRN]
  const timestamp = parts[STATEMENT_FILENAME_PARTS.TIMESTAMP]

  return {
    documentType,
    schemeId: abbreviationToScheme[schemeAbbreviation] || null,
    schemeAbbreviation,
    marketingYear: Number.parseInt(year),
    frn: Number.parseInt(frn),
    timestamp,
    isValid: !!(
      documentType &&
      abbreviationToScheme[schemeAbbreviation] &&
      /^\d{4}$/.test(year) &&
      /^\d{10}$/.test(frn) &&
      /^\d{16}$/.test(timestamp)
    )
  }
}

module.exports = {
  parseStatementFilename
}
