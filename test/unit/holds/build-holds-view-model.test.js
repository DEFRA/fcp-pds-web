const { buildHoldsViewModel } = require('../../../app/holds/build-holds-view-model')

describe('buildHoldsViewModel', () => {
  const results = { paymentHolds: [{ holdId: 1 }], numberOfHolds: 250, page: 2, perPage: 100 }

  test('calculates total pages and returns the results with filters', () => {
    const model = buildHoldsViewModel({ results, page: 2, perPage: 100, frn: 1234567890, schemeName: 'SFI 23' })
    expect(model).toMatchObject({
      paymentHolds: [{ holdId: 1 }],
      numberOfHolds: 250,
      frn: 1234567890,
      schemeName: 'SFI 23',
      page: 2,
      perPage: 100,
      totalPages: 3,
      extraQuery: '&frn=1234567890&name=SFI%2023'
    })
  })

  test('builds pagination links that keep the filters', () => {
    const model = buildHoldsViewModel({ results, page: 1, perPage: 100, schemeName: 'SFI' })
    expect(model.paginationItems[1].href).toBe('?page=2&perPage=100&name=SFI')
  })

  test('omits empty filters from the extra query', () => {
    expect(buildHoldsViewModel({ results, page: 1, perPage: 100 }).extraQuery).toBe('')
  })
})
