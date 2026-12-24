jest.mock('../../../../app/database', () => ({
  qualityCheck: jest.fn(),
  manualLedgerPaymentRequest: jest.fn()
}))

jest.mock('../../../../app/constants/tables', () => ({
  qualityCheck: 'qualityChecks',
  paymentRequest: 'paymentRequests',
  scheme: 'schemes'
}))

jest.mock('../../../../app/constants/request-editor/statuses', () => ({
  PENDING: 'Pending'
}))

jest.mock('../../../../app/helpers', () => ({
  convertValueToStringFormat: jest.fn()
}))

const { qualityCheck, manualLedgerPaymentRequest } = require('../../../../app/database')
const { convertValueToStringFormat } = require('../../../../app/helpers')
const { getQualityChecks } = require('../../../../app/request-editor/quality-check/get-quality-checks')

const PAYMENT_REQUEST_COLUMNS = [
  'paymentRequestId',
  'schemeId',
  'frn',
  'agreementNumber',
  'invoiceNumber',
  'paymentRequestNumber',
  'value',
  'marketingYear'
]

const createRowsQuery = (rows) => {
  const query = {}
  for (const method of ['innerJoin', 'leftJoin', 'where', 'whereIn', 'select', 'orderBy', 'limit', 'offset']) {
    query[method] = jest.fn().mockReturnValue(query)
  }
  query.then = jest.fn((resolve, reject) => Promise.resolve(rows).then(resolve, reject))
  return query
}

const createCountQuery = (countResult) => {
  const query = {}
  for (const method of ['innerJoin', 'leftJoin', 'where', 'whereIn', 'count']) {
    query[method] = jest.fn().mockReturnValue(query)
  }
  query.first = jest.fn().mockResolvedValue(countResult)
  return query
}

const createManualLedgerQuery = (result) => {
  const query = {}
  for (const method of ['select', 'where', 'whereIn']) {
    query[method] = jest.fn().mockReturnValue(query)
  }
  query.orderBy = jest.fn().mockResolvedValue(result)
  return query
}

