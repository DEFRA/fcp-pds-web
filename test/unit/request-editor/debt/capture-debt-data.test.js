jest.mock('ffc-pay-schemes', () => ({
  getSchemeIdFromSchemeName: jest.fn(),
  getSchemeNames: jest.fn().mockReturnValue({}),
  getSchemeIds: jest.fn().mockReturnValue({})
}))
const { getSchemeIdFromSchemeName } = require('ffc-pay-schemes')

jest.mock('../../../../app/database', () => ({
  transaction: jest.fn()
}))
const db = require('../../../../app/database')

jest.mock('../../../../app/helpers', () => ({
  convertToPence: jest.fn(),
  convertDateToDDMMYYYY: jest.fn()
}))
const { convertToPence, convertDateToDDMMYYYY } = require('../../../../app/helpers')

jest.mock('../../../../app/request-editor/debt/save-debt-data')
const { saveDebtData } = require('../../../../app/request-editor/debt/save-debt-data')

jest.mock('../../../../app/request-editor/payment-request')
const { getPaymentRequest, updatePaymentRequestCategory } = require('../../../../app/request-editor/payment-request')

jest.mock('../../../../app/auth')
const { getUser } = require('../../../../app/auth')

jest.mock('../../../../app/request-editor/quality-check/update-quality-check-status')
const { updateQualityCheckStatus } = require('../../../../app/request-editor/quality-check/update-quality-check-status')

const { LEDGER_CHECK, LEDGER_ENRICHMENT } = require('../../../../app/constants/request-editor/categories')
const { PENDING } = require('../../../../app/constants/request-editor/statuses')

const { captureDebtData } = require('../../../../app/request-editor/debt/capture-debt-data')

