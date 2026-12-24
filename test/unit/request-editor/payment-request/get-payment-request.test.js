jest.mock('ffc-pay-schemes', () => ({
  getSchemeIds: jest.fn().mockReturnValue({ CS: 5 })
}))

jest.mock('../../../../app/database', () => ({
  paymentRequest: jest.fn()
}))

jest.mock('../../../../app/helpers', () => ({
  addPaymentRequestFields: jest.fn()
}))

const { paymentRequest } = require('../../../../app/database')
const { addPaymentRequestFields } = require('../../../../app/helpers')
const TABLES = require('../../../../app/constants/tables')
const { ENRICHMENT, LEDGER_ENRICHMENT } = require('../../../../app/constants/request-editor/categories')
const {
  getPaymentRequest,
  getPaymentRequestAwaitingEnrichment,
  getPaymentRequestByInvoiceNumberAndRequestId,
  getPaymentRequestByRequestId,
  getPaymentRequestMatchingReference
} = require('../../../../app/request-editor/payment-request/get-payment-request')

const CS = 5
const SFI = 1

const createQuery = (result) => {
  const query = {}
  const methods = ['select', 'leftJoin', 'whereNull', 'whereIn', 'where', 'orderBy', 'limit', 'offset', 'count']
  methods.forEach(method => {
    query[method] = jest.fn().mockReturnValue(query)
  })
  query.first = jest.fn().mockResolvedValue(result)
  query.then = (resolve, reject) => Promise.resolve(result).then(resolve, reject)
  return query
}

