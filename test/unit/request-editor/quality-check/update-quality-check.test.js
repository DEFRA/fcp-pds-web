jest.mock('../../../../app/database', () => ({
  qualityCheck: jest.fn()
}))

jest.mock('../../../../app/constants/request-editor/statuses', () => ({
  NOT_READY: 'Not ready'
}))

const { qualityCheck } = require('../../../../app/database')
const { updateQualityCheck } = require('../../../../app/request-editor/quality-check/update-quality-check')

describe('updateQualityCheck', () => {
  const paymentRequestId = 1

  let qualityCheckQuery
  let transaction

  beforeEach(() => {
    jest.clearAllMocks()

    transaction = { id: 'transaction' }

    qualityCheckQuery = {
      insert: jest.fn().mockResolvedValue([1])
    }
    qualityCheck.mockReturnValue(qualityCheckQuery)
  })

  describe('building the query', () => {
    test('uses the transaction when one is provided', async () => {
      await updateQualityCheck(paymentRequestId, transaction)

      expect(qualityCheck).toHaveBeenCalledTimes(1)
      expect(qualityCheck).toHaveBeenCalledWith(transaction)
    })

    test.each([undefined, null])('uses undefined when the transaction is %p', async (emptyTransaction) => {
      await updateQualityCheck(paymentRequestId, emptyTransaction)

      expect(qualityCheck).toHaveBeenCalledWith(undefined)
    })

    test('uses undefined when no transaction argument is passed', async () => {
      await updateQualityCheck(paymentRequestId)

      expect(qualityCheck).toHaveBeenCalledWith(undefined)
    })

    test('inserts a quality check with the paymentRequestId and NOT_READY status', async () => {
      await updateQualityCheck(paymentRequestId, transaction)

      expect(qualityCheckQuery.insert).toHaveBeenCalledTimes(1)
      expect(qualityCheckQuery.insert).toHaveBeenCalledWith({
        paymentRequestId,
        status: 'Not ready'
      })
    })

    test('inserts the provided paymentRequestId', async () => {
      await updateQualityCheck(42, transaction)

      expect(qualityCheckQuery.insert).toHaveBeenCalledWith(
        expect.objectContaining({ paymentRequestId: 42 })
      )
    })
  })

  describe('return value', () => {
    test('returns undefined', async () => {
      const result = await updateQualityCheck(paymentRequestId, transaction)

      expect(result).toBeUndefined()
    })
  })

  describe('error handling', () => {
    test('rethrows when the insert fails', async () => {
      qualityCheckQuery.insert.mockRejectedValue(new Error('Insert failed'))

      await expect(updateQualityCheck(paymentRequestId, transaction)).rejects.toThrow('Insert failed')
    })

    test('rethrows when creating the query fails', async () => {
      qualityCheck.mockImplementation(() => { throw new Error('Query failed') })

      await expect(updateQualityCheck(paymentRequestId, transaction)).rejects.toThrow('Query failed')
    })
  })
})
