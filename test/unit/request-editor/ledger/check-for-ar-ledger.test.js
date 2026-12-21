jest.mock('../../../../app/event')
jest.mock('../../../../app/request-editor/debt')

const mockManualLedgerRequests = require('../../../mocks/mock-manual-ledger-requests')

const { AP } = require('../../../../app/constants/ledgers')
const { PENDING, AWAITING_ENRICHMENT } = require('../../../../app/constants/request-editor/statuses')
const { sendEnrichRequestBlockedEvent } = require('../../../../app/event')
const { checkForDebtData, copyDebtInformationFromARLedger } = require('../../../../app/request-editor/debt')
const { checkForARLedger } = require('../../../../app/request-editor/ledger/check-for-ar-ledger')

describe('checkForARLedger', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  const modifiers = [
    ['zero value', requests => requests.map(request => ({
      ...request,
      ledgerPaymentRequest: {
        ...request.ledgerPaymentRequest,
        value: 0
      }
    }))],
    ['AP ledger', requests => requests.map(request => ({
      ...request,
      ledgerPaymentRequest: {
        ...request.ledgerPaymentRequest,
        ledger: AP
      }
    }))],
    ['empty request', () => []],
    ['missing ledgerPaymentRequest', () => [{}]]
  ]

  test('finds and checks the first non-zero AR ledger', async () => {
    checkForDebtData.mockResolvedValue({ debtType: 'A' })

    const result = await checkForARLedger(mockManualLedgerRequests, PENDING)

    expect(checkForDebtData).toHaveBeenCalledTimes(1)
    expect(checkForDebtData).toHaveBeenCalledWith(mockManualLedgerRequests[0])
    expect(result).toBe(PENDING)
  })

  test.each(modifiers)(
    'does not check debt data for %s',
    async (_, modify) => {
      const requests = modify([...mockManualLedgerRequests])

      const result = await checkForARLedger(requests, PENDING)

      expect(checkForDebtData).not.toHaveBeenCalled()
      expect(copyDebtInformationFromARLedger).not.toHaveBeenCalled()
      expect(sendEnrichRequestBlockedEvent).not.toHaveBeenCalled()
      expect(result).toBe(PENDING)
    }
  )

  test('copies found debt data to the AR ledger', async () => {
    const debtData = { debtType: 'A', recoveryDate: '2026-12-01' }
    checkForDebtData.mockResolvedValue(debtData)

    await checkForARLedger(mockManualLedgerRequests, PENDING)

    expect(copyDebtInformationFromARLedger).toHaveBeenCalledTimes(1)
    expect(copyDebtInformationFromARLedger).toHaveBeenCalledWith(
      debtData,
      mockManualLedgerRequests[0]
    )
  })

  test('copies null debt data when no debt is found', async () => {
    checkForDebtData.mockResolvedValue(null)

    await checkForARLedger(mockManualLedgerRequests, PENDING)

    expect(copyDebtInformationFromARLedger).toHaveBeenCalledWith(
      null,
      mockManualLedgerRequests[0]
    )
  })

  test('returns awaiting enrichment when no debt data is found', async () => {
    checkForDebtData.mockResolvedValue(null)

    const result = await checkForARLedger(mockManualLedgerRequests, PENDING)

    expect(result).toBe(AWAITING_ENRICHMENT)
  })

  test('keeps the supplied status when debt data is found', async () => {
    checkForDebtData.mockResolvedValue({ debtType: 'A' })

    const result = await checkForARLedger(mockManualLedgerRequests, PENDING)

    expect(result).toBe(PENDING)
  })

  test('sends an enrichment blocked event when no debt data is found', async () => {
    checkForDebtData.mockResolvedValue(null)

    await checkForARLedger(mockManualLedgerRequests, PENDING)

    expect(sendEnrichRequestBlockedEvent).toHaveBeenCalledTimes(1)
    expect(sendEnrichRequestBlockedEvent).toHaveBeenCalledWith(
      mockManualLedgerRequests[0].ledgerPaymentRequest
    )
  })

  test('does not send an enrichment blocked event when debt data is found', async () => {
    checkForDebtData.mockResolvedValue({ debtType: 'A' })

    await checkForARLedger(mockManualLedgerRequests, PENDING)

    expect(sendEnrichRequestBlockedEvent).not.toHaveBeenCalled()
  })

  test('returns awaiting enrichment when passed an already non-pending status', async () => {
    checkForDebtData.mockResolvedValue(null)

    const result = await checkForARLedger(
      mockManualLedgerRequests,
      AWAITING_ENRICHMENT
    )

    expect(result).toBe(AWAITING_ENRICHMENT)
  })
})
