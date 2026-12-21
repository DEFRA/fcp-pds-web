jest.mock('../../../../app/request-editor/payment-request/save-payment-request', () => ({
  savePaymentRequest: jest.fn()
}))

jest.mock('../../../../app/request-editor/payment-request/save-invoice-lines', () => ({
  saveInvoiceLines: jest.fn()
}))

const { savePaymentRequest } = require('../../../../app/request-editor/payment-request/save-payment-request')
const { saveInvoiceLines } = require('../../../../app/request-editor/payment-request/save-invoice-lines')
const { savePaymentAndInvoiceLines } = require('../../../../app/request-editor/payment-request/save-payment-and-invoice-lines')

describe('savePaymentAndInvoiceLines', () => {
  let paymentRequest
  let categoryId
  let transaction

  beforeEach(() => {
    jest.clearAllMocks()

    categoryId = 1
    transaction = { id: 'transaction' }

    savePaymentRequest.mockResolvedValue({ paymentRequestId: 123 })
    saveInvoiceLines.mockResolvedValue()

    paymentRequest = {
      paymentRequestId: 999,
      sourceSystem: 'SFIP',
      invoiceNumber: 'S00000001SFIP000001V001',
      frn: 1234567890,
      agreementNumber: 'SIP00000000000001',
      value: 15000,
      invoiceLines: [
        {
          schemeCode: '80001',
          accountCode: 'SOS273',
          fundCode: 'DRD10',
          agreementNumber: 'SIP00000000000001',
          description: 'G00 - Gross value of claim',
          value: 25000
        }
      ]
    }
  })

  describe('saving the payment request', () => {
    test('removes the incoming paymentRequestId before saving', async () => {
      savePaymentRequest.mockImplementation(async (request) => {
        expect(request).not.toHaveProperty('paymentRequestId')
        return { paymentRequestId: 123 }
      })

      await savePaymentAndInvoiceLines(paymentRequest, categoryId, transaction)

      expect(savePaymentRequest).toHaveBeenCalledTimes(1)
    })

    test('sets the categoryId on the payment request', async () => {
      await savePaymentAndInvoiceLines(paymentRequest, 2, transaction)

      expect(savePaymentRequest.mock.calls[0][0].categoryId).toBe(2)
    })

    test('saves the payment request with the transaction', async () => {
      await savePaymentAndInvoiceLines(paymentRequest, categoryId, transaction)

      expect(savePaymentRequest).toHaveBeenCalledWith(paymentRequest, transaction)
    })

    test('passes an undefined transaction when none is provided', async () => {
      await savePaymentAndInvoiceLines(paymentRequest, categoryId)

      expect(savePaymentRequest).toHaveBeenCalledWith(paymentRequest, undefined)
    })
  })

  describe('saving the invoice lines', () => {
    test('saves invoice lines with the new paymentRequestId and transaction', async () => {
      await savePaymentAndInvoiceLines(paymentRequest, categoryId, transaction)

      expect(saveInvoiceLines).toHaveBeenCalledTimes(1)
      expect(saveInvoiceLines).toHaveBeenCalledWith(paymentRequest.invoiceLines, 123, transaction)
    })

    test('passes an undefined transaction when none is provided', async () => {
      await savePaymentAndInvoiceLines(paymentRequest, categoryId)

      expect(saveInvoiceLines).toHaveBeenCalledWith(paymentRequest.invoiceLines, 123, undefined)
    })

    test('saves the payment request before the invoice lines', async () => {
      const order = []
      savePaymentRequest.mockImplementation(async () => { order.push('request'); return { paymentRequestId: 123 } })
      saveInvoiceLines.mockImplementation(async () => { order.push('lines') })

      await savePaymentAndInvoiceLines(paymentRequest, categoryId, transaction)

      expect(order).toEqual(['request', 'lines'])
    })
  })

  describe('return value', () => {
    test('returns the new paymentRequestId', async () => {
      const result = await savePaymentAndInvoiceLines(paymentRequest, categoryId, transaction)

      expect(result).toBe(123)
    })
  })

  describe('error handling', () => {
    test('rethrows when saving the payment request fails', async () => {
      savePaymentRequest.mockRejectedValue(new Error('Save request failed'))

      await expect(savePaymentAndInvoiceLines(paymentRequest, categoryId, transaction)).rejects.toThrow('Save request failed')

      expect(saveInvoiceLines).not.toHaveBeenCalled()
    })

    test('rethrows when saving the invoice lines fails', async () => {
      saveInvoiceLines.mockRejectedValue(new Error('Save lines failed'))

      await expect(savePaymentAndInvoiceLines(paymentRequest, categoryId, transaction)).rejects.toThrow('Save lines failed')
    })

    test('rejects when the saved payment request is undefined', async () => {
      savePaymentRequest.mockResolvedValue(undefined)

      await expect(savePaymentAndInvoiceLines(paymentRequest, categoryId, transaction)).rejects.toThrow()

      expect(saveInvoiceLines).not.toHaveBeenCalled()
    })
  })
})
