const api = require('../../api')
const { STATEMENT_PUBLISHER_POST } = require('../../constants/api-calls')

const sendRequestsLog = async (entry) => {
  return api.postStatementPublisher(STATEMENT_PUBLISHER_POST.REQUESTS, entry, null)
}

module.exports = {
  sendRequestsLog
}
