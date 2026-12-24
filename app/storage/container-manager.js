const config = require('../config').storageConfig
const { getPayEventStoreContainerClient, getPayInjectionContainerClient, getDocContainerClient, getRetentionContainerClient } = require('./blob-service')

const DOC_SOURCE = 'doc'
const PAY_EVENT_STORE_SOURCE = 'pay-event-store'
const PAY_INJECTION_SOURCE = 'pay-injection'
const RETENTION_SOURCE = 'pds-data-retention'

const clientGetters = {
  [DOC_SOURCE]: getDocContainerClient,
  [PAY_EVENT_STORE_SOURCE]: getPayEventStoreContainerClient,
  [PAY_INJECTION_SOURCE]: getPayInjectionContainerClient,
  [RETENTION_SOURCE]: getRetentionContainerClient
}

const containers = {
  [config.manualPaymentsContainer]: { name: config.manualPaymentsContainer, source: PAY_INJECTION_SOURCE, client: null, initialised: false },
  [config.reportContainer]: { name: config.reportContainer, source: PAY_EVENT_STORE_SOURCE, client: null, initialised: false },
  [config.dataRequestContainer]: { name: config.dataRequestContainer, source: PAY_EVENT_STORE_SOURCE, client: null, initialised: false },
  [config.statementsContainer]: { name: config.statementsContainer, source: DOC_SOURCE, client: null, initialised: false },
  [config.retentionContainer]: { name: config.retentionContainer, source: RETENTION_SOURCE, client: null, initialised: false },
  [config.documentationContainer]: { name: config.documentationContainer, source: PAY_EVENT_STORE_SOURCE, client: null, initialised: false }
}

const getClient = async (container) => {
  const getter = clientGetters[container.source]
  if (!getter) {
    throw new Error(`No client getter found for source type "${container.source}"`)
  }
  return getter(container.name)
}

const initialiseContainer = async (key) => {
  const container = containers[key]
  if (!container) {
    throw new Error(`Unknown container key: ${key}`)
  }

  console.log(`Initialising container: '${container.name}' from source: '${container.source}'`)

  if (!container.initialised) {
    container.client = await getClient(container)
    container.initialised = true
  }
  console.log(`Container '${container.name}' initialised successfully`)

  return container.client
}

const getContainerClient = async (key) => {
  if (!containers[key]) {
    throw new Error(`Container key '${key}' not configured`)
  }

  return initialiseContainer(key)
}

module.exports = {
  getContainerClient
}
