const { applicationAdmin, reportViewer } = require('../auth/permissions')

const { downloadReportTypes } = require('../helpers/download-report-types')
const { generateReportTypes } = require('../helpers/generate-report-types')
const { getReportFileInfo } = require('../helpers/get-report-file-info')

const AUTH_SCOPE = {
  scope: [applicationAdmin, reportViewer]
}

module.exports = [{
  method: 'GET',
  path: '/download-report-list',
  options: {
    auth: AUTH_SCOPE,
    handler: async (_request, h) => {
      const reportTypes = downloadReportTypes()
      const generateTypes = generateReportTypes()

      return h.view('download-report-list', {
        reportTypes: Object.keys(reportTypes),
        reportTypesRoutes: reportTypes,
        generateReportTypes: Object.keys(generateTypes),
        generateReportTypesRoutes: generateTypes,
        fileInfo: getReportFileInfo(),
        totalReportTypes: Object.keys(reportTypes).length
      })
    }
  }
}]
