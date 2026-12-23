const { postProcessing } = require('../api')
const { setLoadingStatus } = require('../helpers/set-loading-status')
const { PROCESSING_POST } = require('../constants/api-calls')

const processUpload = async (request, jobId, uploadData) => {
  const endpoint = request.payload.type === 'remove' ? PROCESSING_POST.BULK_REMOVE_HOLDS : PROCESSING_POST.BULK_ADD_HOLDS
  const payload = {
    data: uploadData,
    holdCategoryId: request.payload.holdCategoryId
  }

  await postProcessing(endpoint, payload, null)
  return setLoadingStatus(request, jobId, { status: 'completed' })
}

module.exports = {
  processUpload
}
