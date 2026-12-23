jest.mock('../../../app/api')

const { getSchemeNames } = require('ffc-pay-schemes')
const { getProcessingData } = require('../../../app/api')
const { getHolds } = require('../../../app/holds/get-holds')

const { BPS, SFI } = getSchemeNames()

const buildHold = (overrides = {}) => ({
  holdId: 1,
  frn: '1234567890',
  holdCategoryName: 'Outstanding debt',
  holdCategorySchemeName: SFI,
  marketingYear: '2024',
  agreementNumber: 'A123',
  contractNumber: 'C123',
  dateTimeAdded: '2024-08-19T12:34:56Z',
  dateTimeClosed: null,
  ...overrides
})

describe('getHolds', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  test('requests all payment holds from the processing service', async () => {
    getProcessingData.mockResolvedValue({ payload: { paymentHolds: [] } })
    await getHolds()
    expect(getProcessingData).toHaveBeenCalledWith('/payment-holds')
  })

  test('returns an empty array when no holds are returned', async () => {
    getProcessingData.mockResolvedValue({ payload: {} })
    expect(await getHolds()).toEqual([])
  })

  test('excludes closed holds', async () => {
    getProcessingData.mockResolvedValue({
      payload: {
        paymentHolds: [
          buildHold({ holdId: 1 }),
          buildHold({ holdId: 2, dateTimeClosed: '2024-08-20T12:00:00Z' })
        ]
      }
    })
    const holds = await getHolds()
    expect(holds.map(hold => hold.holdId)).toEqual([1])
  })

  test('formats the date added', async () => {
    getProcessingData.mockResolvedValue({ payload: { paymentHolds: [buildHold({ dateTimeAdded: '2024-08-19T12:34:56' })] } })
    const [hold] = await getHolds()
    expect(hold.dateTimeAdded).toBe('19/08/2024 12:34')
  })

  test('fully populated holds cannot be removed', async () => {
    getProcessingData.mockResolvedValue({ payload: { paymentHolds: [buildHold()] } })
    const [hold] = await getHolds()
    expect(hold.canBeRemoved).toBeUndefined()
  })

  test('replaces missing optional fields with "All" and allows removal for non-BPS holds', async () => {
    getProcessingData.mockResolvedValue({
      payload: { paymentHolds: [buildHold({ marketingYear: null, agreementNumber: null, contractNumber: undefined })] }
    })
    const [hold] = await getHolds()
    expect(hold).toMatchObject({ marketingYear: 'All', agreementNumber: 'All', contractNumber: 'All', canBeRemoved: true })
  })

  test('BPS holds can only be removed when marketing year is missing', async () => {
    getProcessingData.mockResolvedValue({
      payload: {
        paymentHolds: [
          buildHold({ holdId: 1, holdCategorySchemeName: BPS, agreementNumber: null }),
          buildHold({ holdId: 2, holdCategorySchemeName: BPS, marketingYear: null })
        ]
      }
    })
    const [agreementMissing, yearMissing] = await getHolds()
    expect(agreementMissing.agreementNumber).toBe('All')
    expect(agreementMissing.canBeRemoved).toBeUndefined()
    expect(yearMissing.canBeRemoved).toBe(true)
  })

  test('does not mutate the API response', async () => {
    const original = buildHold({ marketingYear: null })
    getProcessingData.mockResolvedValue({ payload: { paymentHolds: [original] } })
    await getHolds()
    expect(original.marketingYear).toBeNull()
    expect(original.dateTimeAdded).toBe('2024-08-19T12:34:56Z')
  })
})
