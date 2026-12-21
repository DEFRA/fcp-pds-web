jest.mock('../../../../app/database', () => ({
  manualLedgerPaymentRequest: jest.fn()
}))

const { manualLedgerPaymentRequest } = require('../../../../app/database')
const { getChangedQualityChecks } = require('../../../../app/request-editor/quality-check/get-changed-quality-checks')

describe('getChangedQualityChecks', () => {
  let manualLedgerQuery
  let qualityChecks

  beforeEach(() => {
    jest.clearAllMocks()

    manualLedgerQuery = {
      where: jest.fn().mockResolvedValue([])
    }
    manualLedgerPaymentRequest.mockReturnValue(manualLedgerQuery)

    qualityChecks = [
      { frn: 1234567890, paymentRequest: { paymentRequestId: 1 } }
    ]
  })

  describe('when there are no quality checks', () => {
    test('returns an empty array', async () => {
      const result = await getChangedQualityChecks([])

      expect(result).toEqual([])
    })

    test('does not query the database', async () => {
      await getChangedQualityChecks([])

      expect(manualLedgerPaymentRequest).not.toHaveBeenCalled()
      expect(manualLedgerQuery.where).not.toHaveBeenCalled()
    })
  })

  describe('queries', () => {
    test('queries inactive manual ledger payment requests by paymentRequestId', async () => {
      await getChangedQualityChecks(qualityChecks)

      expect(manualLedgerPaymentRequest).toHaveBeenCalledTimes(1)
      expect(manualLedgerQuery.where).toHaveBeenCalledWith({
        paymentRequestId: 1,
        active: false
      })
    })

    test('runs one query per quality check', async () => {
      qualityChecks.push(
        { frn: 1234567890, paymentRequest: { paymentRequestId: 2 } },
        { frn: 1234567890, paymentRequest: { paymentRequestId: 3 } }
      )

      await getChangedQualityChecks(qualityChecks)

      expect(manualLedgerQuery.where).toHaveBeenCalledTimes(3)
      expect(manualLedgerQuery.where).toHaveBeenNthCalledWith(1, { paymentRequestId: 1, active: false })
      expect(manualLedgerQuery.where).toHaveBeenNthCalledWith(2, { paymentRequestId: 2, active: false })
      expect(manualLedgerQuery.where).toHaveBeenNthCalledWith(3, { paymentRequestId: 3, active: false })
    })
  })

  describe('hasDismissed', () => {
    test('is "Yes" when a dismissed ledger assignment exists', async () => {
      manualLedgerQuery.where.mockResolvedValue([
        { paymentRequestId: 1, ledgerPaymentRequestId: 2, active: false, original: true }
      ])

      const result = await getChangedQualityChecks(qualityChecks)

      expect(result[0].hasDismissed).toBe('Yes')
    })

    test('is "Yes" when several dismissed ledger assignments exist', async () => {
      manualLedgerQuery.where.mockResolvedValue([{ active: false }, { active: false }])

      const result = await getChangedQualityChecks(qualityChecks)

      expect(result[0].hasDismissed).toBe('Yes')
    })

    test('is "No" when no dismissed ledger assignments exist', async () => {
      manualLedgerQuery.where.mockResolvedValue([])

      const result = await getChangedQualityChecks(qualityChecks)

      expect(result[0].hasDismissed).toBe('No')
    })

    test('is set independently for each quality check', async () => {
      qualityChecks.push(
        { frn: 1234567890, paymentRequest: { paymentRequestId: 2 } },
        { frn: 1234567890, paymentRequest: { paymentRequestId: 3 } }
      )
      manualLedgerQuery.where
        .mockResolvedValueOnce([{ active: false }])
        .mockResolvedValueOnce([])
        .mockResolvedValueOnce([{ active: false }])

      const result = await getChangedQualityChecks(qualityChecks)

      expect(result.map(qc => qc.hasDismissed)).toEqual(['Yes', 'No', 'Yes'])
    })
  })

  describe('return value', () => {
    test('returns the same quality checks array', async () => {
      const result = await getChangedQualityChecks(qualityChecks)

      expect(result).toBe(qualityChecks)
    })

    test('preserves existing quality check properties', async () => {
      const result = await getChangedQualityChecks(qualityChecks)

      expect(result[0]).toEqual({
        frn: 1234567890,
        paymentRequest: { paymentRequestId: 1 },
        hasDismissed: 'No'
      })
    })

    test('overwrites an existing hasDismissed value', async () => {
      qualityChecks[0].hasDismissed = 'Yes'

      const result = await getChangedQualityChecks(qualityChecks)

      expect(result[0].hasDismissed).toBe('No')
    })
  })

  describe('error handling', () => {
    test('rethrows when the query fails', async () => {
      manualLedgerQuery.where.mockRejectedValue(new Error('Query failed'))

      await expect(getChangedQualityChecks(qualityChecks)).rejects.toThrow('Query failed')
    })

    test('rejects when a quality check has no paymentRequest', async () => {
      await expect(getChangedQualityChecks([{ frn: 1234567890 }])).rejects.toThrow()

      expect(manualLedgerQuery.where).not.toHaveBeenCalled()
    })

    test('rejects when qualityChecks is not iterable', async () => {
      await expect(getChangedQualityChecks(undefined)).rejects.toThrow()
    })
  })
})
