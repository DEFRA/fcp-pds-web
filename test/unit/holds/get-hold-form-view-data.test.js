jest.mock('../../../app/api')

const { getProcessingData } = require('../../../app/api')
const { getHoldFormViewData } = require('../../../app/holds/get-hold-form-view-data')

describe('getHoldFormViewData', () => {
  beforeEach(() => {
    getProcessingData.mockResolvedValue({
      payload: { paymentHoldCategories: [{ holdCategoryId: 7, name: 'Debt', schemeId: 1, schemeName: 'SFI' }] }
    })
  })

  test('returns radios and no selection by default', async () => {
    const data = await getHoldFormViewData()
    expect(data.holdCategoryRadios).toHaveLength(1)
    expect(data.selectScheme).toBeUndefined()
    expect(data.selectHoldCategoryId).toBeUndefined()
  })

  test('returns the scheme of the selected category', async () => {
    const data = await getHoldFormViewData('7')
    expect(data.selectScheme).toBe('SFI')
    expect(data.selectHoldCategoryId).toBe('7')
  })
})
