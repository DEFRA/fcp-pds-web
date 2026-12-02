require('log-timestamp')
const { setup } = require('./insights')
const { createServer } = require('./server')
const { updateSchemesDatabase } = require('./update-schemes-database')
const messageConfig = require('./config/message')
const messaging = require('./request-editor/messaging')

const init = async () => {
  try {
    const server = await createServer()
    await server.start()
    console.log('Server running on %s', server.info.uri)
    await updateSchemesDatabase()
    if (messageConfig.processingActive) {
      await messaging.start()
    } else {
      console.info('Request Editor processing capabilities are currently not enabled in this environment')
    }
  } catch (err) {
    console.log(err)
    process.exit(1)
  }
}

setup()
init()
