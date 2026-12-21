jest.mock('../../../../app/database', () => ({
  paymentRequest: jest.fn()
}))

const db = require('../../../../app/database')
const { paymentRequest } = db
const { getExistingPaymentRequest } = require('../../../../app/request-editor/payment-request/get-existing-payment-request')

describe('getExistingPaymentRequest', () => {
  const invoiceNumber = 'INV-001'
  const referenceId = 'ref-123'
  const categoryId = 5

  let query
  let transaction
  let existingPaymentRequest

  beforeEach(() => {
    jest.clearAllMocks()

    existingPaymentRequest = { paymentRequestId: 1, invoiceNumber, categoryId }

    query = {
      where: jest.fn(),
      forUpdate: jest.fn(),
      first: jest.fn().mockResolvedValue(existingPaymentRequest)
    }
    query.where.mockReturnValue(query)
    query.forUpdate.mockReturnValue(query)

    paymentRequest.mockReturnValue(query)

    transaction = {
      commit: jest.fn(),
      rollback: jest.fn()
    }
  })

  test('uses the provided transaction', async () => {
    await getExistingPaymentRequest(invoiceNumber, referenceId, categoryId, transaction)

    expect(paymentRequest).toHaveBeenCalledTimes(1)
    expect(paymentRequest).toHaveBeenCalledWith(transaction)
  })

  test('uses undefined when transaction is not provided', async () => {
    await getExistingPaymentRequest(invoiceNumber, referenceId, categoryId)

    expect(paymentRequest).toHaveBeenCalledWith(undefined)
  })

  test('uses undefined when transaction is null', async () => {
    await getExistingPaymentRequest(invoiceNumber, referenceId, categoryId, null)

    expect(paymentRequest).toHaveBeenCalledWith(undefined)
  })

  test('filters by referenceId and categoryId when referenceId is provided', async () => {
    await getExistingPaymentRequest(invoiceNumber, referenceId, categoryId, transaction)

    expect(query.where).toHaveBeenCalledTimes(1)
    expect(query.where).toHaveBeenCalledWith({ referenceId, categoryId })
  })

  test.each([
    undefined,
    null,
    ''
  ])('filters by invoiceNumber and categoryId when referenceId is %p', async (emptyReferenceId) => {
    await getExistingPaymentRequest(invoiceNumber, emptyReferenceId, categoryId, transaction)

    expect(query.where).toHaveBeenCalledTimes(1)
    expect(query.where).toHaveBeenCalledWith({ invoiceNumber, categoryId })
  })

  test('does not include invoiceNumber in the filter when referenceId is provided', async () => {
    await getExistingPaymentRequest(invoiceNumber, referenceId, categoryId, transaction)

    expect(query.where).not.toHaveBeenCalledWith(
      expect.objectContaining({ invoiceNumber })
    )
  })

  test('does not include referenceId in the filter when referenceId is not provided', async () => {
    await getExistingPaymentRequest(invoiceNumber, undefined, categoryId, transaction)

    expect(query.where).not.toHaveBeenCalledWith(
      expect.objectContaining({ referenceId: expect.anything() })
    )
  })

  test('locks the row for update', async () => {
    await getExistingPaymentRequest(invoiceNumber, referenceId, categoryId, transaction)

    expect(query.forUpdate).toHaveBeenCalledTimes(1)
  })

  test('selects only the first matching record', async () => {
    await getExistingPaymentRequest(invoiceNumber, referenceId, categoryId, transaction)

    expect(query.first).toHaveBeenCalledTimes(1)
  })

  test('applies the filter and lock before fetching the first record', async () => {
    await getExistingPaymentRequest(invoiceNumber, referenceId, categoryId, transaction)

    const whereOrder = query.where.mock.invocationCallOrder[0]
    const forUpdateOrder = query.forUpdate.mock.invocationCallOrder[0]
    const firstOrder = query.first.mock.invocationCallOrder[0]

    expect(whereOrder).toBeLessThan(forUpdateOrder)
    expect(forUpdateOrder).toBeLessThan(firstOrder)
  })

  test('returns the existing payment request when found', async () => {
    const result = await getExistingPaymentRequest(invoiceNumber, referenceId, categoryId, transaction)

    expect(result).toEqual(existingPaymentRequest)
  })

  test.each([
    undefined,
    null
  ])('returns null when no payment request is found (%p)', async (notFound) => {
    query.first.mockResolvedValue(notFound)

    const result = await getExistingPaymentRequest(invoiceNumber, referenceId, categoryId, transaction)

    expect(result).toBeNull()
  })

  test('rethrows when the query fails', async () => {
    const error = new Error('Query failed')
    query.first.mockRejectedValue(error)

    await expect(
      getExistingPaymentRequest(invoiceNumber, referenceId, categoryId, transaction)
    ).rejects.toThrow(error.message)
  })

  test('does not commit or rollback the transaction itself', async () => {
    await getExistingPaymentRequest(invoiceNumber, referenceId, categoryId, transaction)

    expect(transaction.commit).not.toHaveBeenCalled()
    expect(transaction.rollback).not.toHaveBeenCalled()
  })
})
