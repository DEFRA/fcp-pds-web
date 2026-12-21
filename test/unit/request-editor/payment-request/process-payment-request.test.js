jest.mock('../../../../app/database', () => ({
  transaction: jest.fn()
}))

jest.mock('../../../../app/request-editor/payment-request/get-existing-payment-request', () => ({
  getExistingPaymentRequest: jest.fn()
}))

jest.mock('../../../../app/request-editor/payment-request/save-payment-request', () => ({
  savePaymentRequest: jest.fn()
}))

jest.mock('../../../../app/request-editor/payment-request/save-invoice-lines', () => ({
  saveInvoiceLines: jest.fn()
}))

jest.mock('../../../../app/request-editor/quality-check', () => ({
  updateQualityCheck: jest.fn()
}))

jest.mock('../../../../app/request-editor/debt/attach-debt-information-if-exists', () => ({
  attachDebtInformationIfExists: jest.fn()
}))

const db = require('../../../../app/database')
const { getExistingPaymentRequest } = require('../../../../app/request-editor/payment-request/get-existing-payment-request')
const { savePaymentRequest } = require('../../../../app/request-editor/payment-request/save-payment-request')
const { saveInvoiceLines } = require('../../../../app/request-editor/payment-request/save-invoice-lines')
const { updateQualityCheck } = require('../../../../app/request-editor/quality-check')
const { attachDebtInformationIfExists } = require('../../../../app/request-editor/debt/attach-debt-information-if-exists')
const { processPaymentRequest } = require('../../../../app/request-editor/payment-request/process-payment-request')

