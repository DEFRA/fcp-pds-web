const Path = require('node:path')
const { STATEMENT_PATHS } = require('../constants/paths')
const { BYTES_PER_KILO_BYTE } = require('../constants/payload-sizes')
const { getReportsByYearAndType } = require('../storage')

const FILE_SIZE_UNITS = ['B', 'KB', 'MB', 'GB']
const DEFAULT_FILE_TYPE = 'CSV'

const STATUS_REPORT_TYPES = {
  'sustainable-farming-incentive': 'SFI-23',
  'delinked-payment-statement': 'Delinked'
}

const getStatusReportTypeItems = () =>
  Object.entries(STATUS_REPORT_TYPES).map(([value, text]) => ({ value, text }))

const getStatusReportSchemeName = type => STATUS_REPORT_TYPES[type] || type

const formatReportDate = (date) => {
  return new Date(date).toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'long',
    year: 'numeric'
  })
}

const formatFileSize = (sizeInBytes) => {
  const bytes = Number(sizeInBytes)

  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '0 B'
  }

  let size = bytes
  let unitIndex = 0

  while (size >= BYTES_PER_KILO_BYTE && unitIndex < FILE_SIZE_UNITS.length - 1) {
    size /= BYTES_PER_KILO_BYTE
    unitIndex += 1
  }

  const roundedSize = unitIndex === 0 ? size.toFixed(0) : size.toFixed(1)
  return `${roundedSize} ${FILE_SIZE_UNITS[unitIndex]}`
}

const getFileType = (name) => {
  const extension = Path.extname(name || '').replace('.', '')
  return extension ? extension.toUpperCase() : DEFAULT_FILE_TYPE
}

const buildReportRows = (reports, schemeName) => {
  return [...reports]
    .sort((a, b) => new Date(b.date) - new Date(a.date))
    .map((report) => ({
      date: formatReportDate(report.date),
      fileType: getFileType(report.name),
      fileSize: formatFileSize(report.contentLength),
      prepareHref: `${STATEMENT_PATHS.STATUS_REPORT_DOWNLOAD_PREPARE}?file-name=${encodeURIComponent(report.name)}&scheme=${encodeURIComponent(schemeName)}`
    }))
}

const getStatusReportResults = async (type) => {
  const schemeName = getStatusReportSchemeName(type)
  const reports = await getReportsByYearAndType(null, type)

  return {
    reportTitle: `${schemeName} statement status reports`,
    schemeName,
    reportRows: buildReportRows(reports, schemeName)
  }
}

module.exports = {
  STATUS_REPORT_TYPES,
  formatFileSize,
  getFileType,
  getStatusReportResults,
  getStatusReportTypeItems
}