describe('getQualityChecks', () => {
  let rows
  let manualLedgerChecks
  let rowsQuery
  let countQuery
  let manualQueries

  beforeEach(() => {
    jest.clearAllMocks()

    rows = [
      {
        qualityCheckId: 1,
        status: 'Pending',
        request_paymentRequestId: 1,
        request_schemeId: 1,
        request_frn: '1234567890',
        request_value: 100,
        schemeName: 'SFI'
      },
      {
        qualityCheckId: 2,
        status: 'Pending',
        request_paymentRequestId: 2,
        request_schemeId: 2,
        request_frn: '1234567891',
        request_value: 200,
        schemeName: 'CS'
      }
    ]
    manualLedgerChecks = [
      { paymentRequestId: 1, createdBy: 'user1', createdById: 11 },
      { paymentRequestId: 2, createdBy: 'user2', createdById: 22 },
      { paymentRequestId: 1, createdBy: 'user3', createdById: 33 }
    ]

    rowsQuery = createRowsQuery(rows)
    countQuery = createCountQuery({ count: '2' })
    qualityCheck
      .mockReturnValueOnce(rowsQuery)
      .mockReturnValueOnce(countQuery)

    manualQueries = []
    manualLedgerPaymentRequest.mockImplementation(() => {
      const query = createManualLedgerQuery(manualLedgerChecks)
      manualQueries.push(query)
      return query
    })

    convertValueToStringFormat.mockImplementation(value => `text-${value}`)
  })

  describe('filtered query', () => {
    test('builds the rows and count queries', async () => {
      await getQualityChecks()

      expect(qualityCheck).toHaveBeenCalledTimes(2)
    })

    test.each([
      ['rows', () => rowsQuery],
      ['count', () => countQuery]
    ])('joins payment requests and schemes on the %s query', async (_name, getQuery) => {
      await getQualityChecks()

      expect(getQuery().innerJoin).toHaveBeenCalledWith(
        'paymentRequests',
        'paymentRequests.paymentRequestId',
        'qualityChecks.paymentRequestId'
      )
      expect(getQuery().leftJoin).toHaveBeenCalledWith(
        'schemes',
        'schemes.schemeId',
        'paymentRequests.schemeId'
      )
    })

    test.each([
      ['rows', () => rowsQuery],
      ['count', () => countQuery]
    ])('filters by pending status and category 2 on the %s query', async (_name, getQuery) => {
      await getQualityChecks()

      expect(getQuery().where).toHaveBeenCalledWith('qualityChecks.status', 'Pending')
      expect(getQuery().where).toHaveBeenCalledWith('paymentRequests.categoryId', 2)
    })

    test('restricts to payment requests with an active manual ledger request', async () => {
      await getQualityChecks()

      const [rowsSubquery, countSubquery] = manualQueries

      expect(rowsQuery.whereIn).toHaveBeenCalledWith('paymentRequests.paymentRequestId', rowsSubquery)
      expect(countQuery.whereIn).toHaveBeenCalledWith('paymentRequests.paymentRequestId', countSubquery)
      expect(rowsSubquery.select).toHaveBeenCalledWith('paymentRequestId')
      expect(rowsSubquery.where).toHaveBeenCalledWith({ active: true })
    })

    test('does not filter by frn by default', async () => {
      await getQualityChecks()

      expect(rowsQuery.where.mock.calls.some(call => call[0] === 'paymentRequests.frn')).toBe(false)
      expect(countQuery.where.mock.calls.some(call => call[0] === 'paymentRequests.frn')).toBe(false)
    })

    test('filters by frn as a string on both queries when provided', async () => {
      await getQualityChecks(1, 100, true, 1234567890)

      expect(rowsQuery.where).toHaveBeenCalledWith('paymentRequests.frn', '1234567890')
      expect(countQuery.where).toHaveBeenCalledWith('paymentRequests.frn', '1234567890')
    })
  })

  describe('rows query', () => {
    test('selects quality check, prefixed payment request and scheme columns', async () => {
      await getQualityChecks()

      expect(rowsQuery.select).toHaveBeenCalledWith(
        'qualityChecks.*',
        ...PAYMENT_REQUEST_COLUMNS.map(column => ({ [`request_${column}`]: `paymentRequests.${column}` })),
        { schemeName: 'schemes.name' }
      )
    })

    test('orders by qualityCheckId ascending', async () => {
      await getQualityChecks()

      expect(rowsQuery.orderBy).toHaveBeenCalledWith('qualityChecks.qualityCheckId', 'asc')
    })

    test('uses default pagination of page 1 with 100 rows', async () => {
      await getQualityChecks()

      expect(rowsQuery.limit).toHaveBeenCalledWith(100)
      expect(rowsQuery.offset).toHaveBeenCalledWith(0)
    })

    test('calculates the offset from page and page size', async () => {
      await getQualityChecks(3, 10)

      expect(rowsQuery.limit).toHaveBeenCalledWith(10)
      expect(rowsQuery.offset).toHaveBeenCalledWith(20)
    })

    test('does not paginate when usePagination is false', async () => {
      await getQualityChecks(3, 10, false)

      expect(rowsQuery.limit).not.toHaveBeenCalled()
      expect(rowsQuery.offset).not.toHaveBeenCalled()
    })
  })

  describe('count query', () => {
    test('counts all rows and takes the first result', async () => {
      await getQualityChecks()

      expect(countQuery.count).toHaveBeenCalledWith({ count: '*' })
      expect(countQuery.first).toHaveBeenCalledTimes(1)
    })

    test('does not paginate the count query', async () => {
      await getQualityChecks()

      expect(countQuery).not.toHaveProperty('limit')
    })

    test('returns the count as a number', async () => {
      countQuery.first.mockResolvedValue({ count: '42' })

      const result = await getQualityChecks()

      expect(result.count).toBe(42)
    })
  })

  describe('manual ledger checks', () => {
    test('queries active manual ledger checks for the returned payment requests', async () => {
      await getQualityChecks()

      const checksQuery = manualQueries[2]

      expect(manualQueries).toHaveLength(3)
      expect(checksQuery.select).toHaveBeenCalledWith('paymentRequestId', 'createdBy', 'createdById')
      expect(checksQuery.whereIn).toHaveBeenCalledWith('paymentRequestId', [1, 2])
      expect(checksQuery.where).toHaveBeenCalledWith({ active: true })
      expect(checksQuery.orderBy).toHaveBeenCalledWith('manualLedgerPaymentRequestId', 'asc')
    })

    test('does not query manual ledger checks when there are no rows', async () => {
      rowsQuery = createRowsQuery([])
      qualityCheck.mockReset()
      qualityCheck.mockReturnValueOnce(rowsQuery).mockReturnValueOnce(countQuery)
      countQuery.first.mockResolvedValue({ count: '0' })

      await getQualityChecks()

      expect(manualQueries).toHaveLength(2)
    })
  })

  describe('result mapping', () => {
    test('returns the mapped rows and count', async () => {
      const result = await getQualityChecks()

      expect(result.rows).toHaveLength(2)
      expect(result.count).toBe(2)
    })

    test('keeps quality check columns at the top level', async () => {
      const result = await getQualityChecks()

      expect(result.rows[0].qualityCheckId).toBe(1)
      expect(result.rows[0].status).toBe('Pending')
    })

    test('moves prefixed columns into paymentRequest without the prefix', async () => {
      const result = await getQualityChecks()

      expect(result.rows[0].paymentRequest).toMatchObject({
        paymentRequestId: 1,
        schemeId: 1,
        frn: '1234567890',
        value: 100
      })
    })

    test('does not leave prefixed columns or schemeName on the quality check', async () => {
      const result = await getQualityChecks()

      const keys = Object.keys(result.rows[0])

      expect(keys).not.toContain('schemeName')
      expect(keys.some(key => key.startsWith('request_'))).toBe(false)
    })

    test('sets the scheme name on the payment request', async () => {
      const result = await getQualityChecks()

      expect(result.rows[0].paymentRequest.schemes).toEqual({ name: 'SFI' })
      expect(result.rows[1].paymentRequest.schemes).toEqual({ name: 'CS' })
    })

    test('sets valueText using the value formatter', async () => {
      const result = await getQualityChecks()

      expect(convertValueToStringFormat).toHaveBeenCalledWith(100)
      expect(convertValueToStringFormat).toHaveBeenCalledWith(200)
      expect(result.rows[0].paymentRequest.valueText).toBe('text-100')
      expect(result.rows[1].paymentRequest.valueText).toBe('text-200')
    })

    test('attaches only the matching manual ledger checks to each payment request', async () => {
      const result = await getQualityChecks()

      expect(result.rows[0].paymentRequest.manualLedgerChecks).toEqual([
        { createdBy: 'user1', createdById: 11 },
        { createdBy: 'user3', createdById: 33 }
      ])
      expect(result.rows[1].paymentRequest.manualLedgerChecks).toEqual([
        { createdBy: 'user2', createdById: 22 }
      ])
    })

    test('sets an empty manualLedgerChecks array when none match', async () => {
      manualLedgerChecks.length = 0

      const result = await getQualityChecks()

      expect(result.rows[0].paymentRequest.manualLedgerChecks).toEqual([])
    })

    test('returns the full expected shape for a row', async () => {
      const result = await getQualityChecks()

      expect(result.rows[1]).toEqual({
        qualityCheckId: 2,
        status: 'Pending',
        paymentRequest: {
          schemes: { name: 'CS' },
          paymentRequestId: 2,
          schemeId: 2,
          frn: '1234567891',
          value: 200,
          valueText: 'text-200',
          manualLedgerChecks: [{ createdBy: 'user2', createdById: 22 }]
        }
      })
    })

    test('returns no rows and a zero count when nothing matches', async () => {
      rowsQuery = createRowsQuery([])
      qualityCheck.mockReset()
      qualityCheck.mockReturnValueOnce(rowsQuery).mockReturnValueOnce(countQuery)
      countQuery.first.mockResolvedValue({ count: '0' })

      const result = await getQualityChecks()

      expect(result).toEqual({ rows: [], count: 0 })
    })
  })

  describe('error handling', () => {
    test('rethrows when the rows query fails', async () => {
      const error = new Error('Rows failed')
      rowsQuery.then.mockImplementation((resolve, reject) => Promise.reject(error).then(resolve, reject))

      await expect(getQualityChecks()).rejects.toThrow('Rows failed')
    })

    test('rethrows when the count query fails', async () => {
      countQuery.first.mockRejectedValue(new Error('Count failed'))

      await expect(getQualityChecks()).rejects.toThrow('Count failed')
    })

    test('rethrows when the manual ledger checks query fails', async () => {
      manualLedgerPaymentRequest.mockImplementation(() => {
        const query = createManualLedgerQuery(manualLedgerChecks)
        query.orderBy.mockRejectedValue(new Error('Ledger failed'))
        manualQueries.push(query)
        return query
      })

      await expect(getQualityChecks()).rejects.toThrow('Ledger failed')
    })
  })
})
