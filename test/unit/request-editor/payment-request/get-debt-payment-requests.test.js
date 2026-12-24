jest.mock('../../../../app/database', () => ({
  debtData: jest.fn(),
  paymentRequest: jest.fn()
}))

const db = require('../../../../app/database')
const { debtData, paymentRequest } = db
const TABLES = require('../../../../app/constants/tables')
const { ENRICHMENT } = require('../../../../app/constants/request-editor/categories')
const { getDebtPaymentRequests } = require('../../../../app/request-editor/payment-request/get-debt-payment-requests')

describe('getDebtPaymentRequests', () => {
  let debtQuery
  let paymentQuery
  let expectedResult

  beforeEach(() => {
    jest.clearAllMocks()

    debtQuery = {
      select: jest.fn(),
      whereNotNull: jest.fn()
    }
    debtQuery.select.mockReturnValue(debtQuery)
    debtQuery.whereNotNull
      .mockReturnValueOnce(debtQuery)
      .mockResolvedValueOnce([{ paymentRequestId: 1 }, { paymentRequestId: 2 }])

    expectedResult = [
      { paymentRequestId: 1, invoiceNumber: 'INV1', frn: 1234567890, debtType: 'irr', recoveryDate: '2026-01-01' }
    ]

    paymentQuery = {
      select: jest.fn(),
      leftJoin: jest.fn(),
      whereNull: jest.fn(),
      whereIn: jest.fn(),
      where: jest.fn()
    }
    paymentQuery.select.mockReturnValue(paymentQuery)
    paymentQuery.leftJoin.mockReturnValue(paymentQuery)
    paymentQuery.whereNull.mockReturnValue(paymentQuery)
    paymentQuery.whereIn.mockReturnValue(paymentQuery)
    paymentQuery.where.mockResolvedValue(expectedResult)

    debtData.mockReturnValue(debtQuery)
    paymentRequest.mockReturnValue(paymentQuery)
  })

  test('selects paymentRequestId from debt data', async () => {
    await getDebtPaymentRequests()

    expect(debtData).toHaveBeenCalledTimes(1)
    expect(debtQuery.select).toHaveBeenCalledWith('paymentRequestId')
  })

  test('only includes debt data with a debtType and recoveryDate', async () => {
    await getDebtPaymentRequests()

    expect(debtQuery.whereNotNull).toHaveBeenCalledTimes(2)
    expect(debtQuery.whereNotNull).toHaveBeenNthCalledWith(1, 'debtType')
    expect(debtQuery.whereNotNull).toHaveBeenNthCalledWith(2, 'recoveryDate')
  })

  test('selects the expected payment request and debt columns', async () => {
    await getDebtPaymentRequests()

    expect(paymentRequest).toHaveBeenCalledTimes(1)
    expect(paymentQuery.select).toHaveBeenCalledWith(
      `${TABLES.paymentRequest}.paymentRequestId`,
      `${TABLES.paymentRequest}.invoiceNumber`,
      `${TABLES.paymentRequest}.frn`,
      `${TABLES.debtData}.debtType`,
      `${TABLES.debtData}.recoveryDate`
    )
  })

  test('left joins debt data on paymentRequestId', async () => {
    await getDebtPaymentRequests()

    expect(paymentQuery.leftJoin).toHaveBeenCalledWith(
      TABLES.debtData,
      `${TABLES.debtData}.paymentRequestId`,
      `${TABLES.paymentRequest}.paymentRequestId`
    )
  })

  test('only includes unreleased payment requests', async () => {
    await getDebtPaymentRequests()

    expect(paymentQuery.whereNull).toHaveBeenCalledWith(`${TABLES.paymentRequest}.released`)
  })

  test('filters payment requests by the debt data ids', async () => {
    await getDebtPaymentRequests()

    expect(paymentQuery.whereIn).toHaveBeenCalledWith(
      `${TABLES.paymentRequest}.paymentRequestId`,
      [1, 2]
    )
  })

  test('only includes payment requests in the enrichment category', async () => {
    await getDebtPaymentRequests()

    expect(paymentQuery.where).toHaveBeenCalledWith(
      `${TABLES.paymentRequest}.categoryId`,
      ENRICHMENT
    )
  })

  test('returns the payment requests from the query', async () => {
    const result = await getDebtPaymentRequests()

    expect(result).toEqual(expectedResult)
  })

  test('passes an empty id list when there is no debt data', async () => {
    debtQuery.whereNotNull.mockReset()
    debtQuery.whereNotNull
      .mockReturnValueOnce(debtQuery)
      .mockResolvedValueOnce([])

    await getDebtPaymentRequests()

    expect(paymentQuery.whereIn).toHaveBeenCalledWith(
      `${TABLES.paymentRequest}.paymentRequestId`,
      []
    )
  })

  test('maps missing debt data rows to undefined ids', async () => {
    debtQuery.whereNotNull.mockReset()
    debtQuery.whereNotNull
      .mockReturnValueOnce(debtQuery)
      .mockResolvedValueOnce([{ paymentRequestId: 1 }, null, undefined])

    await getDebtPaymentRequests()

    expect(paymentQuery.whereIn).toHaveBeenCalledWith(
      `${TABLES.paymentRequest}.paymentRequestId`,
      [1, undefined, undefined]
    )
  })

  test('rethrows when the debt data query fails', async () => {
    const error = new Error('Debt data query failed')
    debtQuery.whereNotNull.mockReset()
    debtQuery.whereNotNull
      .mockReturnValueOnce(debtQuery)
      .mockRejectedValueOnce(error)

    await expect(getDebtPaymentRequests()).rejects.toThrow(error.message)

    expect(paymentRequest).not.toHaveBeenCalled()
  })

  test('rethrows when the payment request query fails', async () => {
    const error = new Error('Payment request query failed')
    paymentQuery.where.mockRejectedValue(error)

    await expect(getDebtPaymentRequests()).rejects.toThrow(error.message)
  })
})
