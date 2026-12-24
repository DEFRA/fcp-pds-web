jest.mock('../../../../app/database', () => ({
  debtData: jest.fn()
}))
const { debtData } = require('../../../../app/database')

jest.mock('../../../../app/constants/tables', () => ({
  scheme: 'schemes',
  debtData: 'debtData'
}))

jest.mock('../../../../app/helpers/computed-field-functions', () => ({
  addDebtDataFields: jest.fn()
}))
const { addDebtDataFields } = require('../../../../app/helpers/computed-field-functions')

const { getDebts } = require('../../../../app/request-editor/debt/get-debts')

const createQuery = (rows = [], countResult = { count: 0 }) => {
  const query = {
    leftJoin: jest.fn(),
    where: jest.fn(),
    whereNull: jest.fn(),
    select: jest.fn(),
    orderBy: jest.fn(),
    limit: jest.fn(),
    offset: jest.fn(),
    count: jest.fn(),
    first: jest.fn().mockResolvedValue(countResult),
    then: (resolve, reject) => Promise.resolve(rows).then(resolve, reject)
  }
  const chainable = ['leftJoin', 'where', 'whereNull', 'select', 'orderBy', 'limit', 'offset', 'count']
  chainable.forEach(method => query[method].mockReturnValue(query))
  return query
}

