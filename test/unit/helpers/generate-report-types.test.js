const { generateReportTypes } = require('../../../app/helpers/generate-report-types')

describe('generateReportTypes', () => {
  test('should return the available generate report types', () => {
    const result = generateReportTypes()

    expect(result).toEqual({
      'Generate a payment request statuses report': 'generate-payment-request-statuses',
      'Generate an AP-AR listing report': 'generate-ap-ar-listing-report'
    })
  })

  test('should return a new object on each call', () => {
    const firstResult = generateReportTypes()
    const secondResult = generateReportTypes()

    expect(firstResult).toEqual(secondResult)
    expect(firstResult).not.toBe(secondResult)
  })
})
