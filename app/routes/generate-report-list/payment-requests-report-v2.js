const GENERATE_REPORT_LIST = require('../../constants/generate-report-list')
const REPORT_TYPES = require('../../constants/report-types')
const GENERATE_REPORT_VIEWS = require('../../constants/generate-report-views')

const {
  applicationAdmin,
  reportViewer
} = require('../../auth/permissions')

const { addDetailsToFilename } = require('../../helpers/add-details-to-filename')
const { createDownloadRoute } = require('../../helpers/report-route-generator')
const { generateReportHandler } = require('../../helpers/generate-report-handler')
const { getView } = require('../../helpers/get-view')

const standardReportSchema = require('../schemas/reports/standard-report-schema')

const { storageConfig } = require('../../config')

const AUTH_SCOPE = {
  scope: [applicationAdmin, reportViewer]
}

module.exports = [
  {
    method: 'GET',
    path: GENERATE_REPORT_LIST.PAYMENT_REQUESTS_V2,
    options: {
      auth: AUTH_SCOPE,
      handler: async (request, h) => {
        const noResults = request.query.noResults === 'true'

        return getView(
          GENERATE_REPORT_VIEWS.PAYMENT_REQUESTS_V2,
          h,
          { noResults }
        )
      }
    }
  },
  createDownloadRoute(
    GENERATE_REPORT_LIST.PAYMENT_REQUESTS_V2_DOWNLOAD,
    GENERATE_REPORT_VIEWS.PAYMENT_REQUESTS_V2,
    standardReportSchema,
    generateReportHandler(
      REPORT_TYPES.PAYMENT_REQUEST_STATUSES,
      (payload) =>
        addDetailsToFilename(
          storageConfig.paymentRequestsReportName,
          payload
        ),
      {
        reportTitle: 'Generate payment request statuses report',
        reportUrl: GENERATE_REPORT_LIST.PAYMENT_REQUESTS_V2,
        loadingView: 'report-loading/report-loading',
        reportsUrl: '/download-report-list'
      }
    )
  )
]
