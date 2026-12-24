jest.mock('../../../app/routes/schemas/request-editor/date')

const dateSchema = require('../../../app/routes/schemas/request-editor/date')
const { validateDate } = require('../../../app/helpers/validate-date')

describe('validateDate', () => {
  const received = new Date('2026-01-01')

  beforeEach(() => {
    jest.resetAllMocks()
    dateSchema.mockReturnValue({ error: undefined })
  })

  describe('schema call', () => {
    test('passes a yyyy-mm-dd date and the received date to the schema', async () => {
      await validateDate({ day: '07', month: '11', year: '2026' }, received)

      expect(dateSchema).toHaveBeenCalledWith({ date: '2026-11-07' }, received)
    })

    test('pads single digit day and month', async () => {
      await validateDate({ day: '7', month: '1', year: '2026' }, received)

      expect(dateSchema).toHaveBeenCalledWith({ date: '2026-01-07' }, received)
    })

    test('accepts numeric day and month', async () => {
      await validateDate({ day: 3, month: 4, year: '2026' }, received)

      expect(dateSchema).toHaveBeenCalledWith({ date: '2026-04-03' }, received)
    })

    test('calls the schema once', async () => {
      await validateDate({ day: '07', month: '11', year: '2026' }, received)

      expect(dateSchema).toHaveBeenCalledTimes(1)
    })
  })

  describe('schema validation errors', () => {
    test('returns the schema error when validation fails', async () => {
      const error = { details: [{ context: { label: 'date-in-future' } }] }
      dateSchema.mockReturnValue({ error })

      const result = await validateDate({ day: '07', month: '11', year: '2099' }, received)

      expect(result).toBe(error)
    })

    test('returns the schema error before the leap year check', async () => {
      const error = { details: [{ context: { label: 'date-in-future' } }] }
      dateSchema.mockReturnValue({ error })

      const result = await validateDate({ day: '29', month: '02', year: '2025' }, received)

      expect(result).toBe(error)
    })
  })

  describe('valid dates', () => {
    test('returns null for a valid date', async () => {
      const result = await validateDate({ day: '07', month: '11', year: '2026' }, received)

      expect(result).toBeNull()
    })

    test.each(['2024', '2028', '2000'])('returns null for 29 February in leap year %s', async (year) => {
      const result = await validateDate({ day: '29', month: '02', year }, received)

      expect(result).toBeNull()
    })

    test.each([
      ['28', '02', '2025'],
      ['29', '01', '2025'],
      ['29', '03', '2025']
    ])('returns null for %s/%s/%s', async (day, month, year) => {
      const result = await validateDate({ day, month, year }, received)

      expect(result).toBeNull()
    })
  })

  describe('leap year check', () => {
    test.each(['2023', '2025', '2026', '1900', '2100'])('returns a not-leap-year error for 29 February %s', async (year) => {
      const result = await validateDate({ day: '29', month: '02', year }, received)

      expect(result).toEqual({
        details: [{
          context: {
            label: 'date-not-leap-year'
          }
        }]
      })
    })

    test('ignores unpadded day and month values (documents existing behaviour)', async () => {
      const result = await validateDate({ day: '29', month: '2', year: '2025' }, received)

      expect(result).toBeNull()
    })

    test('ignores numeric day and month values (documents existing behaviour)', async () => {
      const result = await validateDate({ day: 29, month: 2, year: '2025' }, received)

      expect(result).toBeNull()
    })
  })

  describe('invalid input', () => {
    test.each([undefined, null])('throws when payload is %s', async (payload) => {
      await expect(validateDate(payload, received)).rejects.toThrow()
    })
  })

  test('returns a promise', () => {
    const result = validateDate({ day: '07', month: '11', year: '2026' }, received)

    expect(result).toBeInstanceOf(Promise)
  })
})
