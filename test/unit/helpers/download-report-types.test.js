const { downloadReportTypes } = require('../../../app/helpers/download-report-types')

describe('downloadReportTypes', () => {
  test('should return the available download report types', () => {
    const result = downloadReportTypes()

    expect(result).toEqual({
      'Request Editor report': 'request-editor-report',
      'Suppressed payment requests': 'suppressed-payments'
    })
  })

  test('should return a new object on each call', () => {
    const firstResult = downloadReportTypes()
    const secondResult = downloadReportTypes()

    expect(firstResult).toEqual(secondResult)
    expect(firstResult).not.toBe(secondResult)
  })
})
