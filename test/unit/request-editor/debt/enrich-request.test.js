jest.mock('../../../../app/helpers', () => ({
  formatDate: jest.fn()
}))
const { formatDate } = require('../../../../app/helpers')

jest.mock('../../../../app/request-editor/payment-request', () => ({
  updatePaymentRequestCategory: jest.fn()
}))
const { updatePaymentRequestCategory } = require('../../../../app/request-editor/payment-request')

jest.mock('../../../../app/request-editor/debt/save-debt', () => ({
  saveDebt: jest.fn()
}))
const { saveDebt } = require('../../../../app/request-editor/debt/save-debt')

jest.mock('../../../../app/request-editor/quality-check/update-quality-check-status', () => ({
  updateQualityCheckStatus: jest.fn()
}))
const { updateQualityCheckStatus } = require('../../../../app/request-editor/quality-check/update-quality-check-status')

jest.mock('../../../../app/event/send-enrich-request-event', () => ({
  sendEnrichRequestEvent: jest.fn()
}))
const { sendEnrichRequestEvent } = require('../../../../app/event/send-enrich-request-event')

jest.mock('../../../../app/request-editor/ledger/check-awaiting-manual-ledger-debt-data', () => ({
  checkAwaitingManualLedgerDebtData: jest.fn()
}))
const { checkAwaitingManualLedgerDebtData } = require('../../../../app/request-editor/ledger/check-awaiting-manual-ledger-debt-data')

const { LEDGER_CHECK, LEDGER_ENRICHMENT } = require('../../../../app/constants/request-editor/categories')
const { PENDING, PASSED } = require('../../../../app/constants/request-editor/statuses')

const { enrichRequest } = require('../../../../app/request-editor/debt/enrich-request')

