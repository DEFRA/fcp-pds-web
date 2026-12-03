require('log-timestamp')
const { setup } = require('./insights')
const { createServer } = require('./server')

const init = async () => {
  const server = await createServer()
  await server.start()
  console.log('Server running on %s', server.info.uri)
}

setup()

init().catch((err) => {
  console.log(err)
  process.exit(1)
})