describe('get-payment-request', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    addPaymentRequestFields.mockImplementation(payment => ({ ...payment, extra: true }))
  })

  describe('getPaymentRequest', () => {
    let rowsQuery
    let countQuery
    const rows = [
      { paymentRequestId: 1, frn: 1234567890, schemeName: 'SFI' },
      { paymentRequestId: 2, frn: 9876543210, schemeName: 'CS' }
    ]

    beforeEach(() => {
      rowsQuery = createQuery(rows)
      countQuery = createQuery({ count: '2' })
      paymentRequest
        .mockReturnValueOnce(rowsQuery)
        .mockReturnValueOnce(countQuery)
    })

    test('builds a rows query and a count query', async () => {
      await getPaymentRequest()

      expect(paymentRequest).toHaveBeenCalledTimes(2)
    })

    test('filters both queries to payment requests awaiting debt data', async () => {
      await getPaymentRequest()

      for (const query of [rowsQuery, countQuery]) {
        expect(query.leftJoin).toHaveBeenNthCalledWith(
          1,
          TABLES.scheme,
          `${TABLES.scheme}.schemeId`,
          `${TABLES.paymentRequest}.schemeId`
        )
        expect(query.leftJoin).toHaveBeenNthCalledWith(
          2,
          TABLES.debtData,
          `${TABLES.debtData}.paymentRequestId`,
          `${TABLES.paymentRequest}.paymentRequestId`
        )
        expect(query.whereNull).toHaveBeenCalledWith(`${TABLES.debtData}.debtDataId`)
        expect(query.whereIn).toHaveBeenCalledWith(
          `${TABLES.paymentRequest}.categoryId`,
          [ENRICHMENT, LEDGER_ENRICHMENT]
        )
      }
    })

    test('selects the payment request columns and scheme name', async () => {
      await getPaymentRequest()

      expect(rowsQuery.select).toHaveBeenCalledWith(
        `${TABLES.paymentRequest}.paymentRequestId`,
        `${TABLES.paymentRequest}.frn`,
        `${TABLES.paymentRequest}.agreementNumber`,
        `${TABLES.paymentRequest}.invoiceNumber`,
        `${TABLES.paymentRequest}.paymentRequestNumber`,
        `${TABLES.paymentRequest}.value`,
        `${TABLES.paymentRequest}.received`,
        `${TABLES.paymentRequest}.ledger`,
        `${TABLES.paymentRequest}.marketingYear`,
        `${TABLES.paymentRequest}.netValue`,
        `${TABLES.paymentRequest}.fesCode`,
        `${TABLES.paymentRequest}.annualValue`,
        `${TABLES.paymentRequest}.remittanceDescription`,
        { schemeName: `${TABLES.scheme}.name` }
      )
    })

    test('orders rows by received date ascending', async () => {
      await getPaymentRequest()

      expect(rowsQuery.orderBy).toHaveBeenCalledWith(`${TABLES.paymentRequest}.received`, 'asc')
    })

    test('counts rows using the count query', async () => {
      await getPaymentRequest()

      expect(countQuery.count).toHaveBeenCalledWith({ count: '*' })
      expect(countQuery.first).toHaveBeenCalledTimes(1)
      expect(countQuery.select).not.toHaveBeenCalled()
    })

    test('applies default pagination (page 1, page size 100)', async () => {
      await getPaymentRequest()

      expect(rowsQuery.limit).toHaveBeenCalledWith(100)
      expect(rowsQuery.offset).toHaveBeenCalledWith(0)
    })

    test('calculates the offset from page and page size', async () => {
      await getPaymentRequest(3, 10)

      expect(rowsQuery.limit).toHaveBeenCalledWith(10)
      expect(rowsQuery.offset).toHaveBeenCalledWith(20)
    })

    test('does not paginate the count query', async () => {
      await getPaymentRequest(3, 10)

      expect(countQuery.limit).not.toHaveBeenCalled()
      expect(countQuery.offset).not.toHaveBeenCalled()
    })

    test('does not paginate when usePagination is false', async () => {
      await getPaymentRequest(3, 10, false)

      expect(rowsQuery.limit).not.toHaveBeenCalled()
      expect(rowsQuery.offset).not.toHaveBeenCalled()
    })

    test('does not filter by frn when frn is not provided', async () => {
      await getPaymentRequest()

      expect(rowsQuery.where).not.toHaveBeenCalled()
      expect(countQuery.where).not.toHaveBeenCalled()
    })

    test('filters both queries by frn as a string when provided', async () => {
      await getPaymentRequest(1, 100, true, 1234567890)

      expect(rowsQuery.where).toHaveBeenCalledWith(`${TABLES.paymentRequest}.frn`, '1234567890')
      expect(countQuery.where).toHaveBeenCalledWith(`${TABLES.paymentRequest}.frn`, '1234567890')
    })

    test('returns the count as a number', async () => {
      const result = await getPaymentRequest()

      expect(result.count).toBe(2)
    })

    test('maps rows with added fields, scheme name and null debt data', async () => {
      const result = await getPaymentRequest()

      expect(addPaymentRequestFields).toHaveBeenCalledTimes(2)
      expect(addPaymentRequestFields).toHaveBeenNthCalledWith(1, { paymentRequestId: 1, frn: 1234567890 })
      expect(addPaymentRequestFields).toHaveBeenNthCalledWith(2, { paymentRequestId: 2, frn: 9876543210 })
      expect(result.rows).toEqual([
        { paymentRequestId: 1, frn: 1234567890, extra: true, schemes: { name: 'SFI' }, debtData: null },
        { paymentRequestId: 2, frn: 9876543210, extra: true, schemes: { name: 'CS' }, debtData: null }
      ])
    })

    test('does not pass schemeName to addPaymentRequestFields', async () => {
      await getPaymentRequest()

      addPaymentRequestFields.mock.calls.forEach(([payment]) => {
        expect(payment).not.toHaveProperty('schemeName')
      })
    })

    test('returns no rows when none are found', async () => {
      paymentRequest.mockReset()
      paymentRequest
        .mockReturnValueOnce(createQuery([]))
        .mockReturnValueOnce(createQuery({ count: '0' }))

      const result = await getPaymentRequest()

      expect(result).toEqual({ count: 0, rows: [] })
      expect(addPaymentRequestFields).not.toHaveBeenCalled()
    })

    test('rethrows when the rows query fails', async () => {
      const error = new Error('Rows query failed')
      paymentRequest.mockReset()
      const failingQuery = createQuery([])
      failingQuery.then = (resolve, reject) => Promise.reject(error).then(resolve, reject)
      paymentRequest
        .mockReturnValueOnce(failingQuery)
        .mockReturnValueOnce(createQuery({ count: '0' }))

      await expect(getPaymentRequest()).rejects.toThrow(error.message)
    })

    test('rethrows when the count query fails', async () => {
      const error = new Error('Count query failed')
      countQuery.first.mockRejectedValue(error)

      await expect(getPaymentRequest()).rejects.toThrow(error.message)
    })
  })

  describe('getPaymentRequestByInvoiceNumberAndRequestId', () => {
    const invoiceNumber = 'INV-001'
    const paymentRequestId = 1
    let query

    beforeEach(() => {
      query = createQuery({ paymentRequestId, invoiceNumber, schemeName: 'SFI' })
      paymentRequest.mockReturnValue(query)
    })

    test('selects all payment request columns and the scheme name', async () => {
      await getPaymentRequestByInvoiceNumberAndRequestId(invoiceNumber, paymentRequestId)

      expect(query.select).toHaveBeenCalledWith(
        `${TABLES.paymentRequest}.*`,
        { schemeName: `${TABLES.scheme}.name` }
      )
    })

    test('left joins the scheme table', async () => {
      await getPaymentRequestByInvoiceNumberAndRequestId(invoiceNumber, paymentRequestId)

      expect(query.leftJoin).toHaveBeenCalledWith(
        TABLES.scheme,
        `${TABLES.scheme}.schemeId`,
        `${TABLES.paymentRequest}.schemeId`
      )
    })

    test('filters by invoice number and payment request id', async () => {
      await getPaymentRequestByInvoiceNumberAndRequestId(invoiceNumber, paymentRequestId)

      expect(query.where).toHaveBeenCalledWith({
        [`${TABLES.paymentRequest}.invoiceNumber`]: invoiceNumber,
        [`${TABLES.paymentRequest}.paymentRequestId`]: paymentRequestId
      })
      expect(query.first).toHaveBeenCalledTimes(1)
    })

    test('returns the payment request with the scheme name mapped to schemes', async () => {
      const result = await getPaymentRequestByInvoiceNumberAndRequestId(invoiceNumber, paymentRequestId)

      expect(result).toEqual({ paymentRequestId, invoiceNumber, schemes: { name: 'SFI' } })
      expect(result).not.toHaveProperty('schemeName')
    })

    test.each([undefined, null])('returns null when no row is found (%p)', async (notFound) => {
      query.first.mockResolvedValue(notFound)

      const result = await getPaymentRequestByInvoiceNumberAndRequestId(invoiceNumber, paymentRequestId)

      expect(result).toBeNull()
    })

    test('rethrows when the query fails', async () => {
      const error = new Error('Query failed')
      query.first.mockRejectedValue(error)

      await expect(
        getPaymentRequestByInvoiceNumberAndRequestId(invoiceNumber, paymentRequestId)
      ).rejects.toThrow(error.message)
    })
  })

  describe('getPaymentRequestAwaitingEnrichment', () => {
    const frn = 1234567890
    const netValue = -500
    let query
    let foundRequest

    beforeEach(() => {
      foundRequest = { paymentRequestId: 1 }
      query = createQuery(foundRequest)
      paymentRequest.mockReturnValue(query)
    })

    test('selects all payment request columns', async () => {
      await getPaymentRequestAwaitingEnrichment(SFI, frn, 'AG123', netValue)

      expect(query.select).toHaveBeenCalledWith(`${TABLES.paymentRequest}.*`)
    })

    test('only includes requests without debt data', async () => {
      await getPaymentRequestAwaitingEnrichment(SFI, frn, 'AG123', netValue)

      expect(query.leftJoin).toHaveBeenCalledWith(
        TABLES.debtData,
        `${TABLES.debtData}.paymentRequestId`,
        `${TABLES.paymentRequest}.paymentRequestId`
      )
      expect(query.whereNull).toHaveBeenCalledWith(`${TABLES.debtData}.debtDataId`)
    })

    test('only includes unreleased requests', async () => {
      await getPaymentRequestAwaitingEnrichment(SFI, frn, 'AG123', netValue)

      expect(query.whereNull).toHaveBeenCalledWith(`${TABLES.paymentRequest}.released`)
    })

    test('filters by schemeId and frn', async () => {
      await getPaymentRequestAwaitingEnrichment(SFI, frn, 'AG123', netValue)

      expect(query.where).toHaveBeenCalledWith(`${TABLES.paymentRequest}.schemeId`, SFI)
      expect(query.where).toHaveBeenCalledWith(`${TABLES.paymentRequest}.frn`, frn)
    })

    test('matches netValue against value or netValue', async () => {
      await getPaymentRequestAwaitingEnrichment(SFI, frn, 'AG123', netValue)

      const callback = query.where.mock.calls.map(([arg]) => arg).find(arg => typeof arg === 'function')
      const context = {
        where: jest.fn().mockReturnThis(),
        orWhere: jest.fn()
      }

      callback.call(context)

      expect(context.where).toHaveBeenCalledWith(`${TABLES.paymentRequest}.value`, netValue)
      expect(context.orWhere).toHaveBeenCalledWith(`${TABLES.paymentRequest}.netValue`, netValue)
    })

    test('defaults to enrichment and ledger enrichment categories', async () => {
      await getPaymentRequestAwaitingEnrichment(SFI, frn, 'AG123', netValue)

      expect(query.whereIn).toHaveBeenCalledWith(
        `${TABLES.paymentRequest}.categoryId`,
        [ENRICHMENT, LEDGER_ENRICHMENT]
      )
    })

    test('wraps a single categoryId in an array', async () => {
      await getPaymentRequestAwaitingEnrichment(SFI, frn, 'AG123', netValue, ENRICHMENT)

      expect(query.whereIn).toHaveBeenCalledWith(
        `${TABLES.paymentRequest}.categoryId`,
        [ENRICHMENT]
      )
    })

    test('uses an array of categoryIds as provided', async () => {
      await getPaymentRequestAwaitingEnrichment(SFI, frn, 'AG123', netValue, [LEDGER_ENRICHMENT])

      expect(query.whereIn).toHaveBeenCalledWith(
        `${TABLES.paymentRequest}.categoryId`,
        [LEDGER_ENRICHMENT]
      )
    })

    test('filters by agreementNumber for non-CS schemes', async () => {
      await getPaymentRequestAwaitingEnrichment(SFI, frn, 'AG123', netValue)

      expect(query.whereIn).toHaveBeenCalledTimes(2)
      expect(query.whereIn).toHaveBeenCalledWith(
        `${TABLES.paymentRequest}.agreementNumber`,
        ['AG123']
      )
    })

    test('does not filter by contractNumber for CS', async () => {
      await getPaymentRequestAwaitingEnrichment(CS, frn, 'A012345', netValue)

      expect(query.whereIn).toHaveBeenCalledTimes(1)
      expect(query.whereIn).not.toHaveBeenCalledWith(
        `${TABLES.paymentRequest}.contractNumber`,
        expect.anything()
      )
    })

    test('returns the first matching payment request', async () => {
      const result = await getPaymentRequestAwaitingEnrichment(SFI, frn, 'AG123', netValue)

      expect(query.first).toHaveBeenCalledTimes(1)
      expect(result).toEqual(foundRequest)
    })

    test.each([undefined, null])('returns null when no payment request is found (%p)', async (notFound) => {
      query.first.mockResolvedValue(notFound)

      const result = await getPaymentRequestAwaitingEnrichment(SFI, frn, 'AG123', netValue)

      expect(result).toBeNull()
    })

    test('rethrows when the query fails', async () => {
      const error = new Error('Query failed')
      query.first.mockRejectedValue(error)

      await expect(
        getPaymentRequestAwaitingEnrichment(SFI, frn, 'AG123', netValue)
      ).rejects.toThrow(error.message)
    })
  })

  describe('getPaymentRequestByRequestId', () => {
    let query

    beforeEach(() => {
      query = createQuery({ paymentRequestId: 1 })
      paymentRequest.mockReturnValue(query)
    })

    test('filters by paymentRequestId', async () => {
      await getPaymentRequestByRequestId(1)

      expect(query.where).toHaveBeenCalledWith({ paymentRequestId: 1 })
      expect(query.first).toHaveBeenCalledTimes(1)
    })

    test('returns the payment request when found', async () => {
      const result = await getPaymentRequestByRequestId(1)

      expect(result).toEqual({ paymentRequestId: 1 })
    })

    test.each([undefined, null])('returns null when not found (%p)', async (notFound) => {
      query.first.mockResolvedValue(notFound)

      const result = await getPaymentRequestByRequestId(1)

      expect(result).toBeNull()
    })

    test('rethrows when the query fails', async () => {
      const error = new Error('Query failed')
      query.first.mockRejectedValue(error)

      await expect(getPaymentRequestByRequestId(1)).rejects.toThrow(error.message)
    })
  })

  describe('getPaymentRequestMatchingReference', () => {
    test('returns the contractNumber column with original and normalised values for CS', () => {
      const result = getPaymentRequestMatchingReference(CS, 'A01234')

      expect(result).toEqual({
        column: 'contractNumber',
        values: ['A01234', 'A1234']
      })
    })

    test('handles an undefined application identifier for CS', () => {
      const result = getPaymentRequestMatchingReference(CS, undefined)

      expect(result).toEqual({
        column: 'contractNumber',
        values: [undefined, undefined]
      })
    })

    test('returns the agreementNumber column and the identifier for other schemes', () => {
      const result = getPaymentRequestMatchingReference(SFI, 'AG123')

      expect(result).toEqual({
        column: 'agreementNumber',
        values: ['AG123']
      })
    })
  })
})
