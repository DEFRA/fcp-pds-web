jest.mock('../../../app/storage', () => ({
  getReportsByYearAndType: jest.fn()
}))

const { formatFileSize, getFileType, getStatusReportResults, getStatusReportTypeItems } = require('../../../app/statements/status-reports')
const { getReportsByYearAndType } = require('../../../app/storage')

describe('status-reports', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('getStatusReportTypeItems', () => {
    test('returns every status report type', () => {
      expect(getStatusReportTypeItems()).toEqual([
        { value: 'sustainable-farming-incentive', text: 'SFI-23' },
        { value: 'delinked-payment-statement', text: 'Delinked' }
      ])
    })
  })

  describe('formatFileSize', () => {
    test.each([
      [512, '512 B'],
      [10240, '10.0 KB'],
      [5242880, '5.0 MB'],
      [2147483648, '2.0 GB'],
      [0, '0 B'],
      [-1024, '0 B'],
      ['not-a-number', '0 B']
    ])('formats %p as %s', (bytes, expected) => {
      expect(formatFileSize(bytes)).toBe(expected)
    })
  })

  describe('getFileType', () => {
    test.each([
      ['reports/report.csv', 'CSV'],
      ['guidance.pdf', 'PDF'],
      ['report-no-extension', 'CSV'],
      [undefined, 'CSV']
    ])('returns the file type for %p', (name, expected) => {
      expect(getFileType(name)).toBe(expected)
    })
  })

  describe('getStatusReportResults', () => {
    test('returns report rows sorted newest first', async () => {
      getReportsByYearAndType.mockResolvedValue([
        { name: 'reports/sfi-2025-01-14.csv', date: new Date('2025-01-14'), contentLength: 2097152 },
        { name: 'reports/sfi-2025-01-15.csv', date: new Date('2025-01-15'), contentLength: 5242880 }
      ])

      const result = await getStatusReportResults('sustainable-farming-incentive')

      expect(getReportsByYearAndType).toHaveBeenCalledWith(null, 'sustainable-farming-incentive')
      expect(result).toEqual({
        reportTitle: 'SFI-23 statement status reports',
        schemeName: 'SFI-23',
        reportRows: [
          {
            date: '15 January 2025',
            fileType: 'CSV',
            fileSize: '5.0 MB',
            prepareHref: '/status-report/download/prepare?file-name=reports%2Fsfi-2025-01-15.csv&scheme=SFI-23'
          },
          {
            date: '14 January 2025',
            fileType: 'CSV',
            fileSize: '2.0 MB',
            prepareHref: '/status-report/download/prepare?file-name=reports%2Fsfi-2025-01-14.csv&scheme=SFI-23'
          }
        ]
      })
    })

    test('uses the raw type as the scheme name for unknown types', async () => {
      getReportsByYearAndType.mockResolvedValue([])

      const result = await getStatusReportResults('unknown-type')

      expect(result).toEqual({
        reportTitle: 'unknown-type statement status reports',
        schemeName: 'unknown-type',
        reportRows: []
      })
    })
  })
})
