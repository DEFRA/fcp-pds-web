const { EventPublisher } = require('ffc-pay-event-publisher')
const messageConfig = require('../config/message')
const { PAYMENT_REQUEST_BLOCKED } = require('../constants/events')
const { SOURCE } = require('../constants/source')

const sendEnrichRequestBlockedEvent = async (paymentRequest) => {
  const event = {
    source: SOURCE,
    type: PAYMENT_REQUEST_BLOCKED,
    data: {
      message: 'Payment request does not have debt data to attach',
      ...paymentRequest
    }
  }
  const eventPublisher = new EventPublisher(messageConfig.eventsTopic)
  await eventPublisher.publishEvent(event)
}

module.exports = {
  sendEnrichRequestBlockedEvent
}