describe('processPaymentRequest', () => {
  let transaction
  let paymentRequest

  beforeEach(() => {
    jest.clearAllMocks()
    jest.spyOn(console, 'info').mockImplementation(() => {})

    transaction = {
      commit: jest.fn().mockResolvedValue(),
      rollback: jest.fn().mockResolvedValue()
    }
    db.transaction.mockResolvedValue(transaction)

    getExistingPaymentRequest.mockResolvedValue(undefined)
    savePaymentRequest.mockResolvedValue({ paymentRequestId: 123 })
    saveInvoiceLines.mockResolvedValue()
    updateQualityCheck.mockResolvedValue()
    attachDebtInformationIfExists.mockResolvedValue()

    paymentRequest = {
      paymentRequestId: 999,
      schemeId: 1,
      sourceSystem: 'SFIP',
      invoiceNumber: 'S00000001SFIP000001V001',
      referenceId: 'ref-1',
      frn: 1234567890,
      agreementNumber: 'SIP00000000000001',
      value: 15000,
      invoiceLines: [
        { description: 'G00 - Gross value of claim', value: 25000 },
        { description: 'P02 - Over declaration penalty', value: -10000 }
      ]
    }
  })

  afterEach(() => {
    console.info.mockRestore()
  })

  describe('when the payment request is new', () => {
    test('starts a transaction', async () => {
      await processPaymentRequest(paymentRequest)

      expect(db.transaction).toHaveBeenCalledTimes(1)
    })

    test('checks for an existing request using invoice number, reference id, category 1 and the transaction', async () => {
      await processPaymentRequest(paymentRequest)

      expect(getExistingPaymentRequest).toHaveBeenCalledWith(
        'S00000001SFIP000001V001',
        'ref-1',
        1,
        transaction
      )
    })

    test('sets categoryId to 1 on the saved payment request', async () => {
      await processPaymentRequest(paymentRequest)

      expect(savePaymentRequest).toHaveBeenCalledTimes(1)
      expect(savePaymentRequest.mock.calls[0][0].categoryId).toBe(1)
    })

    test('removes the incoming paymentRequestId before saving', async () => {
      savePaymentRequest.mockImplementation(async (request) => {
        expect(request).not.toHaveProperty('paymentRequestId')
        return { paymentRequestId: 123 }
      })

      await processPaymentRequest(paymentRequest)

      expect(savePaymentRequest).toHaveBeenCalledTimes(1)
    })

    test('assigns the new paymentRequestId to the payment request', async () => {
      await processPaymentRequest(paymentRequest)

      expect(paymentRequest.paymentRequestId).toBe(123)
    })

    test('saves invoice lines with the new paymentRequestId', async () => {
      await processPaymentRequest(paymentRequest)

      expect(saveInvoiceLines).toHaveBeenCalledWith(paymentRequest.invoiceLines, 123)
    })

    test('updates the quality check with the new paymentRequestId', async () => {
      await processPaymentRequest(paymentRequest)

      expect(updateQualityCheck).toHaveBeenCalledWith(123)
    })

    test('attaches debt information using the transaction', async () => {
      await processPaymentRequest(paymentRequest)

      expect(attachDebtInformationIfExists).toHaveBeenCalledWith(paymentRequest, transaction)
    })

    test('commits the transaction and does not roll back', async () => {
      await processPaymentRequest(paymentRequest)

      expect(transaction.commit).toHaveBeenCalledTimes(1)
      expect(transaction.rollback).not.toHaveBeenCalled()
    })

    test('calls dependencies in order', async () => {
      const order = []
      getExistingPaymentRequest.mockImplementation(async () => { order.push('existing') })
      savePaymentRequest.mockImplementation(async () => { order.push('save'); return { paymentRequestId: 123 } })
      saveInvoiceLines.mockImplementation(async () => { order.push('lines') })
      updateQualityCheck.mockImplementation(async () => { order.push('quality') })
      attachDebtInformationIfExists.mockImplementation(async () => { order.push('debt') })
      transaction.commit.mockImplementation(async () => { order.push('commit') })

      await processPaymentRequest(paymentRequest)

      expect(order).toEqual(['existing', 'save', 'lines', 'quality', 'debt', 'commit'])
    })
  })

  describe('when the payment request is a duplicate', () => {
    beforeEach(() => {
      getExistingPaymentRequest.mockResolvedValue({ paymentRequestId: 1 })
    })

    test('rolls back the transaction without committing', async () => {
      await processPaymentRequest(paymentRequest)

      expect(transaction.rollback).toHaveBeenCalledTimes(1)
      expect(transaction.commit).not.toHaveBeenCalled()
    })

    test('logs that the duplicate is being skipped', async () => {
      await processPaymentRequest(paymentRequest)

      expect(console.info).toHaveBeenCalledWith(
        'Duplicate payment request received, skipping S00000001SFIP000001V001'
      )
    })

    test('does not save or process anything', async () => {
      await processPaymentRequest(paymentRequest)

      expect(savePaymentRequest).not.toHaveBeenCalled()
      expect(saveInvoiceLines).not.toHaveBeenCalled()
      expect(updateQualityCheck).not.toHaveBeenCalled()
      expect(attachDebtInformationIfExists).not.toHaveBeenCalled()
    })

    test('does not modify the payment request', async () => {
      await processPaymentRequest(paymentRequest)

      expect(paymentRequest.paymentRequestId).toBe(999)
      expect(paymentRequest).not.toHaveProperty('categoryId')
    })
  })

  describe('error handling', () => {
    test.each([
      ['getExistingPaymentRequest', () => getExistingPaymentRequest],
      ['savePaymentRequest', () => savePaymentRequest],
      ['saveInvoiceLines', () => saveInvoiceLines],
      ['updateQualityCheck', () => updateQualityCheck],
      ['attachDebtInformationIfExists', () => attachDebtInformationIfExists]
    ])('rolls back and rethrows when %s fails', async (_name, getMock) => {
      const error = new Error('Dependency failed')
      getMock().mockRejectedValue(error)

      await expect(processPaymentRequest(paymentRequest)).rejects.toThrow(error.message)

      expect(transaction.rollback).toHaveBeenCalledTimes(1)
      expect(transaction.commit).not.toHaveBeenCalled()
    })

    test('does not run later steps when saving the payment request fails', async () => {
      savePaymentRequest.mockRejectedValue(new Error('Save failed'))

      await expect(processPaymentRequest(paymentRequest)).rejects.toThrow('Save failed')

      expect(saveInvoiceLines).not.toHaveBeenCalled()
      expect(updateQualityCheck).not.toHaveBeenCalled()
      expect(attachDebtInformationIfExists).not.toHaveBeenCalled()
    })

    test('rolls back and rethrows when commit fails', async () => {
      const error = new Error('Commit failed')
      transaction.commit.mockRejectedValue(error)

      await expect(processPaymentRequest(paymentRequest)).rejects.toThrow(error.message)

      expect(transaction.rollback).toHaveBeenCalledTimes(1)
    })

    test('rejects when the payment request is empty', async () => {
      getExistingPaymentRequest.mockRejectedValue(new Error('Invalid payment request'))

      await expect(processPaymentRequest({})).rejects.toThrow('Invalid payment request')

      expect(transaction.rollback).toHaveBeenCalledTimes(1)
    })

    test('rejects when the transaction cannot be created', async () => {
      db.transaction.mockRejectedValue(new Error('Transaction failed'))

      await expect(processPaymentRequest(paymentRequest)).rejects.toThrow('Transaction failed')

      expect(getExistingPaymentRequest).not.toHaveBeenCalled()
    })
  })
})
