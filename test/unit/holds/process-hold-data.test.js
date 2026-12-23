const { processHoldData } = require('../../../app/holds/process-hold-data')

describe('processHoldData', () => {
  test('returns comma separated FRNs', async () => {
    await expect(processHoldData('1234567890,9876543210')).resolves.toEqual({ uploadData: ['1234567890', '9876543210'] })
  })

  test('returns a single FRN', async () => {
    await expect(processHoldData('1234567890')).resolves.toEqual({ uploadData: ['1234567890'] })
  })

  test.each([
    ['too short', '123', 'FRN must be between 1000000000 and 9999999999'],
    ['too long', '12345678901', 'FRN must be between 1000000000 and 9999999999'],
    ['not a number', 'ABCDEFGHIJ', 'FRN must only include numbers'],
    ['empty', '', 'FRN must only include numbers']
  ])('returns a validation error when an FRN is %s', async (_, frn, message) => {
    const { errors, uploadData } = await processHoldData(`1234567890,${frn}`)
    expect(uploadData).toBeUndefined()
    expect(errors.name).toBe('ValidationError')
    expect(errors.details[0].message).toBe(message)
    expect(errors._original.frn).toBe(frn)
  })
})
