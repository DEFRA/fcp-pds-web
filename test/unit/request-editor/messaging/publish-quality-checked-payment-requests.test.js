jest.mock('../../../../app/request-editor/payment-request')
const { updatePaymentRequestReleased } = require('../../../../app/request-editor/payment-request')

jest.mock('../../../../app/request-editor/quality-check')
const { getQualityCheckedPaymentRequests } = require('../../../../app/request-editor/quality-check')

jest.mock('../../../../app/request-editor/ledger')
const { attachDebtToManualLedger } = require('../../../../app/request-editor/ledger')

const {
  publishQualityCheckedPaymentRequests,
  publishPaymentRequest
} = require('../../../../app/request-editor/messaging/publish-quality-checked-payment-request')

describe('Publish quality checked payment requests', () => {
  let qualityCheckedPaymentRequests
  let qualityCheckSender
  let paymentRequest
  let message

  beforeEach(async () => {
    paymentRequest = {
      paymentRequestId: 1,
      schemeId: 1,
      frn: 1234567890,
      agreementNumber: 'SIP00000000000001',
      contractNumber: 'Z0000001',
      released: undefined,
      categoryId: 2,
      netValue: 15000
    }

    qualityCheckedPaymentRequests = [{
      paymentRequest
    }]

    getQualityCheckedPaymentRequests.mockReturnValue(qualityCheckedPaymentRequests)
    attachDebtToManualLedger.mockResolvedValue()

    qualityCheckSender = { sendMessages: jest.fn() }

    message = {
      body: { paymentRequest },
      type: 'uk.gov.defra.ffc.pay.quality.check',
      source: 'fcp-pds-web'
    }
  })

  afterEach(() => {
    jest.clearAllMocks()
  })

  test('calls internal loop function', async () => {
    await publishQualityCheckedPaymentRequests(qualityCheckSender)
    expect(updatePaymentRequestReleased).toHaveBeenCalledTimes(1)
    expect(updatePaymentRequestReleased).toHaveBeenCalledWith(qualityCheckedPaymentRequests[0].paymentRequest.paymentRequestId)
  })

  test('error is caught and returned', async () => {
    getQualityCheckedPaymentRequests.mockImplementation(() => {
      throw new Error()
    })

    await publishQualityCheckedPaymentRequests(qualityCheckSender)
    expect(updatePaymentRequestReleased).not.toHaveBeenCalled()
  })

  test('completes valid message', async () => {
    await publishPaymentRequest({ paymentRequest }, qualityCheckSender)
    expect(qualityCheckSender.sendMessages).toHaveBeenCalled()
    expect(qualityCheckSender.sendMessages).toHaveBeenCalledWith(message)
  })
})
