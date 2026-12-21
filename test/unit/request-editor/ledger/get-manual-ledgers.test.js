jest.mock('../../../../app/database', () => ({
  client: {
    raw: jest.fn()
  }
}))

jest.mock('../../../../app/helpers', () => ({
  convertValueToStringFormat: jest.fn(value => `formatted-${value}`)
}))

const db = require('../../../../app/database')
const {
  convertValueToStringFormat
} = require('../../../../app/helpers')
const {
  LEDGER_CHECK
} = require('../../../../app/constants/request-editor/categories')
const {
  getManualLedgers
} = require('../../../../app/request-editor/ledger/get-manual-ledgers')

describe('getManualLedgers', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  test('returns formatted manual ledgers and count', async () => {
    db.client.raw
      .mockResolvedValueOnce({
        rows: [{
          paymentRequestId: 1,
          value: 125,
          received: '2026-12-04T00:00:00.000Z'
        }]
      })
      .mockResolvedValueOnce({
        rows: [{ count: '3' }]
      })

    const result = await getManualLedgers(['PENDING'])

    expect(result.count).toBe(3)
    expect(result.rows).toEqual([{
      paymentRequestId: 1,
      value: 125,
      valueText: 'formatted-125',
      received: '2026-12-04T00:00:00.000Z',
      receivedFormatted: '04/12/2026'
    }])
    expect(convertValueToStringFormat).toHaveBeenCalledWith(125)
  })

  test('uses pagination and LEDGER_CHECK replacements', async () => {
    db.client.raw
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ count: '0' }] })

    await getManualLedgers(['PENDING', 'AWAITING_ENRICHMENT'], 2, 25)

    expect(db.client.raw).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('LIMIT :limit OFFSET :offset'),
      {
        categoryId: LEDGER_CHECK,
        statuses: ['PENDING', 'AWAITING_ENRICHMENT'],
        limit: 25,
        offset: 25
      }
    )
  })

  test('adds a FRN filter when supplied', async () => {
    db.client.raw
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ count: '0' }] })

    await getManualLedgers(['PENDING'], 1, 100, true, 1234567890)

    expect(db.client.raw).toHaveBeenNthCalledWith(
      1,
      expect.stringContaining('AND "pr"."frn" = :frn'),
      expect.objectContaining({
        frn: 1234567890
      })
    )
  })

  test('omits pagination SQL when pagination is disabled', async () => {
    db.client.raw
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [{ count: '0' }] })

    await getManualLedgers(['PENDING'], 1, 100, false)

    const [firstSql, firstReplacements] =
      db.client.raw.mock.calls[0]

    expect(firstSql).not.toContain('LIMIT :limit OFFSET :offset')
    expect(firstReplacements).toEqual({
      categoryId: LEDGER_CHECK,
      statuses: ['PENDING'],
      limit: 100,
      offset: 0
    })
  })

  test('sets receivedFormatted to an empty string when received is absent', async () => {
    db.client.raw
      .mockResolvedValueOnce({
        rows: [{ paymentRequestId: 1, value: 50, received: null }]
      })
      .mockResolvedValueOnce({
        rows: [{ count: '1' }]
      })

    const result = await getManualLedgers(['PENDING'])

    expect(result.rows[0].receivedFormatted).toBe('')
  })

  test('returns an empty result when no ledgers or count are found', async () => {
    db.client.raw
      .mockResolvedValueOnce({ rows: [] })
      .mockResolvedValueOnce({ rows: [] })

    await expect(
      getManualLedgers(['PENDING'])
    ).rejects.toThrow()
  })
})
