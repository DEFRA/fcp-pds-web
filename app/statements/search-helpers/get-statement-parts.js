const config = require('../../config')
const { getContainerClient } = require('../../storage/container-manager')
const { STATEMENT_FILENAME_PART_COUNT, STATEMENT_FILENAME_PARTS, STATEMENT_TIMESTAMP_PARTS } = require('../../constants/statement-filename-parts')

const { YEAR_START, YEAR_END, MONTH_START, MONTH_END, DAY_START, DAY_END, HOUR_START, HOUR_END, MINUTE_START, MINUTE_END } = STATEMENT_TIMESTAMP_PARTS

const getStatementsContainer = () => getContainerClient(config.storageConfig.statementsContainer)

const parseFilename = (blobName) => {
  const baseFilename = blobName?.split('/').pop()
  const filenameParts = baseFilename?.split('_') || []
  if (filenameParts.length < STATEMENT_FILENAME_PART_COUNT) {
    return null
  }
  const timestamp16 = filenameParts[STATEMENT_FILENAME_PARTS.TIMESTAMP].replace('.pdf', '')
  const timestampYear = timestamp16.substring(YEAR_START, YEAR_END)
  const timestampMonth = timestamp16.substring(MONTH_START, MONTH_END)
  const timestampDay = timestamp16.substring(DAY_START, DAY_END)
  const timestampHour = timestamp16.substring(HOUR_START, HOUR_END)
  const timestampMinute = timestamp16.substring(MINUTE_START, MINUTE_END)
  const readableDate = `${timestampDay}-${timestampMonth}-${timestampYear} ${timestampHour}:${timestampMinute}`

  return {
    scheme: filenameParts[STATEMENT_FILENAME_PARTS.SCHEME],
    year: filenameParts[STATEMENT_FILENAME_PARTS.YEAR],
    frn: filenameParts[STATEMENT_FILENAME_PARTS.FRN],
    timestamp16,
    timestamp: readableDate
  }
}

module.exports = {
  getStatementsContainer,
  parseFilename
}
