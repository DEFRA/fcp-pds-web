jest.mock('../../../../app/database', () => ({
  paymentRequest: jest.fn()
}))

const { paymentRequest } = require('../../../../app/database')
const { updatePaymentRequestCategory } = require('../../../../app/request-editor/payment-request/update-payment-request-category')

describe('updatePaymentRequestCategory', () => {
  const paymentRequestId = 1
  const categoryId = 2

  let paymentRequestQuery

  beforeEach(() => {
    jest.clearAllMocks()

    paymentRequestQuery = {
      where: jest.fn(),
      update: jest.fn().mockResolvedValue(1)
    }
    paymentRequestQuery.where.mockReturnValue(paymentRequestQuery)

    paymentRequest.mockReturnValue(paymentRequestQuery)
  })

  describe('building the query', () => {
    test('queries the paymentRequest table', async () => {
      await updatePaymentRequestCategory(paymentRequestId, categoryId)

      expect(paymentRequest).toHaveBeenCalledTimes(1)
    })

    test('filters by paymentRequestId', async () => {
      await updatePaymentRequestCategory(paymentRequestId, categoryId)

      expect(paymentRequestQuery.where).toHaveBeenCalledTimes(1)
      expect(paymentRequestQuery.where).toHaveBeenCalledWith({ paymentRequestId })
    })

    test('updates the categoryId', async () => {
      await updatePaymentRequestCategory(paymentRequestId, categoryId)

      expect(paymentRequestQuery.update).toHaveBeenCalledTimes(1)
      expect(paymentRequestQuery.update).toHaveBeenCalledWith({ categoryId })
    })

    test('filters before updating', async () => {
      const order = []
      paymentRequestQuery.where.mockImplementation(() => { order.push('where'); return paymentRequestQuery })
      paymentRequestQuery.update.mockImplementation(async () => { order.push('update'); return 1 })

      await updatePaymentRequestCategory(paymentRequestId, categoryId)

      expect(order).toEqual(['where', 'update'])
    })
  })

  describe('return value', () => {
    test('returns the number of updated rows', async () => {
      const result = await updatePaymentRequestCategory(paymentRequestId, categoryId)

      expect(result).toBe(1)
    })

    test('returns 0 when no rows are updated', async () => {
      paymentRequestQuery.update.mockResolvedValue(0)

      const result = await updatePaymentRequestCategory(paymentRequestId, categoryId)

      expect(result).toBe(0)
    })
  })

  describe('error handling', () => {
    test('rethrows when the update fails', async () => {
      paymentRequestQuery.update.mockRejectedValue(new Error('Update failed'))

      await expect(updatePaymentRequestCategory(paymentRequestId, categoryId)).rejects.toThrow('Update failed')
    })
  })
})
