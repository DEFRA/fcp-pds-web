jest.mock('../../../../app/database', () => ({
  qualityCheck: jest.fn()
}))

const { qualityCheck } = require('../../../../app/database')
const { updateQualityCheckStatus } = require('../../../../app/request-editor/quality-check/update-quality-check-status')

describe('updateQualityCheckStatus', () => {
  const now = new Date('2026-12-08T10:00:00.000Z')
  const paymentRequestId = 1
  const newStatus = 'Passed'

  let qualityCheckQuery
  let transaction

  beforeEach(() => {
    jest.clearAllMocks()
    jest.useFakeTimers().setSystemTime(now)

    transaction = { id: 'transaction' }

    qualityCheckQuery = {
      where: jest.fn(),
      update: jest.fn().mockResolvedValue(1)
    }
    qualityCheckQuery.where.mockReturnValue(qualityCheckQuery)

    qualityCheck.mockReturnValue(qualityCheckQuery)
  })

  afterEach(() => {
    jest.useRealTimers()
  })

  describe('building the query', () => {
    test('uses the transaction when one is provided', async () => {
      await updateQualityCheckStatus(paymentRequestId, newStatus, transaction)

      expect(qualityCheck).toHaveBeenCalledTimes(1)
      expect(qualityCheck).toHaveBeenCalledWith(transaction)
    })

    test.each([undefined, null])('uses undefined when the transaction is %p', async (emptyTransaction) => {
      await updateQualityCheckStatus(paymentRequestId, newStatus, emptyTransaction)

      expect(qualityCheck).toHaveBeenCalledWith(undefined)
    })

    test('filters by paymentRequestId', async () => {
      await updateQualityCheckStatus(paymentRequestId, newStatus, transaction)

      expect(qualityCheckQuery.where).toHaveBeenCalledTimes(1)
      expect(qualityCheckQuery.where).toHaveBeenCalledWith({ paymentRequestId })
    })

    test('updates the status and checkedDate', async () => {
      await updateQualityCheckStatus(paymentRequestId, newStatus, transaction)

      expect(qualityCheckQuery.update).toHaveBeenCalledTimes(1)
      expect(qualityCheckQuery.update).toHaveBeenCalledWith({ status: newStatus, checkedDate: now })
    })

    test('sets checkedDate to a Date instance', async () => {
      await updateQualityCheckStatus(paymentRequestId, newStatus, transaction)

      expect(qualityCheckQuery.update.mock.calls[0][0].checkedDate).toBeInstanceOf(Date)
    })

    test('filters before updating', async () => {
      const order = []
      qualityCheckQuery.where.mockImplementation(() => { order.push('where'); return qualityCheckQuery })
      qualityCheckQuery.update.mockImplementation(async () => { order.push('update'); return 1 })

      await updateQualityCheckStatus(paymentRequestId, newStatus, transaction)

      expect(order).toEqual(['where', 'update'])
    })
  })

  describe('return value', () => {
    test('returns the number of updated rows', async () => {
      const result = await updateQualityCheckStatus(paymentRequestId, newStatus, transaction)

      expect(result).toBe(1)
    })

    test('returns 0 when no rows are updated', async () => {
      qualityCheckQuery.update.mockResolvedValue(0)

      const result = await updateQualityCheckStatus(paymentRequestId, newStatus, transaction)

      expect(result).toBe(0)
    })
  })

  describe('error handling', () => {
    test('rethrows when the update fails', async () => {
      qualityCheckQuery.update.mockRejectedValue(new Error('Update failed'))

      await expect(updateQualityCheckStatus(paymentRequestId, newStatus, transaction)).rejects.toThrow('Update failed')
    })
  })
})
