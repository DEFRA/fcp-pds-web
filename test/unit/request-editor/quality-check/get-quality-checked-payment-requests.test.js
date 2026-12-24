jest.mock('../../../../app/database', () => ({
  qualityCheck: jest.fn()
}))

jest.mock('../../../../app/constants/tables', () => ({
  qualityCheck: 'qualityChecks',
  paymentRequest: 'paymentRequests'
}))

jest.mock('../../../../app/constants/request-editor/statuses', () => ({
  PASSED: 'Passed'
}))

jest.mock('../../../../app/request-editor/ledger/get-manual-ledger-requests', () => ({
  getManualLedgerRequests: jest.fn()
}))

jest.mock('../../../../app/request-editor/payment-request/get-payment-requests-with-lines', () => ({
  getPaymentRequestsWithLines: jest.fn()
}))

const { qualityCheck } = require('../../../../app/database')
const { getManualLedgerRequests } = require('../../../../app/request-editor/ledger/get-manual-ledger-requests')
const { getPaymentRequestsWithLines } = require('../../../../app/request-editor/payment-request/get-payment-requests-with-lines')
const { getQualityCheckedPaymentRequests } = require('../../../../app/request-editor/quality-check/get-quality-checked-payment-requests')

describe('getQualityCheckedPaymentRequests', () => {
  let qualityCheckQuery
  let qualityChecks
  let paymentRequests

  beforeEach(() => {
    jest.clearAllMocks()

    qualityChecks = [
      { paymentRequestId: 1 },
      { paymentRequestId: 2 }
    ]
    paymentRequests = [
      { paymentRequestId: 1, invoiceLines: [{ invoiceLineId: 10 }] },
      { paymentRequestId: 2, invoiceLines: [{ invoiceLineId: 20 }] }
    ]

    qualityCheckQuery = {
      select: jest.fn(),
      innerJoin: jest.fn(),
      where: jest.fn(),
      orderBy: jest.fn().mockResolvedValue(qualityChecks)
    }
    qualityCheckQuery.select.mockReturnValue(qualityCheckQuery)
    qualityCheckQuery.innerJoin.mockReturnValue(qualityCheckQuery)
    qualityCheckQuery.where.mockReturnValue(qualityCheckQuery)

    qualityCheck.mockReturnValue(qualityCheckQuery)
    getPaymentRequestsWithLines.mockResolvedValue(paymentRequests)
    getManualLedgerRequests.mockImplementation(async (paymentRequestId) => [
      { ledgerPaymentRequest: { paymentRequestId: paymentRequestId * 100 } }
    ])
  })

  describe('queries', () => {
    test('selects the paymentRequestId from quality checks', async () => {
      await getQualityCheckedPaymentRequests()

      expect(qualityCheck).toHaveBeenCalledTimes(1)
      expect(qualityCheckQuery.select).toHaveBeenCalledWith('qualityChecks.paymentRequestId')
    })

    test('joins payment requests on paymentRequestId', async () => {
      await getQualityCheckedPaymentRequests()

      expect(qualityCheckQuery.innerJoin).toHaveBeenCalledWith(
        'paymentRequests',
        'paymentRequests.paymentRequestId',
        'qualityChecks.paymentRequestId'
      )
    })

    test('filters by passed status', async () => {
      await getQualityCheckedPaymentRequests()

      expect(qualityCheckQuery.where).toHaveBeenCalledWith('qualityChecks.status', 'Passed')
    })

    test('filters by category 2', async () => {
      await getQualityCheckedPaymentRequests()

      expect(qualityCheckQuery.where).toHaveBeenCalledWith('paymentRequests.categoryId', 2)
    })

    test('orders by qualityCheckId ascending', async () => {
      await getQualityCheckedPaymentRequests()

      expect(qualityCheckQuery.orderBy).toHaveBeenCalledWith('qualityChecks.qualityCheckId', 'asc')
    })

    test('gets payment requests with lines for the quality check payment request ids', async () => {
      await getQualityCheckedPaymentRequests()

      expect(getPaymentRequestsWithLines).toHaveBeenCalledTimes(1)
      expect(getPaymentRequestsWithLines).toHaveBeenCalledWith([1, 2])
    })

    test('gets manual ledger requests for each quality check', async () => {
      await getQualityCheckedPaymentRequests()

      expect(getManualLedgerRequests).toHaveBeenCalledTimes(2)
      expect(getManualLedgerRequests).toHaveBeenNthCalledWith(1, 1)
      expect(getManualLedgerRequests).toHaveBeenNthCalledWith(2, 2)
    })
  })

  describe('when there are no quality checks', () => {
    beforeEach(() => {
      qualityCheckQuery.orderBy.mockResolvedValue([])
      getPaymentRequestsWithLines.mockResolvedValue([])
    })

    test('returns an empty array', async () => {
      const result = await getQualityCheckedPaymentRequests()

      expect(result).toEqual([])
    })

    test('does not get manual ledger requests', async () => {
      await getQualityCheckedPaymentRequests()

      expect(getManualLedgerRequests).not.toHaveBeenCalled()
    })

    test('requests payment requests with an empty id list', async () => {
      await getQualityCheckedPaymentRequests()

      expect(getPaymentRequestsWithLines).toHaveBeenCalledWith([])
    })
  })

  describe('result mapping', () => {
    test('returns one entry per quality check', async () => {
      const result = await getQualityCheckedPaymentRequests()

      expect(result).toHaveLength(2)
    })

    test('attaches the matching payment request to each entry', async () => {
      const result = await getQualityCheckedPaymentRequests()

      expect(result[0].paymentRequest).toBe(paymentRequests[0])
      expect(result[1].paymentRequest).toBe(paymentRequests[1])
    })

    test('maps manual ledger requests to their ledgerPaymentRequest', async () => {
      const result = await getQualityCheckedPaymentRequests()

      expect(result[0].paymentRequests).toEqual([{ paymentRequestId: 100 }])
      expect(result[1].paymentRequests).toEqual([{ paymentRequestId: 200 }])
    })

    test('returns an empty paymentRequests array when there are no manual ledger requests', async () => {
      getManualLedgerRequests.mockResolvedValue([])

      const result = await getQualityCheckedPaymentRequests()

      expect(result[0].paymentRequests).toEqual([])
      expect(result[1].paymentRequests).toEqual([])
    })

    test('maps multiple manual ledger requests in order', async () => {
      getManualLedgerRequests.mockResolvedValueOnce([
        { ledgerPaymentRequest: { paymentRequestId: 11 } },
        { ledgerPaymentRequest: { paymentRequestId: 12 } }
      ])

      const result = await getQualityCheckedPaymentRequests()

      expect(result[0].paymentRequests).toEqual([{ paymentRequestId: 11 }, { paymentRequestId: 12 }])
    })

    test('preserves quality check order', async () => {
      qualityCheckQuery.orderBy.mockResolvedValue([{ paymentRequestId: 2 }, { paymentRequestId: 1 }])

      const result = await getQualityCheckedPaymentRequests()

      expect(result.map(x => x.paymentRequest.paymentRequestId)).toEqual([2, 1])
    })

    test('sets paymentRequest to undefined when no matching payment request is found', async () => {
      getPaymentRequestsWithLines.mockResolvedValue([paymentRequests[0]])

      const result = await getQualityCheckedPaymentRequests()

      expect(result[0].paymentRequest).toBe(paymentRequests[0])
      expect(result[1].paymentRequest).toBeUndefined()
    })
  })

  describe('error handling', () => {
    test('rethrows when the quality check query fails', async () => {
      qualityCheckQuery.orderBy.mockRejectedValue(new Error('Query failed'))

      await expect(getQualityCheckedPaymentRequests()).rejects.toThrow('Query failed')

      expect(getPaymentRequestsWithLines).not.toHaveBeenCalled()
    })

    test('rethrows when getting payment requests with lines fails', async () => {
      getPaymentRequestsWithLines.mockRejectedValue(new Error('Lines failed'))

      await expect(getQualityCheckedPaymentRequests()).rejects.toThrow('Lines failed')

      expect(getManualLedgerRequests).not.toHaveBeenCalled()
    })

    test('rethrows when getting manual ledger requests fails', async () => {
      getManualLedgerRequests.mockRejectedValue(new Error('Ledger failed'))

      await expect(getQualityCheckedPaymentRequests()).rejects.toThrow('Ledger failed')
    })
  })
})
