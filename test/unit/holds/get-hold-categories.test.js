jest.mock('../../../app/api')

const { getProcessingData } = require('../../../app/api')
const { getHoldCategories, findHoldCategory } = require('../../../app/holds/get-hold-categories')

const categories = [
  { holdCategoryId: 3, name: 'Zebra', schemeId: 2, schemeName: 'SFI' },
  { holdCategoryId: 1, name: 'Apple', schemeId: 1, schemeName: 'BPS' },
  { holdCategoryId: 2, name: 'Mango', schemeId: 2, schemeName: 'SFI' }
]

describe('getHoldCategories', () => {
  beforeEach(() => {
    jest.clearAllMocks()
    getProcessingData.mockResolvedValue({ payload: { paymentHoldCategories: categories } })
  })

  test('requests hold categories from the processing service', async () => {
    await getHoldCategories()
    expect(getProcessingData).toHaveBeenCalledWith('/payment-hold-categories')
  })

  test('returns categories sorted by name', async () => {
    const { paymentHoldCategories } = await getHoldCategories()
    expect(paymentHoldCategories.map(c => c.name)).toEqual(['Apple', 'Mango', 'Zebra'])
  })

  test('returns the distinct schemes sorted by name', async () => {
    const { schemes } = await getHoldCategories()
    expect(schemes).toEqual([{ id: 1, name: 'BPS' }, { id: 2, name: 'SFI' }])
  })

  test('handles a missing category list', async () => {
    getProcessingData.mockResolvedValue({ payload: {} })
    expect(await getHoldCategories()).toEqual({ schemes: [], paymentHoldCategories: [] })
  })
})

describe('findHoldCategory', () => {
  test('matches the id regardless of type', () => {
    expect(findHoldCategory(categories, '2')).toBe(categories[2])
  })

  test('returns undefined when there is no match', () => {
    expect(findHoldCategory(categories, 99)).toBeUndefined()
  })
})
