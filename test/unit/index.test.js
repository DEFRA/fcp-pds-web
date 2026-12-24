const { createKnexMock } = require('../helpers/mock-knex')

const mockDb = createKnexMock([])

jest.mock('../../app/database', () => ({
  client: mockDb.knex,
  transaction: mockDb.transaction,
  close: mockDb.close,
  ...mockDb.tables
}))

jest.mock('../../app/request-editor/messaging/service-bus')
jest.mock('../../app/config', () => ({
  debtSubscription: { host: 'namespace', address: 'debt-subscription', type: 'subscription' },
  manualLedgerSubscription: { address: 'manual-ledger-subscription', type: 'subscription' },
  retentionSubscription: { address: 'retention-subscription', type: 'subscription' },
  qcTopic: { address: 'quality-check-topic' },
  debtResponseTopic: { address: 'debt-response-topic' },
  publishPollingInterval: 10000,
  authConfig: {
    enabled: false
  }
}))
jest.useFakeTimers()

const {
  createServiceBusClient,
  createReceiver,
  subscribeReceiver,
  closeSenders
} = require('../../app/request-editor/messaging/service-bus')
const messageService = require('../../app/request-editor/messaging')

describe('messaging', () => {
  let mockClient
  let mockReceiver
  let mockSender
  let infoSpy

  beforeEach(() => {
    jest.clearAllMocks()
    infoSpy = jest.spyOn(console, 'info').mockImplementation(() => { })
    mockReceiver = { subscribe: jest.fn() }
    mockSender = { sendMessages: jest.fn() }
    mockClient = {
      createSender: jest.fn().mockReturnValue(mockSender),
      close: jest.fn().mockResolvedValue()
    }
    createServiceBusClient.mockReturnValue(mockClient)
    createReceiver.mockReturnValue(mockReceiver)
    subscribeReceiver.mockReturnValue()
    closeSenders.mockResolvedValue()
  })

  afterEach(async () => {
    await messageService.stop()
    infoSpy.mockRestore()
  })

  test('starts', async () => {
    await messageService.start()
    expect(createServiceBusClient).toHaveBeenCalledTimes(1)
    expect(createReceiver).toHaveBeenCalledTimes(3)
    expect(subscribeReceiver).toHaveBeenCalledTimes(3)
    expect(mockClient.createSender).toHaveBeenNthCalledWith(1, 'quality-check-topic')
    expect(mockClient.createSender).toHaveBeenNthCalledWith(2, 'debt-response-topic')
  })

  test('logs when ready to receive messages', async () => {
    await messageService.start()
    expect(infoSpy).toHaveBeenCalledWith('Ready to receive messages')
  })

  test('stops closes senders and client', async () => {
    await messageService.start()
    await messageService.stop()
    expect(closeSenders).toHaveBeenCalledTimes(1)
    expect(mockClient.close).toHaveBeenCalledTimes(1)
  })
})
