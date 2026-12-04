const fs = require('node:fs')
const { randomUUID } = require('node:crypto')
const { setLoadingStatus } = require('../helpers/set-loading-status')
const { HOLDS_VIEWS } = require('../constants/views')
const { handleFileError } = require('./handle-file-error')
const { processHoldData } = require('./process-hold-data')
const { processUpload } = require('./process-upload')

const getValidationMessage = (errors) => errors._original?.frn
  ? `There was a problem validating your uploaded data. The FRN, "${errors._original.frn}" is invalid. Please check your file and try again.`
  : `There was a problem validating your uploaded data: ${errors.details.map(detail => detail.message).join(', ')}. Please check your file and try again.`

const handleBulkHold = async (request, h) => {
  try {
    const jobId = randomUUID()
    const fileContent = fs.readFileSync(request.payload.file.path, 'utf8')
    const type = request.payload.type
    if (!fileContent) {
      return await handleFileError(h)
    }

    await setLoadingStatus(request, jobId, { status: 'processing' })

    processHoldData(fileContent)
      .then(async ({ uploadData, errors }) => {
        if (errors) {
          if (errors instanceof Error && errors.name === 'ValidationError') {
            console.warn(`Validation error for job ${jobId}:`, errors)
            return setLoadingStatus(request, jobId, {
              status: 'failed',
              message: getValidationMessage(errors)
            })
          }
          console.error(`Errors processing hold data for job ${jobId}:`, errors)
          return setLoadingStatus(request, jobId, {
            status: 'failed',
            message: `An error occurred while processing the data: ${errors.details.map(detail => detail.message).join(', ')}`
          })
        }
        return processUpload(request, jobId, uploadData)
      })
      .catch((err) => {
        console.error(`Error processing bulk holds ${jobId}:`, err)
        return setLoadingStatus(request, jobId, {
          status: 'failed',
          message: `An error occurred while processing the data: ${err.message}`
        })
      })

    return h.view(HOLDS_VIEWS.LOADING, { jobId, type })
  } catch (err) {
    console.error('Unexpected error in handleBulkHold:', err)
    return handleFileError(h)
  }
}

module.exports = {
  handleBulkHold
}
