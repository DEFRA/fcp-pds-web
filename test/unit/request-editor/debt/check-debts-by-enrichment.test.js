jest.mock('../../../../app/database', () => ({
  debtData: jest.fn()
}))
const { debtData } = require('../../../../app/database')

const { checkDebtsByEnrichment } = require('../../../../app/request-editor/debt/check-debts-by-enrichment')

describe('checkDebtsByEnrichment', () => {
  let query
  let transaction
  let orWhereBuilder

  beforeEach(() => {
    jest.resetAllMocks()

    query = {
      where: jest.fn(),
      whereNotNull: jest.fn(),
      first: jest.fn()
    }
    query.where.mockReturnValue(query)
    query.whereNotNull.mockReturnValue(query)
    query.first.mockResolvedValue(undefined)

    debtData.mockReturnValue(query)
    transaction = { id: 'transaction' }

    orWhereBuilder = {
      where: jest.fn(),
      orWhere: jest.fn()
    }
    orWhereBuilder.where.mockReturnValue(orWhereBuilder)
    orWhereBuilder.orWhere.mockReturnValue(orWhereBuilder)
  })

  const runGroupedCallback = () => {
    const callback = query.where.mock.calls
      .map(call => call[0])
      .find(arg => typeof arg === 'function')
    callback.call(orWhereBuilder)
  }

  describe('when frn is not numeric', () => {
    test.each(['abc', '', undefined, null])('should return null for frn %p', async (frn) => {
      const result = await checkDebtsByEnrichment(frn, 'REF123', 'SEC456', 1000, transaction)

      expect(result).toBeNull()
    })

    test('should not query the database', async () => {
      await checkDebtsByEnrichment('abc', 'REF123', 'SEC456', 1000, transaction)

      expect(debtData).not.toHaveBeenCalled()
    })
  })

  describe('when frn is valid', () => {
    test('should query debtData with the transaction', async () => {
      await checkDebtsByEnrichment('1234567890', 'REF123', 'SEC456', 1000, transaction)

      expect(debtData).toHaveBeenCalledTimes(1)
      expect(debtData).toHaveBeenCalledWith(transaction)
    })

    test('should pass undefined when no transaction is provided', async () => {
      await checkDebtsByEnrichment('1234567890', 'REF123', 'SEC456', 1000)

      expect(debtData).toHaveBeenCalledWith(undefined)
    })

    test('should pass undefined when transaction is null', async () => {
      await checkDebtsByEnrichment('1234567890', 'REF123', 'SEC456', 1000, null)

      expect(debtData).toHaveBeenCalledWith(undefined)
    })

    test('should parse frn to an integer and filter by netValue', async () => {
      await checkDebtsByEnrichment('1234567890', 'REF123', 'SEC456', 1000, transaction)

      expect(query.where).toHaveBeenCalledWith({ frn: 1234567890, netValue: 1000 })
    })

    test('should require debtType and recoveryDate to be not null', async () => {
      await checkDebtsByEnrichment(1234567890, 'REF123', 'SEC456', 1000, transaction)

      expect(query.whereNotNull).toHaveBeenCalledWith('debtType')
      expect(query.whereNotNull).toHaveBeenCalledWith('recoveryDate')
    })

    test('should take only the first match', async () => {
      await checkDebtsByEnrichment(1234567890, 'REF123', 'SEC456', 1000, transaction)

      expect(query.first).toHaveBeenCalledTimes(1)
    })
  })

  describe('reference matching', () => {
    test('should match on exact references and numeric suffixes', async () => {
      await checkDebtsByEnrichment(1234567890, 'REF123', 'SEC456', 1000, transaction)
      runGroupedCallback()

      expect(orWhereBuilder.where).toHaveBeenCalledWith({ reference: 'REF123' })
      expect(orWhereBuilder.orWhere).toHaveBeenCalledWith({ reference: 'SEC456' })
      expect(orWhereBuilder.orWhere).toHaveBeenCalledWith('reference', 'like', '%123')
      expect(orWhereBuilder.orWhere).toHaveBeenCalledWith('reference', 'like', '%456')
    })

    test('should strip leading zeros from numeric parts', async () => {
      await checkDebtsByEnrichment(1234567890, 'REF00123', 'SEC00456', 1000, transaction)
      runGroupedCallback()

      expect(orWhereBuilder.orWhere).toHaveBeenCalledWith('reference', 'like', '%123')
      expect(orWhereBuilder.orWhere).toHaveBeenCalledWith('reference', 'like', '%456')
    })

    test('should use the first run of digits in each reference', async () => {
      await checkDebtsByEnrichment(1234567890, 'A12B34', 'C56D78', 1000, transaction)
      runGroupedCallback()

      expect(orWhereBuilder.orWhere).toHaveBeenCalledWith('reference', 'like', '%12')
      expect(orWhereBuilder.orWhere).toHaveBeenCalledWith('reference', 'like', '%56')
    })
  })

  describe('result handling', () => {
    test('should return the found record', async () => {
      const found = { debtDataId: 1, frn: 1234567890 }
      query.first.mockResolvedValue(found)

      const result = await checkDebtsByEnrichment(1234567890, 'REF123', 'SEC456', 1000, transaction)

      expect(result).toBe(found)
    })

    test.each([undefined, null])('should return null when query returns %p', async (value) => {
      query.first.mockResolvedValue(value)

      const result = await checkDebtsByEnrichment(1234567890, 'REF123', 'SEC456', 1000, transaction)

      expect(result).toBeNull()
    })

    test('should propagate database errors', async () => {
      query.first.mockRejectedValue(new Error('db failed'))

      await expect(checkDebtsByEnrichment(1234567890, 'REF123', 'SEC456', 1000, transaction))
        .rejects.toThrow('db failed')
    })
  })

  describe('invalid references', () => {
    test('should throw when reference has no digits', async () => {
      await expect(checkDebtsByEnrichment(1234567890, 'REF', 'SEC456', 1000, transaction))
        .rejects.toThrow(TypeError)

      expect(debtData).not.toHaveBeenCalled()
    })

    test('should throw when secondary reference has no digits', async () => {
      await expect(checkDebtsByEnrichment(1234567890, 'REF123', 'SEC', 1000, transaction))
        .rejects.toThrow(TypeError)

      expect(debtData).not.toHaveBeenCalled()
    })
  })
})
