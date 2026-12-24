jest.mock('../../../../app/database', () => ({
  paymentRequest: jest.fn()
}))

jest.mock('../../../../app/constants/tables', () => ({
  paymentRequest: 'paymentRequest-table'
}))

jest.mock('../../../../app/constants/columns', () => ({
  pickColumns: jest.fn()
}))

const { paymentRequest } = require('../../../../app/database')
const TABLES = require('../../../../app/constants/tables')
const { pickColumns } = require('../../../../app/constants/columns')
const { savePaymentRequest } = require('../../../../app/request-editor/payment-request/save-payment-request')

describe('savePaymentRequest', () => {
  const now = new Date('2026-12-08T10:00:00.000Z')

  let paymentRequestQuery
  let request
  let transaction
  let pickedColumns

  beforeEach(() => {
    jest.clearAllMocks()
    jest.useFakeTimers().setSystemTime(now)

    pickedColumns = { picked: true }
    transaction = { id: 'transaction' }

    paymentRequestQuery = {
      insert: jest.fn(),
      returning: jest.fn().mockResolvedValue([{ paymentRequestId: 123 }])
    }
    paymentRequestQuery.insert.mockReturnValue(paymentRequestQuery)

    paymentRequest.mockReturnValue(paymentRequestQuery)
    pickColumns.mockReturnValue(pickedColumns)

    request = {
      schemeId: 1,
      sourceSystem: 'SFIP',
      invoiceNumber: 'S00000001SFIP000001V001',
      frn: 1234567890,
      value: 15000
    }
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  describe('building the query', () => {
    test('uses the transaction when one is provided', async () => {
      await savePaymentRequest(request, transaction)

      expect(paymentRequest).toHaveBeenCalledTimes(1)
      expect(paymentRequest).toHaveBeenCalledWith(transaction)
    })

    test.each([undefined, null])('uses undefined when the transaction is %p', async (emptyTransaction) => {
      await savePaymentRequest(request, emptyTransaction)

      expect(paymentRequest).toHaveBeenCalledWith(undefined)
    })

    test('picks columns using the paymentRequest table', async () => {
      await savePaymentRequest(request, transaction)

      expect(pickColumns).toHaveBeenCalledTimes(1)
      expect(pickColumns).toHaveBeenCalledWith(expect.any(Object), TABLES.paymentRequest)
    })

    test('adds the received date to the request before picking columns', async () => {
      await savePaymentRequest(request, transaction)

      expect(pickColumns).toHaveBeenCalledWith({ ...request, received: now }, TABLES.paymentRequest)
    })

    test('overwrites an existing received value', async () => {
      request.received = new Date('2020-01-01T00:00:00.000Z')

      await savePaymentRequest(request, transaction)

      expect(pickColumns.mock.calls[0][0].received).toEqual(now)
    })

    test('does not add received to the original request', async () => {
      await savePaymentRequest(request, transaction)

      expect(request).not.toHaveProperty('received')
    })

    test('inserts the result of pickColumns', async () => {
      await savePaymentRequest(request, transaction)

      expect(paymentRequestQuery.insert).toHaveBeenCalledTimes(1)
      expect(paymentRequestQuery.insert).toHaveBeenCalledWith(pickedColumns)
    })

    test('returns the paymentRequestId', async () => {
      await savePaymentRequest(request, transaction)

      expect(paymentRequestQuery.returning).toHaveBeenCalledWith('paymentRequestId')
    })
  })

  describe('return value', () => {
    test('returns the first saved row', async () => {
      const result = await savePaymentRequest(request, transaction)

      expect(result).toEqual({ paymentRequestId: 123 })
    })

    test('returns only the first row when several are returned', async () => {
      paymentRequestQuery.returning.mockResolvedValue([{ paymentRequestId: 1 }, { paymentRequestId: 2 }])

      const result = await savePaymentRequest(request, transaction)

      expect(result).toEqual({ paymentRequestId: 1 })
    })

    test('returns undefined when no rows are returned', async () => {
      paymentRequestQuery.returning.mockResolvedValue([])

      const result = await savePaymentRequest(request, transaction)

      expect(result).toBeUndefined()
    })
  })

  describe('error handling', () => {
    test('rethrows when the insert fails', async () => {
      paymentRequestQuery.returning.mockRejectedValue(new Error('Insert failed'))

      await expect(savePaymentRequest(request, transaction)).rejects.toThrow('Insert failed')
    })

    test('rethrows when pickColumns fails', async () => {
      pickColumns.mockImplementation(() => { throw new Error('Pick columns failed') })

      await expect(savePaymentRequest(request, transaction)).rejects.toThrow('Pick columns failed')

      expect(paymentRequestQuery.insert).not.toHaveBeenCalled()
    })
  })
})
