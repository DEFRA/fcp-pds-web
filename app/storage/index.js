const {
  uploadManualPaymentFile,
  getMIReport,
  getSuppressedReport,
  getDataRequestFile
} = require('./pay-reports')

const {
  getValidReportYearsByType,
  getReportsByYearAndType,
  getStatusReport
} = require('./doc-reports')

const { getRetentionExtractDownloadStreamAndDeleteAfter } = require('./retention-extract')
const { getDocumentationDownload } = require('./documentation')

module.exports = {
  uploadManualPaymentFile,
  getMIReport,
  getSuppressedReport,
  getDataRequestFile,
  getValidReportYearsByType,
  getReportsByYearAndType,
  getStatusReport,
  getRetentionExtractDownloadStreamAndDeleteAfter,
  getDocumentationDownload
}
