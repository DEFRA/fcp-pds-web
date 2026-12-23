const { storageConfig } = require('../config')
const { getContainerClient } = require('./container-manager')

const getDocumentationDownload = async (blobName) => {
  const container = await getContainerClient(storageConfig.documentationContainer)
  return container.getBlockBlobClient(blobName).download()
}

module.exports = { getDocumentationDownload }
