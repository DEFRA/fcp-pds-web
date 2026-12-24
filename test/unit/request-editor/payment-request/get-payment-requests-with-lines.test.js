jest.mock('../../../../app/database', () => ({
  paymentRequest: jest.fn(),
  invoiceLine: jest.fn(),
  scheme: jest.fn()
}))

jest.mock('../../../../app/helpers', () => ({
  addInvoiceLineFields: jest.fn(),
  addPaymentRequestFields: jest.fn()
}))

const { paymentRequest, invoiceLine, scheme } = require('../../../../app/database')
const { addInvoiceLineFields, addPaymentRequestFields } = require('../../../../app/helpers')
const { getPaymentRequestsWithLines } = require('../../../../app/request-editor/payment-request/get-payment-requests-with-lines')

describe('getPaymentRequestsWithLines', () => {
  const paymentRequestIds = [1, 2]

  let paymentRequestQuery
  let invoiceLineQuery
  let schemeQuery
  let paymentRequests
  let invoiceLines
  let schemes

  beforeEach(() => {
    jest.clearAllMocks()

    paymentRequests = [
      { paymentRequestId: 1, schemeId: 10 },
      { paymentRequestId: 2, schemeId: 20 }
    ]
    invoiceLines = [
      { invoiceLineId: 100, paymentRequestId: 1 },
      { invoiceLineId: 101, paymentRequestId: 2 },
      { invoiceLineId: 102, paymentRequestId: 1 }
    ]
    schemes = [
      { schemeId: 10, name: 'SFI' },
      { schemeId: 20, name: 'CS' }
    ]

    paymentRequestQuery = {
      whereIn: jest.fn().mockResolvedValue(paymentRequests)
    }

    invoiceLineQuery = {
      whereIn: jest.fn(),
      orderBy: jest.fn().mockResolvedValue(invoiceLines)
    }
    invoiceLineQuery.whereIn.mockReturnValue(invoiceLineQuery)

    schemeQuery = {
      select: jest.fn(),
      whereIn: jest.fn().mockResolvedValue(schemes)
    }
    schemeQuery.select.mockReturnValue(schemeQuery)

    paymentRequest.mockReturnValue(paymentRequestQuery)
    invoiceLine.mockReturnValue(invoiceLineQuery)
    scheme.mockReturnValue(schemeQuery)

    addPaymentRequestFields.mockImplementation(request => ({ ...request, requestField: true }))
    addInvoiceLineFields.mockImplementation(line => ({ ...line, lineField: true }))
  })

  describe('when there are no payment request ids', () => {
    test('returns an empty array', async () => {
      const result = await getPaymentRequestsWithLines([])

      expect(result).toEqual([])
    })

    test('does not query the database', async () => {
      await getPaymentRequestsWithLines([], { includeSchemes: true })

      expect(paymentRequest).not.toHaveBeenCalled()
      expect(invoiceLine).not.toHaveBeenCalled()
      expect(scheme).not.toHaveBeenCalled()
    })
  })

  describe('queries', () => {
    test('gets payment requests by id', async () => {
      await getPaymentRequestsWithLines(paymentRequestIds)

      expect(paymentRequest).toHaveBeenCalledTimes(1)
      expect(paymentRequestQuery.whereIn).toHaveBeenCalledWith('paymentRequestId', paymentRequestIds)
    })

    test('gets invoice lines by payment request id ordered by invoiceLineId ascending', async () => {
      await getPaymentRequestsWithLines(paymentRequestIds)

      expect(invoiceLine).toHaveBeenCalledTimes(1)
      expect(invoiceLineQuery.whereIn).toHaveBeenCalledWith('paymentRequestId', paymentRequestIds)
      expect(invoiceLineQuery.orderBy).toHaveBeenCalledWith('invoiceLineId', 'asc')
    })

    test('does not query schemes by default', async () => {
      await getPaymentRequestsWithLines(paymentRequestIds)

      expect(scheme).not.toHaveBeenCalled()
    })

    test('does not query schemes when includeSchemes is false', async () => {
      await getPaymentRequestsWithLines(paymentRequestIds, { includeSchemes: false })

      expect(scheme).not.toHaveBeenCalled()
    })

    test('queries schemes by the payment request scheme ids when includeSchemes is true', async () => {
      await getPaymentRequestsWithLines(paymentRequestIds, { includeSchemes: true })

      expect(scheme).toHaveBeenCalledTimes(1)
      expect(schemeQuery.select).toHaveBeenCalledWith('schemeId', 'name')
      expect(schemeQuery.whereIn).toHaveBeenCalledWith('schemeId', [10, 20])
    })

    test.each([null, undefined])('excludes %p scheme ids from the scheme query', async (emptySchemeId) => {
      paymentRequestQuery.whereIn.mockResolvedValue([
        { paymentRequestId: 1, schemeId: 10 },
        { paymentRequestId: 2, schemeId: emptySchemeId }
      ])

      await getPaymentRequestsWithLines(paymentRequestIds, { includeSchemes: true })

      expect(schemeQuery.whereIn).toHaveBeenCalledWith('schemeId', [10])
    })

    test('keeps a schemeId of 0 in the scheme query', async () => {
      paymentRequestQuery.whereIn.mockResolvedValue([{ paymentRequestId: 1, schemeId: 0 }])

      await getPaymentRequestsWithLines([1], { includeSchemes: true })

      expect(schemeQuery.whereIn).toHaveBeenCalledWith('schemeId', [0])
    })
  })

  describe('result mapping', () => {
    test('adds payment request fields to each request', async () => {
      await getPaymentRequestsWithLines(paymentRequestIds)

      expect(addPaymentRequestFields).toHaveBeenCalledTimes(2)
      expect(addPaymentRequestFields).toHaveBeenNthCalledWith(1, paymentRequests[0])
      expect(addPaymentRequestFields).toHaveBeenNthCalledWith(2, paymentRequests[1])
    })

    test('attaches only the matching invoice lines to each request, preserving order', async () => {
      const result = await getPaymentRequestsWithLines(paymentRequestIds)

      expect(result[0].invoiceLines).toEqual([
        { invoiceLineId: 100, paymentRequestId: 1, lineField: true },
        { invoiceLineId: 102, paymentRequestId: 1, lineField: true }
      ])
      expect(result[1].invoiceLines).toEqual([
        { invoiceLineId: 101, paymentRequestId: 2, lineField: true }
      ])
    })

    test('adds invoice line fields to each matching invoice line', async () => {
      await getPaymentRequestsWithLines(paymentRequestIds)

      expect(addInvoiceLineFields).toHaveBeenCalledTimes(3)
    })

    test('returns an empty invoiceLines array when a request has no lines', async () => {
      invoiceLineQuery.orderBy.mockResolvedValue([])

      const result = await getPaymentRequestsWithLines(paymentRequestIds)

      expect(result.map(x => x.invoiceLines)).toEqual([[], []])
      expect(addInvoiceLineFields).not.toHaveBeenCalled()
    })

    test('returns requests with lines but without schemes by default', async () => {
      const result = await getPaymentRequestsWithLines(paymentRequestIds)

      expect(result).toEqual([
        {
          paymentRequestId: 1,
          schemeId: 10,
          requestField: true,
          invoiceLines: [
            { invoiceLineId: 100, paymentRequestId: 1, lineField: true },
            { invoiceLineId: 102, paymentRequestId: 1, lineField: true }
          ]
        },
        {
          paymentRequestId: 2,
          schemeId: 20,
          requestField: true,
          invoiceLines: [
            { invoiceLineId: 101, paymentRequestId: 2, lineField: true }
          ]
        }
      ])
      expect(result[0]).not.toHaveProperty('schemes')
    })

    test('attaches the matching scheme to each request when includeSchemes is true', async () => {
      const result = await getPaymentRequestsWithLines(paymentRequestIds, { includeSchemes: true })

      expect(result[0].schemes).toEqual({ schemeId: 10, name: 'SFI' })
      expect(result[1].schemes).toEqual({ schemeId: 20, name: 'CS' })
    })

    test('sets schemes to null when no matching scheme is found', async () => {
      schemeQuery.whereIn.mockResolvedValue([{ schemeId: 10, name: 'SFI' }])

      const result = await getPaymentRequestsWithLines(paymentRequestIds, { includeSchemes: true })

      expect(result[0].schemes).toEqual({ schemeId: 10, name: 'SFI' })
      expect(result[1].schemes).toBeNull()
    })

    test('sets schemes to null when the payment request has no schemeId', async () => {
      paymentRequestQuery.whereIn.mockResolvedValue([{ paymentRequestId: 1, schemeId: null }])
      schemeQuery.whereIn.mockResolvedValue([])

      const result = await getPaymentRequestsWithLines([1], { includeSchemes: true })

      expect(result[0].schemes).toBeNull()
    })

    test('returns an empty array when no payment requests are found', async () => {
      paymentRequestQuery.whereIn.mockResolvedValue([])
      invoiceLineQuery.orderBy.mockResolvedValue([])

      const result = await getPaymentRequestsWithLines(paymentRequestIds)

      expect(result).toEqual([])
    })
  })

  describe('error handling', () => {
    test('rethrows when the payment request query fails', async () => {
      const error = new Error('Payment request query failed')
      paymentRequestQuery.whereIn.mockRejectedValue(error)

      await expect(getPaymentRequestsWithLines(paymentRequestIds)).rejects.toThrow(error.message)

      expect(invoiceLine).not.toHaveBeenCalled()
    })

    test('rethrows when the invoice line query fails', async () => {
      const error = new Error('Invoice line query failed')
      invoiceLineQuery.orderBy.mockRejectedValue(error)

      await expect(getPaymentRequestsWithLines(paymentRequestIds)).rejects.toThrow(error.message)
    })

    test('rethrows when the scheme query fails', async () => {
      const error = new Error('Scheme query failed')
      schemeQuery.whereIn.mockRejectedValue(error)

      await expect(
        getPaymentRequestsWithLines(paymentRequestIds, { includeSchemes: true })
      ).rejects.toThrow(error.message)
    })
  })
})
