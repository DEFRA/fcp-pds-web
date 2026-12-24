const mockPublishEvent = jest.fn()

const MockEventPublisher = jest.fn().mockImplementation(() => {
  return {
    publishEvent: mockPublishEvent
  }
})

jest.mock('ffc-pay-event-publisher', () => {
  return {
    EventPublisher: MockEventPublisher
  }
})

jest.mock('../../../app/config/message')
const messageConfig = require('../../../app/config/message')

jest.mock('node:crypto')
const { randomUUID } = require('node:crypto')

const { SOURCE } = require('../../../app/constants/source')
const { PAYMENT_REQUEST_ENRICHED } = require('../../../app/constants/events')

const { sendEnrichRequestEvent } = require('../../../app/event/send-enrich-request-event')

let paymentRequest
let user

describe('send enrich request event for payment request requiring debt data', () => {
  beforeEach(async () => {
    randomUUID.mockImplementation(() => { '70cb0f07-e0cf-449c-86e8-0344f2c6cc6c' })

    messageConfig.eventsTopic = 'v2-events'

    paymentRequest = {
      paymentRequestId: 1
    }

    user = 'user1'
  })

  afterEach(async () => {
    jest.clearAllMocks()
  })

  test('should send event to V2 topic', async () => {
    await sendEnrichRequestEvent(paymentRequest, user)
    expect(MockEventPublisher.mock.calls[0][0]).toBe(messageConfig.eventsTopic)
  })

  test('should raise an event with source', async () => {
    await sendEnrichRequestEvent(paymentRequest, user)
    expect(mockPublishEvent.mock.calls[0][0].source).toBe(SOURCE)
  })

  test('should raise an event with event type', async () => {
    await sendEnrichRequestEvent(paymentRequest, user)
    expect(mockPublishEvent.mock.calls[0][0].type).toBe(PAYMENT_REQUEST_ENRICHED)
  })

  test('should include attachedBy in the event data', async () => {
    await sendEnrichRequestEvent(paymentRequest, user)
    expect(mockPublishEvent.mock.calls[0][0].data.attachedBy).toBe(user)
  })

  test('should include paymentRequestId in the event data', async () => {
    await sendEnrichRequestEvent(paymentRequest, user)
    expect(mockPublishEvent.mock.calls[0][0].data.paymentRequestId).toBe(paymentRequest.paymentRequestId)
  })
})
