const { mapHoldCategoriesToRadios } = require('../../../app/holds/map-hold-categories-to-radios')

describe('mapHoldCategoriesToRadios', () => {
  const schemes = [{ id: 1, name: 'BPS' }, { id: 2, name: 'SFI' }, { id: 3, name: 'Empty' }]
  const categories = [
    { holdCategoryId: 10, name: 'OUTSTANDING debt', schemeId: 1 },
    { holdCategoryId: 20, name: 'bank account anomaly', schemeId: 2 },
    { holdCategoryId: 21, name: 'Other', schemeId: 2 }
  ]

  test('groups categories under each scheme with capitalised text', () => {
    expect(mapHoldCategoriesToRadios(schemes, categories)).toEqual([
      { scheme: schemes[0], radios: [{ id: '1_Outstanding debt_id', value: 10, text: 'Outstanding debt' }] },
      {
        scheme: schemes[1],
        radios: [
          { id: '2_Bank account anomaly_id', value: 20, text: 'Bank account anomaly' },
          { id: '2_Other_id', value: 21, text: 'Other' }
        ]
      },
      { scheme: schemes[2], radios: [] }
    ])
  })

  test('returns an empty list when there are no schemes', () => {
    expect(mapHoldCategoriesToRadios([], categories)).toEqual([])
  })
})
