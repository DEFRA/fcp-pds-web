jest.mock('../../../../app/request-editor/debt', () => ({
  checkDebtsByEnrichment: jest.fn()
}))
const { checkDebtsByEnrichment } = require('../../../../app/request-editor/debt')
const { attachDebtToManualLedger } = require('../../../../app/request-editor/ledger')

describe('attachDebtToManualLedger', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  test('attaches debt data to the manual ledger payment request', async () => {
    const paymentRequest = {
      frn: '1234567890',
      agreementNumber: 'agreement-1',
      contractNumber: 'contract-1',
      netValue: 100
    }
    const qualityCheckedPaymentRequest = { paymentRequest }
    const debtData = {
      debtType: 'A',
      recoveryDate: '2026-12-01',
      attachedDate: '2026-12-04'
    }

    checkDebtsByEnrichment.mockResolvedValue(debtData)

    const result = await attachDebtToManualLedger(qualityCheckedPaymentRequest)

    expect(checkDebtsByEnrichment).toHaveBeenCalledWith(
      '1234567890',
      'agreement-1',
      'contract-1',
      100
    )
    expect(paymentRequest).toEqual({
      ...paymentRequest,
      debtType: 'A',
      recoveryDate: '2026-12-01',
      attachedDate: '2026-12-04'
    })
    expect(result).toBe(qualityCheckedPaymentRequest)
  })

  test('does not add debt fields when no debt data is returned', async () => {
    const paymentRequest = {
      frn: '123',
      agreementNumber: 'agreement',
      contractNumber: 'contract',
      netValue: 50
    }
    const qualityCheckedPaymentRequest = { paymentRequest }

    checkDebtsByEnrichment.mockResolvedValue(undefined)

    const result = await attachDebtToManualLedger(qualityCheckedPaymentRequest)

    expect(paymentRequest.debtType).toBeUndefined()
    expect(paymentRequest.recoveryDate).toBeUndefined()
    expect(paymentRequest.attachedDate).toBeUndefined()
    expect(result).toBe(qualityCheckedPaymentRequest)
  })

  test('attaches debt type and recovery date to the AR ledger when requested', async () => {
    const qualityCheckedPaymentRequest = {
      paymentRequest: {
        frn: '123',
        agreementNumber: 'agreement',
        contractNumber: 'contract',
        netValue: 50
      },
      paymentRequests: [
        { ledger: 'PSI', debtType: 'existing' },
        { ledger: 'AR', debtType: 'old', recoveryDate: 'old-date' }
      ]
    }
    const debtData = {
      debtType: 'B',
      recoveryDate: '2026-12-10',
      attachedDate: '2026-12-04'
    }

    checkDebtsByEnrichment.mockResolvedValue(debtData)

    await attachDebtToManualLedger(qualityCheckedPaymentRequest, true)

    expect(qualityCheckedPaymentRequest.paymentRequests[1]).toEqual({
      ledger: 'AR',
      debtType: 'B',
      recoveryDate: '2026-12-10'
    })
  })

  test('does not modify payment requests when addToAR is false', async () => {
    const arLedger = { ledger: 'AR', debtType: 'old', recoveryDate: 'old-date' }
    const qualityCheckedPaymentRequest = {
      paymentRequest: {
        frn: '123',
        agreementNumber: 'agreement',
        contractNumber: 'contract',
        netValue: 50
      },
      paymentRequests: [arLedger]
    }

    checkDebtsByEnrichment.mockResolvedValue({
      debtType: 'B',
      recoveryDate: '2026-12-10',
      attachedDate: '2026-12-04'
    })

    await attachDebtToManualLedger(qualityCheckedPaymentRequest)

    expect(arLedger).toEqual({
      ledger: 'AR',
      debtType: 'old',
      recoveryDate: 'old-date'
    })
  })

  test('handles missing paymentRequests without throwing', async () => {
    const qualityCheckedPaymentRequest = {
      paymentRequest: {
        frn: '123',
        agreementNumber: 'agreement',
        contractNumber: 'contract',
        netValue: 50
      }
    }

    checkDebtsByEnrichment.mockResolvedValue({
      debtType: 'B',
      recoveryDate: '2026-12-10',
      attachedDate: '2026-12-04'
    })

    await expect(
      attachDebtToManualLedger(qualityCheckedPaymentRequest, true)
    ).resolves.toBe(qualityCheckedPaymentRequest)
  })

  test('handles paymentRequests without an AR ledger', async () => {
    const paymentRequests = [{ ledger: 'PSI', debtType: 'old' }]
    const qualityCheckedPaymentRequest = {
      paymentRequest: {
        frn: '123',
        agreementNumber: 'agreement',
        contractNumber: 'contract',
        netValue: 50
      },
      paymentRequests
    }

    checkDebtsByEnrichment.mockResolvedValue({
      debtType: 'B',
      recoveryDate: '2026-12-10',
      attachedDate: '2026-12-04'
    })

    await attachDebtToManualLedger(qualityCheckedPaymentRequest, true)

    expect(paymentRequests).toEqual([{ ledger: 'PSI', debtType: 'old' }])
  })
})
