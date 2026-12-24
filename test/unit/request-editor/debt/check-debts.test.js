jest.mock('../../../../app/database', () => ({
  debtData: jest.fn()
}))
const { debtData } = require('../../../../app/database')

const { checkDebts } = require('../../../../app/request-editor/debt/check-debts')

describe('checkDebts', () => {
  let query
  let transaction
  let groupBuilder

  beforeEach(() => {
    jest.resetAllMocks()

    query = {
      where: jest.fn(),
      whereNull: jest.fn(),
      first: jest.fn()
    }
    query.where.mockReturnValue(query)
    query.whereNull.mockReturnValue(query)
    query.first.mockResolvedValue(undefined)

    debtData.mockReturnValue(query)
    transaction = { id: 'transaction' }

    groupBuilder = {
      where: jest.fn(),
      orWhere: jest.fn()
    }
    groupBuilder.where.mockReturnValue(groupBuilder)
    groupBuilder.orWhere.mockReturnValue(groupBuilder)
  })

  const runGroupedCallback = () => {
    const callback = query.where.mock.calls
      .map(call => call[0])
      .find(arg => typeof arg === 'function')
    callback.call(groupBuilder)
  }

  describe('when frn is not numeric', () => {
    test.each(['abc', '', undefined, null])('should return {} for frn %p', async (frn) => {
      const result = await checkDebts(1, frn, '123', '456', 100)

      expect(result).toEqual({})
    })

    test('should not query the database', async () => {
      await checkDebts(1, 'abc', '123', '456', 100, transaction)

      expect(debtData).not.toHaveBeenCalled()
    })
  })

  describe('query construction', () => {
    test('should query debtData with the transaction', async () => {
      await checkDebts(1, '1234567890', '123', '456', 100, transaction)

      expect(debtData).toHaveBeenCalledTimes(1)
      expect(debtData).toHaveBeenCalledWith(transaction)
    })

    test.each([undefined, null])('should pass undefined when transaction is %p', async (txn) => {
      await checkDebts(1, '1234567890', '123', '456', 100, txn)

      expect(debtData).toHaveBeenCalledWith(undefined)
    })

    test('should filter by schemeId, parsed frn and netValue', async () => {
      await checkDebts(1, '1234567890', '123', '456', 100, transaction)

      expect(query.where).toHaveBeenCalledWith({ schemeId: 1, frn: 1234567890, netValue: 100 })
    })

    test('should only include debt not already attached to a payment request', async () => {
      await checkDebts(1, '1234567890', '123', '456', 100, transaction)

      expect(query.whereNull).toHaveBeenCalledWith('paymentRequestId')
    })

    test('should take only the first match', async () => {
      await checkDebts(1, '1234567890', '123', '456', 100, transaction)

      expect(query.first).toHaveBeenCalledTimes(1)
    })
  })

  describe('reference matching', () => {
    test.each([
      ['exact reference', '123', '456', '%123', '%456'],
      ['exact secondary reference', '456', '123', '%456', '%123'],
      ['numeric reference with letters and leading zeros', 'A0123A', 'B0456B', '%123', '%456'],
      ['numeric secondary reference with letters and leading zeros', 'B0456B', 'A0123A', '%456', '%123']
    ])('should build the expected conditions for %s', async (_, reference, secondaryReference, likeRef, likeSecondary) => {
      await checkDebts(1, '1234567890', reference, secondaryReference, 100, transaction)
      runGroupedCallback()

      expect(groupBuilder.where).toHaveBeenCalledWith({ reference })
      expect(groupBuilder.orWhere).toHaveBeenCalledWith({ reference: secondaryReference })
      expect(groupBuilder.orWhere).toHaveBeenCalledWith('reference', 'like', likeRef)
      expect(groupBuilder.orWhere).toHaveBeenCalledWith('reference', 'like', likeSecondary)
    })

    test('should use the first run of digits in each reference', async () => {
      await checkDebts(1, '1234567890', 'A12B34', 'C56D78', 100, transaction)
      runGroupedCallback()

      expect(groupBuilder.orWhere).toHaveBeenCalledWith('reference', 'like', '%12')
      expect(groupBuilder.orWhere).toHaveBeenCalledWith('reference', 'like', '%56')
    })
  })

  describe('result handling', () => {
    test('should return the found record', async () => {
      const found = { debtDataId: 1, frn: 1234567890 }
      query.first.mockResolvedValue(found)

      const result = await checkDebts(1, '1234567890', '123', '456', 100, transaction)

      expect(result).toBe(found)
    })

    test.each([undefined, null])('should return null when no match is found (%p)', async (value) => {
      query.first.mockResolvedValue(value)

      const result = await checkDebts(1, '1234567890', 'A0123A', '456B', 100, transaction)

      expect(result).toBeNull()
    })

    test('should propagate database errors', async () => {
      query.first.mockRejectedValue(new Error('db failed'))

      await expect(checkDebts(1, '1234567890', '123', '456', 100, transaction))
        .rejects.toThrow('db failed')
    })
  })

  describe('invalid references', () => {
    test('should throw when reference has no digits', async () => {
      await expect(checkDebts(1, '1234567890', 'REF', '456', 100, transaction))
        .rejects.toThrow(TypeError)

      expect(debtData).not.toHaveBeenCalled()
    })

    test('should throw when secondary reference has no digits', async () => {
      await expect(checkDebts(1, '1234567890', '123', 'SEC', 100, transaction))
        .rejects.toThrow(TypeError)

      expect(debtData).not.toHaveBeenCalled()
    })
  })
})