describe('enrichRequest', () => {
  let user
  let payload
  let paymentRequest

  beforeEach(() => {
    jest.resetAllMocks()

    user = { userId: 99, username: 'test.user' }
    payload = {
      'payment-request-id': '10',
      'debt-type': 'admin',
      day: '1',
      month: '2',
      year: '2024'
    }
    paymentRequest = {
      categoryId: 999,
      schemeId: 1,
      frn: 1234567890,
      agreementNumber: 'AG123',
      netValue: 5000,
      value: 7000
    }

    formatDate.mockImplementation(value => `f${value}`)
    updatePaymentRequestCategory.mockResolvedValue(undefined)
    updateQualityCheckStatus.mockResolvedValue(undefined)
    saveDebt.mockResolvedValue(undefined)
    sendEnrichRequestEvent.mockResolvedValue(undefined)
    checkAwaitingManualLedgerDebtData.mockResolvedValue(false)
  })

  describe('saving debt', () => {
    test('should save debt with expected fields', async () => {
      await enrichRequest(user, payload, paymentRequest)

      expect(saveDebt).toHaveBeenCalledTimes(1)
      expect(saveDebt).toHaveBeenCalledWith(expect.objectContaining({
        paymentRequestId: 10,
        schemeId: 1,
        frn: 1234567890,
        reference: 'AG123',
        netValue: 5000,
        debtType: 'admin',
        createdBy: 'test.user',
        createdById: 99
      }))
    })

    test('should parse paymentRequestId to an integer', async () => {
      payload['payment-request-id'] = '42'

      await enrichRequest(user, payload, paymentRequest)

      expect(saveDebt.mock.calls[0][0].paymentRequestId).toBe(42)
    })

    test('should format recovery date using formatDate for day and month', async () => {
      await enrichRequest(user, payload, paymentRequest)

      expect(formatDate).toHaveBeenCalledWith('1')
      expect(formatDate).toHaveBeenCalledWith('2')
      expect(saveDebt.mock.calls[0][0].recoveryDate).toBe('f1/f2/2024')
    })

    test('should set createdDate to a Date', async () => {
      await enrichRequest(user, payload, paymentRequest)

      expect(saveDebt.mock.calls[0][0].createdDate).toBeInstanceOf(Date)
    })

    test('should use netValue when present', async () => {
      await enrichRequest(user, payload, paymentRequest)

      expect(saveDebt.mock.calls[0][0].netValue).toBe(5000)
    })

    test('should fall back to value when netValue is null or undefined', async () => {
      paymentRequest.netValue = undefined
      await enrichRequest(user, payload, paymentRequest)
      expect(saveDebt.mock.calls[0][0].netValue).toBe(7000)

      saveDebt.mockClear()
      paymentRequest.netValue = null
      await enrichRequest(user, payload, paymentRequest)
      expect(saveDebt.mock.calls[0][0].netValue).toBe(7000)
    })

    test('should keep a netValue of 0 rather than falling back to value', async () => {
      paymentRequest.netValue = 0

      await enrichRequest(user, payload, paymentRequest)

      expect(saveDebt.mock.calls[0][0].netValue).toBe(0)
    })
  })

  describe('when category is ledger enrichment', () => {
    beforeEach(() => {
      paymentRequest.categoryId = LEDGER_ENRICHMENT
    })

    test('should update category to ledger check and status to pending before saving debt', async () => {
      await enrichRequest(user, payload, paymentRequest)

      expect(updatePaymentRequestCategory).toHaveBeenCalledWith(10, LEDGER_CHECK)
      expect(updateQualityCheckStatus).toHaveBeenCalledWith(10, PENDING)

      const categoryOrder = updatePaymentRequestCategory.mock.invocationCallOrder[0]
      const saveOrder = saveDebt.mock.invocationCallOrder[0]
      expect(categoryOrder).toBeLessThan(saveOrder)
    })
  })

  describe('when category is not ledger enrichment', () => {
    test('should not update category before saving debt', async () => {
      await enrichRequest(user, payload, paymentRequest)

      expect(updatePaymentRequestCategory).not.toHaveBeenCalled()
    })
  })

  describe('when awaiting manual ledger debt data', () => {
    beforeEach(() => {
      checkAwaitingManualLedgerDebtData.mockResolvedValue(true)
    })

    test('should check using the parsed paymentRequestId', async () => {
      await enrichRequest(user, payload, paymentRequest)

      expect(checkAwaitingManualLedgerDebtData).toHaveBeenCalledWith(10)
    })

    test('should update category to ledger check and status to passed', async () => {
      await enrichRequest(user, payload, paymentRequest)

      expect(updatePaymentRequestCategory).toHaveBeenCalledWith(10, LEDGER_CHECK)
      expect(updateQualityCheckStatus).toHaveBeenCalledWith(10, PASSED)
    })

    test('should not send the enrich request event', async () => {
      await enrichRequest(user, payload, paymentRequest)

      expect(sendEnrichRequestEvent).not.toHaveBeenCalled()
    })

    test('should not set status to pending', async () => {
      await enrichRequest(user, payload, paymentRequest)

      expect(updateQualityCheckStatus).not.toHaveBeenCalledWith(10, PENDING)
    })
  })

  describe('when not awaiting manual ledger debt data', () => {
    test('should set status to pending and send the enrich request event', async () => {
      await enrichRequest(user, payload, paymentRequest)

      expect(updateQualityCheckStatus).toHaveBeenCalledWith(10, PENDING)
      expect(sendEnrichRequestEvent).toHaveBeenCalledTimes(1)
      expect(sendEnrichRequestEvent).toHaveBeenCalledWith(paymentRequest, user)
    })

    test('should not update category or set status to passed', async () => {
      await enrichRequest(user, payload, paymentRequest)

      expect(updatePaymentRequestCategory).not.toHaveBeenCalled()
      expect(updateQualityCheckStatus).not.toHaveBeenCalledWith(10, PASSED)
    })

    test('should set status before sending the event', async () => {
      await enrichRequest(user, payload, paymentRequest)

      const statusOrder = updateQualityCheckStatus.mock.invocationCallOrder[0]
      const eventOrder = sendEnrichRequestEvent.mock.invocationCallOrder[0]
      expect(statusOrder).toBeLessThan(eventOrder)
    })
  })

  describe('ledger enrichment and not awaiting manual ledger debt data', () => {
    test('should set status to pending twice and update category once', async () => {
      paymentRequest.categoryId = LEDGER_ENRICHMENT

      await enrichRequest(user, payload, paymentRequest)

      expect(updatePaymentRequestCategory).toHaveBeenCalledTimes(1)
      expect(updateQualityCheckStatus).toHaveBeenCalledTimes(2)
      expect(updateQualityCheckStatus).toHaveBeenNthCalledWith(1, 10, PENDING)
      expect(updateQualityCheckStatus).toHaveBeenNthCalledWith(2, 10, PENDING)
    })
  })

  describe('error handling', () => {
    test('should propagate errors from saveDebt and stop processing', async () => {
      saveDebt.mockRejectedValue(new Error('save failed'))

      await expect(enrichRequest(user, payload, paymentRequest)).rejects.toThrow('save failed')

      expect(checkAwaitingManualLedgerDebtData).not.toHaveBeenCalled()
      expect(sendEnrichRequestEvent).not.toHaveBeenCalled()
    })

    test('should propagate errors from updatePaymentRequestCategory and not save debt', async () => {
      paymentRequest.categoryId = LEDGER_ENRICHMENT
      updatePaymentRequestCategory.mockRejectedValue(new Error('category failed'))

      await expect(enrichRequest(user, payload, paymentRequest)).rejects.toThrow('category failed')

      expect(saveDebt).not.toHaveBeenCalled()
    })

    test('should propagate errors from checkAwaitingManualLedgerDebtData', async () => {
      checkAwaitingManualLedgerDebtData.mockRejectedValue(new Error('check failed'))

      await expect(enrichRequest(user, payload, paymentRequest)).rejects.toThrow('check failed')

      expect(sendEnrichRequestEvent).not.toHaveBeenCalled()
    })

    test('should propagate errors from sendEnrichRequestEvent', async () => {
      sendEnrichRequestEvent.mockRejectedValue(new Error('event failed'))

      await expect(enrichRequest(user, payload, paymentRequest)).rejects.toThrow('event failed')
    })
  })
})
