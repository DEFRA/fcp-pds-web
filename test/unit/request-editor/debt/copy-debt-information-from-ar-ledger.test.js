jest.mock('../../../../app/request-editor/debt/save-debt-data', () => ({
  saveDebtData: jest.fn()
}))
const { saveDebtData } = require('../../../../app/request-editor/debt/save-debt-data')

const { copyDebtInformationFromARLedger } = require('../../../../app/request-editor/debt/copy-debt-information-from-ar-ledger')

describe('copyDebtInformationFromARLedger', () => {
  let arLedger

  beforeEach(() => {
    jest.resetAllMocks()
    saveDebtData.mockResolvedValue(undefined)

    arLedger = { paymentRequestId: 20 }
  })

  describe('when debt data is not provided', () => {
    test.each([undefined, null])('should not save when debtData is %p', async (debtData) => {
      await copyDebtInformationFromARLedger(debtData, arLedger)

      expect(saveDebtData).not.toHaveBeenCalled()
    })

    test('should resolve without error', async () => {
      await expect(copyDebtInformationFromARLedger(undefined, arLedger)).resolves.toBeUndefined()
    })
  })

  describe('when debt data has no paymentRequestId', () => {
    test.each([undefined, null, 0, ''])('should set paymentRequestId from arLedger when it is %p', async (value) => {
      const debtData = { debtDataId: 1, paymentRequestId: value }

      await copyDebtInformationFromARLedger(debtData, arLedger)

      expect(debtData.paymentRequestId).toBe(20)
    })

    test('should set paymentRequestId when the property is missing', async () => {
      const debtData = { debtDataId: 1 }

      await copyDebtInformationFromARLedger(debtData, arLedger)

      expect(debtData.paymentRequestId).toBe(20)
    })

    test('should save the updated debt data', async () => {
      const debtData = { debtDataId: 1 }

      await copyDebtInformationFromARLedger(debtData, arLedger)

      expect(saveDebtData).toHaveBeenCalledTimes(1)
      expect(saveDebtData).toHaveBeenCalledWith({ debtDataId: 1, paymentRequestId: 20 })
    })
  })

  describe('when debt data already has a paymentRequestId', () => {
    test('should not overwrite the existing paymentRequestId', async () => {
      const debtData = { debtDataId: 1, paymentRequestId: 5 }

      await copyDebtInformationFromARLedger(debtData, arLedger)

      expect(debtData.paymentRequestId).toBe(5)
    })

    test('should still save the debt data', async () => {
      const debtData = { debtDataId: 1, paymentRequestId: 5 }

      await copyDebtInformationFromARLedger(debtData, arLedger)

      expect(saveDebtData).toHaveBeenCalledTimes(1)
      expect(saveDebtData).toHaveBeenCalledWith(debtData)
    })
  })

  test('should not pass a transaction to saveDebtData', async () => {
    await copyDebtInformationFromARLedger({ debtDataId: 1 }, arLedger)

    expect(saveDebtData.mock.calls[0]).toHaveLength(1)
  })

  test('should propagate errors from saveDebtData', async () => {
    saveDebtData.mockRejectedValue(new Error('save failed'))

    await expect(copyDebtInformationFromARLedger({ debtDataId: 1 }, arLedger))
      .rejects.toThrow('save failed')
  })

  test('should throw when arLedger is missing and debtData has no paymentRequestId', async () => {
    await expect(copyDebtInformationFromARLedger({ debtDataId: 1 }, undefined))
      .rejects.toThrow(TypeError)

    expect(saveDebtData).not.toHaveBeenCalled()
  })

  test('should not need arLedger when debtData already has a paymentRequestId', async () => {
    const debtData = { debtDataId: 1, paymentRequestId: 5 }

    await copyDebtInformationFromARLedger(debtData, undefined)

    expect(saveDebtData).toHaveBeenCalledWith(debtData)
  })
})
