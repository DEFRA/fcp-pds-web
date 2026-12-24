jest.mock('../../app/api', () => ({
  getProcessingData: jest.fn()
}))

jest.mock('ffc-pay-schemes', () => ({
  getSchemeNames: jest.fn(() => ({
    BPS: 'BPS'
  }))
}))

const { getProcessingData } = require('../../app/api')
const { getHolds, getHoldCategories } = require('../../app/holds')

describe('holds', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('getHolds', () => {
    test('should request holds with default pagination', async () => {
      getProcessingData.mockResolvedValue({
        payload: {
          paymentHolds: []
        }
      })

      await getHolds()

      expect(getProcessingData).toHaveBeenCalledWith(
        '/payment-holds?page=1&pageSize=100'
      )
    })

    test('should request holds with custom pagination', async () => {
      getProcessingData.mockResolvedValue({
        payload: {
          paymentHolds: []
        }
      })

      await getHolds(2, 50)

      expect(getProcessingData).toHaveBeenCalledWith(
        '/payment-holds?page=2&pageSize=50'
      )
    })

    test('should request holds without pagination when disabled', async () => {
      getProcessingData.mockResolvedValue({
        payload: {
          paymentHolds: []
        }
      })

      await getHolds(1, 100, false)

      expect(getProcessingData).toHaveBeenCalledWith(
        '/payment-holds'
      )
    })

    test('should return only open holds', async () => {
      getProcessingData.mockResolvedValue({
        payload: {
          paymentHolds: [
            {
              id: 1,
              dateTimeAdded: '2025-01-01T10:30:00Z',
              dateTimeClosed: null,
              marketingYear: '2025',
              agreementNumber: 'AGR123',
              contractNumber: 'CON123',
              holdCategorySchemeName: 'BPS'
            },
            {
              id: 2,
              dateTimeAdded: '2025-01-02T10:30:00Z',
              dateTimeClosed: '2025-01-03T10:30:00Z'
            }
          ]
        }
      })

      const result = await getHolds()

      expect(result).toHaveLength(1)
      expect(result[0].id).toBe(1)
      expect(result[0].dateTimeAdded).toBe('01/01/2025 10:30')
    })

    test('should replace missing fields with All', async () => {
      getProcessingData.mockResolvedValue({
        payload: {
          paymentHolds: [
            {
              id: 1,
              dateTimeAdded: '2025-01-01T10:30:00Z',
              dateTimeClosed: null,
              holdCategorySchemeName: 'OTHER'
            }
          ]
        }
      })

      const result = await getHolds()

      expect(result[0].marketingYear).toBe('All')
      expect(result[0].agreementNumber).toBe('All')
      expect(result[0].contractNumber).toBe('All')
      expect(result[0].canBeRemoved).toBe(true)
    })

    test('should not mark BPS holds removable when only agreement and contract are missing', async () => {
      getProcessingData.mockResolvedValue({
        payload: {
          paymentHolds: [
            {
              id: 1,
              dateTimeAdded: '2025-01-01T10:30:00Z',
              dateTimeClosed: null,
              holdCategorySchemeName: 'BPS',
              marketingYear: '2025'
            }
          ]
        }
      })

      const result = await getHolds()

      expect(result[0].agreementNumber).toBe('All')
      expect(result[0].contractNumber).toBe('All')
      expect(result[0].canBeRemoved).toBeUndefined()
    })

    test('should mark BPS holds removable when marketingYear is missing', async () => {
      getProcessingData.mockResolvedValue({
        payload: {
          paymentHolds: [
            {
              id: 1,
              dateTimeAdded: '2025-01-01T10:30:00Z',
              dateTimeClosed: null,
              holdCategorySchemeName: 'BPS'
            }
          ]
        }
      })

      const result = await getHolds()

      expect(result[0].marketingYear).toBe('All')
      expect(result[0].canBeRemoved).toBe(true)
    })

    test('should return undefined when paymentHolds is missing', async () => {
      getProcessingData.mockResolvedValue({
        payload: {}
      })

      const result = await getHolds()

      expect(result).toBeUndefined()
    })
  })

  describe('getHoldCategories', () => {
    test('should request hold categories', async () => {
      getProcessingData.mockResolvedValue({
        payload: {
          paymentHoldCategories: []
        }
      })

      await getHoldCategories()

      expect(getProcessingData).toHaveBeenCalledWith(
        '/payment-hold-categories'
      )
    })

    test('should sort categories alphabetically by name', async () => {
      getProcessingData.mockResolvedValue({
        payload: {
          paymentHoldCategories: [
            { schemeId: 2, schemeName: 'Zebra', name: 'Z category' },
            { schemeId: 1, schemeName: 'Alpha', name: 'A category' }
          ]
        }
      })

      const result = await getHoldCategories()

      expect(result.paymentHoldCategories.map(x => x.name)).toEqual([
        'A category',
        'Z category'
      ])
    })

    test('should return unique schemes sorted alphabetically', async () => {
      getProcessingData.mockResolvedValue({
        payload: {
          paymentHoldCategories: [
            { schemeId: 2, schemeName: 'Zebra', name: 'Category Z' },
            { schemeId: 1, schemeName: 'Alpha', name: 'Category A' },
            { schemeId: 1, schemeName: 'Alpha', name: 'Category B' }
          ]
        }
      })

      const result = await getHoldCategories()

      expect(result.schemes).toEqual([
        { id: 1, name: 'Alpha' },
        { id: 2, name: 'Zebra' }
      ])
    })

    test('should return empty arrays when there are no categories', async () => {
      getProcessingData.mockResolvedValue({
        payload: {
          paymentHoldCategories: []
        }
      })

      const result = await getHoldCategories()

      expect(result).toEqual({
        schemes: [],
        paymentHoldCategories: []
      })
    })
  })
})