describe('captureDebtData', () => {
  let request
  let transaction

  beforeEach(() => {
    jest.resetAllMocks()

    request = {
      payload: {
        scheme: 'SFI',
        frn: 1234567890,
        applicationIdentifier: 'APP123',
        net: '100.50',
        debtType: 'admin',
        'debt-discovered-day': '01',
        'debt-discovered-month': '02',
        'debt-discovered-year': '2024'
      }
    }
    transaction = {
      commit: jest.fn().mockResolvedValue(undefined),
      rollback: jest.fn().mockResolvedValue(undefined)
    }

    db.transaction = jest.fn().mockResolvedValue(transaction)
    convertToPence.mockReturnValue(10050)
    convertDateToDDMMYYYY.mockReturnValue('01/02/2024')
    getSchemeIdFromSchemeName.mockResolvedValue(1)
    getUser.mockReturnValue({ userId: 99, username: 'test.user' })
    getPaymentRequest.mockResolvedValue(undefined)
    saveDebtData.mockResolvedValue(undefined)
    updatePaymentRequestCategory.mockResolvedValue(undefined)
    updateQualityCheckStatus.mockResolvedValue(undefined)
  })

  describe('input conversion', () => {
    test('should convert net value to pence as a string', async () => {
      request.payload.net = 100.5

      await captureDebtData(request)

      expect(convertToPence).toHaveBeenCalledWith('100.5')
    })

    test('should get scheme id from scheme name', async () => {
      await captureDebtData(request)

      expect(getSchemeIdFromSchemeName).toHaveBeenCalledWith('SFI')
    })

    test('should convert discovered date parts in order day, month, year', async () => {
      await captureDebtData(request)

      expect(convertDateToDDMMYYYY).toHaveBeenCalledWith('01', '02', '2024')
    })

    test('should get user from request', async () => {
      await captureDebtData(request)

      expect(getUser).toHaveBeenCalledWith(request)
    })
  })

  describe('saving debt data', () => {
    test('should start a transaction', async () => {
      await captureDebtData(request)

      expect(db.transaction).toHaveBeenCalledTimes(1)
    })

    test('should look up the matching payment request', async () => {
      await captureDebtData(request)

      expect(getPaymentRequest).toHaveBeenCalledWith({
        schemeId: 1,
        frn: 1234567890,
        applicationIdentifier: 'APP123',
        netValue: 10050
      })
    })

    test('should save debt data with expected fields and the transaction', async () => {
      await captureDebtData(request)

      expect(saveDebtData).toHaveBeenCalledTimes(1)
      const [debtData, txn] = saveDebtData.mock.calls[0]
      expect(txn).toBe(transaction)
      expect(debtData).toMatchObject({
        schemeId: 1,
        frn: 1234567890,
        reference: 'APP123',
        netValue: 10050,
        debtType: 'admin',
        recoveryDate: '01/02/2024',
        createdBy: 'test.user',
        createdById: 99
      })
      expect(debtData.createdDate).toBeInstanceOf(Date)
    })

    test('should commit the transaction and not roll back', async () => {
      await captureDebtData(request)

      expect(transaction.commit).toHaveBeenCalledTimes(1)
      expect(transaction.rollback).not.toHaveBeenCalled()
    })
  })

  describe('when no matching payment request exists', () => {
    test('should save debt data with undefined paymentRequestId and attachedDate', async () => {
      await captureDebtData(request)

      const debtData = saveDebtData.mock.calls[0][0]
      expect(debtData.paymentRequestId).toBeUndefined()
      expect(debtData.attachedDate).toBeUndefined()
    })

    test('should not update category or quality check status', async () => {
      await captureDebtData(request)

      expect(updatePaymentRequestCategory).not.toHaveBeenCalled()
      expect(updateQualityCheckStatus).not.toHaveBeenCalled()
    })
  })

  describe('when a matching payment request exists', () => {
    test('should attach the paymentRequestId to the debt data', async () => {
      getPaymentRequest.mockResolvedValue({ paymentRequestId: 5, categoryId: LEDGER_CHECK })

      await captureDebtData(request)

      expect(saveDebtData.mock.calls[0][0].paymentRequestId).toBe(5)
    })

    test('should not update category or quality check when category is not ledger enrichment', async () => {
      getPaymentRequest.mockResolvedValue({ paymentRequestId: 5, categoryId: LEDGER_CHECK })

      await captureDebtData(request)

      expect(updatePaymentRequestCategory).not.toHaveBeenCalled()
      expect(updateQualityCheckStatus).not.toHaveBeenCalled()
    })

    test('should update category to ledger check and quality check status to pending when category is ledger enrichment', async () => {
      getPaymentRequest.mockResolvedValue({ paymentRequestId: 5, categoryId: LEDGER_ENRICHMENT })

      await captureDebtData(request)

      expect(updatePaymentRequestCategory).toHaveBeenCalledWith(5, LEDGER_CHECK)
      expect(updateQualityCheckStatus).toHaveBeenCalledWith(5, PENDING)
      expect(saveDebtData.mock.calls[0][0].paymentRequestId).toBe(5)
      expect(transaction.commit).toHaveBeenCalledTimes(1)
    })
  })

  describe('error handling', () => {
    test('should roll back and rethrow when saveDebtData fails', async () => {
      saveDebtData.mockRejectedValue(new Error('save failed'))

      await expect(captureDebtData(request)).rejects.toThrow('save failed')

      expect(transaction.rollback).toHaveBeenCalledTimes(1)
      expect(transaction.commit).not.toHaveBeenCalled()
    })

    test('should roll back and rethrow when getPaymentRequest fails', async () => {
      getPaymentRequest.mockRejectedValue(new Error('lookup failed'))

      await expect(captureDebtData(request)).rejects.toThrow('lookup failed')

      expect(transaction.rollback).toHaveBeenCalledTimes(1)
      expect(saveDebtData).not.toHaveBeenCalled()
    })

    test('should roll back and rethrow when updatePaymentRequestCategory fails', async () => {
      getPaymentRequest.mockResolvedValue({ paymentRequestId: 5, categoryId: LEDGER_ENRICHMENT })
      updatePaymentRequestCategory.mockRejectedValue(new Error('category failed'))

      await expect(captureDebtData(request)).rejects.toThrow('category failed')

      expect(updateQualityCheckStatus).not.toHaveBeenCalled()
      expect(saveDebtData).not.toHaveBeenCalled()
      expect(transaction.rollback).toHaveBeenCalledTimes(1)
    })

    test('should roll back and rethrow when updateQualityCheckStatus fails', async () => {
      getPaymentRequest.mockResolvedValue({ paymentRequestId: 5, categoryId: LEDGER_ENRICHMENT })
      updateQualityCheckStatus.mockRejectedValue(new Error('status failed'))

      await expect(captureDebtData(request)).rejects.toThrow('status failed')

      expect(saveDebtData).not.toHaveBeenCalled()
      expect(transaction.rollback).toHaveBeenCalledTimes(1)
    })

    test('should reject and not start a transaction when scheme lookup fails', async () => {
      getSchemeIdFromSchemeName.mockRejectedValue(new Error('scheme failed'))

      await expect(captureDebtData(request)).rejects.toThrow('scheme failed')

      expect(db.transaction).not.toHaveBeenCalled()
    })

    test('should reject and not start a transaction when getUser throws', async () => {
      getUser.mockImplementation(() => { throw new Error('user failed') })

      await expect(captureDebtData(request)).rejects.toThrow('user failed')

      expect(db.transaction).not.toHaveBeenCalled()
    })
  })
})
