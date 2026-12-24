jest.mock('../../../../app/database', () => ({
  paymentRequest: jest.fn()
}))

const { paymentRequest } = require('../../../../app/database')
const { updatePaymentRequestReleased } = require('../../../../app/request-editor/payment-request/update-payment-request-released')

describe('updatePaymentRequestReleased', () => {
  const now = new Date('2026-12-08T10:00:00.000Z')
  const paymentRequestId = 1

  let paymentRequestQuery

  beforeEach(() => {
    jest.clearAllMocks()
    jest.useFakeTimers().setSystemTime(now)

    paymentRequestQuery = {
      where: jest.fn(),
      update: jest.fn().mockResolvedValue(1)
    }
    paymentRequestQuery.where.mockReturnValue(paymentRequestQuery)

    paymentRequest.mockReturnValue(paymentRequestQuery)
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  describe('building the query', () => {
    test('queries the paymentRequest table', async () => {
      await updatePaymentRequestReleased(paymentRequestId)

      expect(paymentRequest).toHaveBeenCalledTimes(1)
    })

    test('filters by paymentRequestId', async () => {
      await updatePaymentRequestReleased(paymentRequestId)

      expect(paymentRequestQuery.where).toHaveBeenCalledTimes(1)
      expect(paymentRequestQuery.where).toHaveBeenCalledWith({ paymentRequestId })
    })

    test('updates released with the current date', async () => {
      await updatePaymentRequestReleased(paymentRequestId)

      expect(paymentRequestQuery.update).toHaveBeenCalledTimes(1)
      expect(paymentRequestQuery.update).toHaveBeenCalledWith({ released: now })
    })

    test('sets released to a Date instance', async () => {
      await updatePaymentRequestReleased(paymentRequestId)

      expect(paymentRequestQuery.update.mock.calls[0][0].released).toBeInstanceOf(Date)
    })

    test('filters before updating', async () => {
      const order = []
      paymentRequestQuery.where.mockImplementation(() => { order.push('where'); return paymentRequestQuery })
      paymentRequestQuery.update.mockImplementation(async () => { order.push('update'); return 1 })

      await updatePaymentRequestReleased(paymentRequestId)

      expect(order).toEqual(['where', 'update'])
    })
  })

  describe('return value', () => {
    test('returns the number of updated rows', async () => {
      const result = await updatePaymentRequestReleased(paymentRequestId)

      expect(result).toBe(1)
    })

    test('returns 0 when no rows are updated', async () => {
      paymentRequestQuery.update.mockResolvedValue(0)

      const result = await updatePaymentRequestReleased(paymentRequestId)

      expect(result).toBe(0)
    })
  })

  describe('error handling', () => {
    test('rethrows when the update fails', async () => {
      paymentRequestQuery.update.mockRejectedValue(new Error('Update failed'))

      await expect(updatePaymentRequestReleased(paymentRequestId)).rejects.toThrow('Update failed')
    })
  })
})
