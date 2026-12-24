jest.mock('../../../../app/event')
const { sendEnrichRequestBlockedEvent } = require('../../../../app/event')

jest.mock('../../../../app/request-editor/debt/check-debts')
const { checkDebts } = require('../../../../app/request-editor/debt/check-debts')

jest.mock('../../../../app/request-editor/debt/save-debt-data')
const { saveDebtData } = require('../../../../app/request-editor/debt/save-debt-data')

const { attachDebtInformationIfExists } = require('../../../../app/request-editor/debt/attach-debt-information-if-exists')

describe('attachDebtInformationIfExists', () => {
  let paymentRequest
  let transaction

  beforeEach(() => {
    jest.clearAllMocks()
    jest.spyOn(console, 'log').mockImplementation(() => { })

    paymentRequest = {
      paymentRequestId: 10,
      schemeId: 1,
      frn: 1234567890,
      agreementNumber: 'AG123',
      contractNumber: 'C123',
      value: 5000
    }
    transaction = { id: 'transaction' }
  })

  afterEach(() => {
    console.log.mockRestore()
  })

  test('should call checkDebts with payment request values and transaction', async () => {
    checkDebts.mockResolvedValue(undefined)

    await attachDebtInformationIfExists(paymentRequest, transaction)

    expect(checkDebts).toHaveBeenCalledTimes(1)
    expect(checkDebts).toHaveBeenCalledWith(
      paymentRequest.schemeId,
      paymentRequest.frn,
      paymentRequest.agreementNumber,
      paymentRequest.contractNumber,
      paymentRequest.value,
      transaction
    )
  })

  describe('when debt data is found', () => {
    test('should set paymentRequestId and save dataValues when present', async () => {
      const foundDebtData = {
        dataValues: { debtDataId: 1, frn: 1234567890 }
      }
      checkDebts.mockResolvedValue(foundDebtData)

      await attachDebtInformationIfExists(paymentRequest, transaction)

      expect(foundDebtData.paymentRequestId).toBe(paymentRequest.paymentRequestId)
      expect(saveDebtData).toHaveBeenCalledTimes(1)
      expect(saveDebtData).toHaveBeenCalledWith(foundDebtData.dataValues, transaction)
    })

    test('should save the found object itself when dataValues is not present', async () => {
      const foundDebtData = { debtDataId: 2, frn: 1234567890 }
      checkDebts.mockResolvedValue(foundDebtData)

      await attachDebtInformationIfExists(paymentRequest, transaction)

      expect(saveDebtData).toHaveBeenCalledWith(
        { debtDataId: 2, frn: 1234567890, paymentRequestId: 10 },
        transaction
      )
    })

    test('should not send enrich request blocked event', async () => {
      checkDebts.mockResolvedValue({ debtDataId: 1 })

      await attachDebtInformationIfExists(paymentRequest, transaction)

      expect(sendEnrichRequestBlockedEvent).not.toHaveBeenCalled()
    })

    test('should log "debt data updated"', async () => {
      checkDebts.mockResolvedValue({ debtDataId: 1 })

      await attachDebtInformationIfExists(paymentRequest, transaction)

      expect(console.log).toHaveBeenCalledWith('debt data updated')
    })

    test('should propagate errors from saveDebtData', async () => {
      checkDebts.mockResolvedValue({ debtDataId: 1 })
      saveDebtData.mockRejectedValue(new Error('save failed'))

      await expect(attachDebtInformationIfExists(paymentRequest, transaction))
        .rejects.toThrow('save failed')
    })
  })

  describe('when debt data is not found', () => {
    test.each([undefined, null])('should send blocked event when checkDebts returns %p', async (result) => {
      checkDebts.mockResolvedValue(result)

      await attachDebtInformationIfExists(paymentRequest, transaction)

      expect(sendEnrichRequestBlockedEvent).toHaveBeenCalledTimes(1)
      expect(sendEnrichRequestBlockedEvent).toHaveBeenCalledWith({ ...paymentRequest })
    })

    test('should not save debt data', async () => {
      checkDebts.mockResolvedValue(undefined)

      await attachDebtInformationIfExists(paymentRequest, transaction)

      expect(saveDebtData).not.toHaveBeenCalled()
    })

    test('should log "no debt data found"', async () => {
      checkDebts.mockResolvedValue(undefined)

      await attachDebtInformationIfExists(paymentRequest, transaction)

      expect(console.log).toHaveBeenCalledWith('no debt data found')
    })

    test('should propagate errors from sendEnrichRequestBlockedEvent', async () => {
      checkDebts.mockResolvedValue(undefined)
      sendEnrichRequestBlockedEvent.mockRejectedValue(new Error('event failed'))

      await expect(attachDebtInformationIfExists(paymentRequest, transaction))
        .rejects.toThrow('event failed')
    })
  })

  test('should propagate errors from checkDebts', async () => {
    checkDebts.mockRejectedValue(new Error('check failed'))

    await expect(attachDebtInformationIfExists(paymentRequest, transaction))
      .rejects.toThrow('check failed')

    expect(saveDebtData).not.toHaveBeenCalled()
    expect(sendEnrichRequestBlockedEvent).not.toHaveBeenCalled()
  })
})
