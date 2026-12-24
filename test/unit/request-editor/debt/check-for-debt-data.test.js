jest.mock('../../../../app/request-editor/debt/check-debts-by-enrichment', () => ({
  checkDebtsByEnrichment: jest.fn()
}))
const { checkDebtsByEnrichment } = require('../../../../app/request-editor/debt/check-debts-by-enrichment')

const { checkForDebtData } = require('../../../../app/request-editor/debt/check-for-debt-data')

describe('checkForDebtData', () => {
  let manualLedger

  beforeEach(() => {
    jest.resetAllMocks()

    manualLedger = {
      ledgerPaymentRequest: {
        frn: 1234567890,
        agreementNumber: 'AG123',
        contractNumber: 'C456',
        netValue: 5000
      }
    }
  })

  test('should call checkDebtsByEnrichment once', async () => {
    await checkForDebtData(manualLedger)

    expect(checkDebtsByEnrichment).toHaveBeenCalledTimes(1)
  })

  test('should map ledger payment request fields to checkDebtsByEnrichment arguments', async () => {
    await checkForDebtData(manualLedger)

    expect(checkDebtsByEnrichment).toHaveBeenCalledWith(1234567890, 'AG123', 'C456', 5000)
  })

  test('should not pass a transaction', async () => {
    await checkForDebtData(manualLedger)

    expect(checkDebtsByEnrichment.mock.calls[0]).toHaveLength(4)
  })

  test('should return the debt data found', async () => {
    const found = { debtDataId: 1, frn: 1234567890 }
    checkDebtsByEnrichment.mockResolvedValue(found)

    const result = await checkForDebtData(manualLedger)

    expect(result).toBe(found)
  })

  test('should return null when no debt data is found', async () => {
    checkDebtsByEnrichment.mockResolvedValue(null)

    const result = await checkForDebtData(manualLedger)

    expect(result).toBeNull()
  })

  test('should propagate errors from checkDebtsByEnrichment', async () => {
    checkDebtsByEnrichment.mockRejectedValue(new Error('check failed'))

    await expect(checkForDebtData(manualLedger)).rejects.toThrow('check failed')
  })

  test('should throw when ledgerPaymentRequest is missing', async () => {
    await expect(checkForDebtData({})).rejects.toThrow(TypeError)

    expect(checkDebtsByEnrichment).not.toHaveBeenCalled()
  })
})
