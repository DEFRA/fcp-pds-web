const { groupHoldCategoriesByScheme } = require('../../../app/holds/group-hold-categories-by-scheme')

describe('groupHoldCategoriesByScheme', () => {
  test('groups and sorts schemes and their categories by name', () => {
    const result = groupHoldCategoriesByScheme([
      { holdCategoryId: 1, name: 'Zeta', schemeId: 2, schemeName: 'SFI' },
      { holdCategoryId: 2, name: 'Alpha', schemeId: 2, schemeName: 'SFI' },
      { holdCategoryId: 3, name: 'Debt', schemeId: 1, schemeName: 'BPS' }
    ])

    expect(result).toEqual([
      { schemeId: 1, schemeName: 'BPS', holdCategories: [{ holdCategoryId: 3, holdCategoryName: 'Debt' }] },
      {
        schemeId: 2,
        schemeName: 'SFI',
        holdCategories: [
          { holdCategoryId: 2, holdCategoryName: 'Alpha' },
          { holdCategoryId: 1, holdCategoryName: 'Zeta' }
        ]
      }
    ])
  })

  test('returns an empty list for no categories', () => {
    expect(groupHoldCategoriesByScheme([])).toEqual([])
  })
})
