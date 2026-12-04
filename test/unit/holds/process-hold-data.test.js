const { processHoldData } = require('../../../app/holds/process-hold-data')

describe('processHoldData', () => {
  test('returns comma separated FRNs', async () => {
    await expect(processHoldData('1234567890,9876543210')).resolves.toEqual({ uploadData: ['1234567890', '9876543210'] })
  })

  test('returns a single FRN', async () => {
    await expect(processHoldData('1234567890')).resolves.toEqual({ uploadData: ['1234567890'] })
  })

  test.each([
    ['too short', '123'],
    ['too long', '12345678901'],
    ['not a number', 'ABCDEFGHIJ'],
    ['empty', '']
  ])('returns a validation error when an FRN is %s', async (_, frn) => {
    const { errors, uploadData } = await processHoldData(`1234567890,${frn}`)
    expect(uploadData).toBeUndefined()
    expect(errors.name).toBe('ValidationError')
    expect(errors.details[0].message).toBe('A provided FRN is not in the required format')
    expect(errors._original.frn).toBe(frn)
  })
})
