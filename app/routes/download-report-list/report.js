const { getSuppressedReport } = require('../../storage/pay-reports')
const { getHolds } = require('../../holds')

const {
  applicationAdmin,
  reportViewer
} = require('../../auth/permissions')

const { formatDateFromString } = require('../../helpers/date-time-formatter')

const { storageConfig } = require('../../config')

const DOWNLOAD_REPORT_LIST = require('../../constants/download-report-list')

const { handleCSVResponse } = require('../../helpers/handle-csv-response')
const { handleStreamResponse } = require('../../helpers/handle-stream-response')

const AUTH_SCOPE = {
  scope: [applicationAdmin, reportViewer]
}

module.exports = [
  {
    method: 'GET',
    path: DOWNLOAD_REPORT_LIST.SUPPRESSED_PAYMENTS,
    options: {
      auth: AUTH_SCOPE,
      handler: async (_request, h) =>
        handleStreamResponse(
          getSuppressedReport,
          storageConfig.suppressedReportName,
          h
        )
    }
  },
  {
    method: 'GET',
    path: DOWNLOAD_REPORT_LIST.HOLDS,
    options: {
      auth: AUTH_SCOPE,
      handler: async (_request, h) => {
        try {
          const paymentHolds = await getHolds(undefined, undefined, false)

          if (!paymentHolds || paymentHolds.length === 0) {
            return h.view('hold-report-unavailable')
          }

          const paymentHoldsData = paymentHolds.map(hold => ({
            frn: hold.frn,
            scheme: hold.holdCategorySchemeName,
            marketingYear: hold.marketingYear ?? 'All',
            agreementNumber: hold.agreementNumber ?? 'All',
            contractNumber: hold.contractNumber ?? 'All',
            holdCategory: hold.holdCategoryName,
            dateAdded: formatDateFromString(hold.dateTimeAdded)
          }))

          return handleCSVResponse(
            paymentHoldsData,
            storageConfig.holdReportName
          )(h)
        } catch (error) {
          console.error('Holds report generation failed.', error)

          return h.view('hold-report-unavailable')
        }
      }
    }
  }
]