describe('getDebts', () => {
  let rowsQuery
  let countQuery

  const setup = (rows = [], countResult = { count: rows.length }) => {
    rowsQuery = createQuery(rows)
    countQuery = createQuery([], countResult)
    debtData.mockReset()
    debtData.mockReturnValueOnce(rowsQuery).mockReturnValueOnce(countQuery)
  }

  beforeEach(() => {
    jest.resetAllMocks()
    addDebtDataFields.mockImplementation(debt => ({ ...debt, netValueText: 'text' }))
    setup()
  })

  describe('query construction', () => {
    test('should build separate queries for rows and count', async () => {
      await getDebts()

      expect(debtData).toHaveBeenCalledTimes(2)
    })

    test.each([
      ['rows', () => rowsQuery],
      ['count', () => countQuery]
    ])('should left join schemes in the %s query', async (_, getQuery) => {
      await getDebts()

      expect(getQuery().leftJoin).toHaveBeenCalledWith('schemes', 'schemes.schemeId', 'debtData.schemeId')
    })

    test.each([
      ['rows', () => rowsQuery],
      ['count', () => countQuery]
    ])('should exclude manual enrichment in the %s query', async (_, getQuery) => {
      await getDebts()

      expect(getQuery().where).toHaveBeenCalledWith('debtData.reference', 'not like', 'Manual enrichment')
    })

    test('should select debt columns and scheme name', async () => {
      await getDebts()

      expect(rowsQuery.select).toHaveBeenCalledWith(
        'debtData.debtDataId',
        'debtData.frn',
        'debtData.reference',
        'debtData.netValue',
        'debtData.debtType',
        'debtData.recoveryDate',
        'debtData.createdBy',
        'debtData.attachedDate',
        'debtData.paymentRequestId',
        'debtData.createdDate',
        { schemeName: 'schemes.name' }
      )
    })

    test('should order newest first', async () => {
      await getDebts()

      expect(rowsQuery.orderBy).toHaveBeenCalledWith('debtData.createdDate', 'desc')
    })

    test('should count all rows with first()', async () => {
      await getDebts()

      expect(countQuery.count).toHaveBeenCalledWith({ count: '*' })
      expect(countQuery.first).toHaveBeenCalledTimes(1)
    })
  })

  describe('attached filter', () => {
    test.each([
      ['rows', () => rowsQuery],
      ['count', () => countQuery]
    ])('should only include unattached debt by default in the %s query', async (_, getQuery) => {
      await getDebts()

      expect(getQuery().whereNull).toHaveBeenCalledWith('debtData.paymentRequestId')
    })

    test('should not filter on paymentRequestId when includeAttached is true', async () => {
      await getDebts({ includeAttached: true })

      expect(rowsQuery.whereNull).not.toHaveBeenCalled()
      expect(countQuery.whereNull).not.toHaveBeenCalled()
    })
  })

  describe('frn and scheme filters', () => {
    test('should not apply frn or scheme filters by default', async () => {
      await getDebts()

      expect(rowsQuery.where).toHaveBeenCalledTimes(1)
      expect(countQuery.where).toHaveBeenCalledTimes(1)
    })

    test.each([
      ['rows', () => rowsQuery],
      ['count', () => countQuery]
    ])('should filter by frn as a string in the %s query', async (_, getQuery) => {
      await getDebts({ frn: 1234567891 })

      expect(getQuery().where).toHaveBeenCalledWith('debtData.frn', '1234567891')
    })

    test.each([
      ['rows', () => rowsQuery],
      ['count', () => countQuery]
    ])('should filter by scheme name in the %s query', async (_, getQuery) => {
      await getDebts({ scheme: 'SFI' })

      expect(getQuery().where).toHaveBeenCalledWith('schemes.name', 'SFI')
    })

    test('should apply both frn and scheme filters together', async () => {
      await getDebts({ frn: 1234567891, scheme: 'SFI' })

      expect(rowsQuery.where).toHaveBeenCalledWith('debtData.frn', '1234567891')
      expect(rowsQuery.where).toHaveBeenCalledWith('schemes.name', 'SFI')
    })
  })

  describe('pagination', () => {
    test('should apply default limit and offset', async () => {
      await getDebts()

      expect(rowsQuery.limit).toHaveBeenCalledWith(2500)
      expect(rowsQuery.offset).toHaveBeenCalledWith(0)
    })

    test('should calculate offset from page and pageSize', async () => {
      await getDebts({ page: 2, pageSize: 1 })

      expect(rowsQuery.limit).toHaveBeenCalledWith(1)
      expect(rowsQuery.offset).toHaveBeenCalledWith(1)
    })

    test('should not paginate when usePagination is false', async () => {
      await getDebts({ usePagination: false })

      expect(rowsQuery.limit).not.toHaveBeenCalled()
      expect(rowsQuery.offset).not.toHaveBeenCalled()
    })

    test('should never paginate the count query', async () => {
      await getDebts({ page: 2, pageSize: 1 })

      expect(countQuery.limit).not.toHaveBeenCalled()
      expect(countQuery.offset).not.toHaveBeenCalled()
    })
  })

  describe('result mapping', () => {
    test('should return the count as a number', async () => {
      setup([], { count: '7' })

      const result = await getDebts()

      expect(result.count).toBe(7)
    })

    test('should report the full count independent of the rows returned', async () => {
      setup([{ debtDataId: 1, reference: 'REF1', schemeName: 'SFI' }], { count: 2 })

      const result = await getDebts({ page: 2, pageSize: 1 })

      expect(result.count).toBe(2)
      expect(result.rows).toHaveLength(1)
    })

    test('should add computed fields and nest the scheme name', async () => {
      setup([{ debtDataId: 1, reference: 'REF1', schemeName: 'SFI' }])

      const { rows } = await getDebts()

      expect(addDebtDataFields).toHaveBeenCalledWith({ debtDataId: 1, reference: 'REF1' })
      expect(rows).toEqual([
        { debtDataId: 1, reference: 'REF1', netValueText: 'text', schemes: { name: 'SFI' } }
      ])
    })

    test('should not leave schemeName on the returned rows', async () => {
      setup([{ debtDataId: 1, schemeName: 'SFI' }])

      const { rows } = await getDebts()

      expect(rows[0]).not.toHaveProperty('schemeName')
    })

    test('should preserve row order', async () => {
      setup([
        { debtDataId: 2, reference: 'REF2', schemeName: 'CS' },
        { debtDataId: 1, reference: 'REF1', schemeName: 'SFI' }
      ])

      const { rows } = await getDebts()

      expect(rows.map(x => x.reference)).toEqual(['REF2', 'REF1'])
    })

    test('should return no rows when nothing matches', async () => {
      setup([], { count: 0 })

      const result = await getDebts()

      expect(result).toEqual({ count: 0, rows: [] })
    })

    test('should set scheme name to undefined for debt without a scheme', async () => {
      setup([{ debtDataId: 1, schemeName: null }])

      const { rows } = await getDebts()

      expect(rows[0].schemes).toEqual({ name: null })
    })
  })

  describe('error handling', () => {
    test('should propagate errors from the count query', async () => {
      countQuery.first.mockRejectedValue(new Error('count failed'))

      await expect(getDebts()).rejects.toThrow('count failed')
    })

    test('should propagate errors from the rows query', async () => {
      rowsQuery.then = (resolve, reject) => Promise.reject(new Error('rows failed')).then(resolve, reject)

      await expect(getDebts()).rejects.toThrow('rows failed')
    })
  })
})
