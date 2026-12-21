jest.mock('../../../../app/helpers', () => ({
  getObjectKeyEquals: jest.fn((payload, key, value) => payload?.[key] === value),
  isLeapYear: jest.fn()
}))

const { isLeapYear } = require('../../../../app/helpers')
const ViewModel = require('../../../../app/routes/models/enrich-request')
const {
  INVALID_DATE_ERROR,
  NOT_A_LEAP_YEAR_ERROR,
  INVALID_DEBT_TYPE_ERROR,
  DATE_IN_FUTURE_ERROR
} = require('../../../../app/constants/validation-errors')
const {
  ADMINISTRATIVE,
  IRREGULAR
} = require('../../../../app/constants/request-editor/debt-types')

const buildError = (label, message = `${label} message`) => ({
  details: [{ context: { label }, message }]
})

describe('enrich-request ViewModel', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  describe('without payload or error', () => {
    let model

    beforeEach(() => {
      model = new ViewModel(undefined, undefined).model
    })

    test('has no error summary', () => {
      expect(model.errorMessage).toBeUndefined()
    })

    test('calls isLeapYear with the payload and error message object', () => {
      expect(isLeapYear).toHaveBeenCalledTimes(1)
      expect(isLeapYear).toHaveBeenCalledWith(undefined, expect.any(Object))
    })

    test('builds radio with no selection and no error', () => {
      expect(model.radio).toMatchObject({ id: 'debt-type', name: 'debt-type' })
      expect(model.radio.items[0]).toMatchObject({ value: ADMINISTRATIVE, checked: false })
      expect(model.radio.items[1]).toMatchObject({ value: IRREGULAR, checked: false })
      expect(model.radio.errorMessage).toBeUndefined()
    })

    test('builds date with empty values and no error', () => {
      expect(model.date.id).toBe('debt-discovered-date')
      expect(model.date.errorMessage).toBeUndefined()
      expect(model.date.items.map(x => x.name)).toEqual(['day', 'month', 'year'])
      model.date.items.forEach(item => expect(item.value).toBe(''))
    })
  })

  describe('with payload', () => {
    const payload = {
      'debt-type': IRREGULAR,
      day: '27',
      month: '11',
      year: '2023'
    }
    let model

    beforeEach(() => {
      model = new ViewModel(payload, undefined).model
    })

    test('checks the matching debt type', () => {
      expect(model.radio.items[0].checked).toBe(false)
      expect(model.radio.items[1].checked).toBe(true)
    })

    test('populates date values', () => {
      expect(model.date.items.map(x => x.value)).toEqual(['27', '11', '2023'])
    })

    test('uses expected date input widths', () => {
      expect(model.date.items[0].classes).toContain('govuk-input--width-2')
      expect(model.date.items[1].classes).toContain('govuk-input--width-2')
      expect(model.date.items[2].classes).toContain('govuk-input--width-4')
    })
  })

  describe('with errors', () => {
    test.each(['day', 'month', 'year'])('handles invalid %s', (part) => {
      const error = buildError(part)
      const { model } = new ViewModel({}, error)

      expect(error.details[0].text).toBe(INVALID_DATE_ERROR)
      expect(error.details[0].href).toBe(`#debt-discovered-date-${part}`)
      expect(model.date.errorMessage).toEqual({ text: INVALID_DATE_ERROR })
    })

    test('adds error class to the affected date input only', () => {
      const { model } = new ViewModel({}, buildError('month'))
      expect(model.date.items[0].classes).toBe('govuk-input--width-2 undefined')
      expect(model.date.items[1].classes).toBe('govuk-input--width-2 govuk-input--error')
      expect(model.date.items[2].classes).toBe('govuk-input--width-4 undefined')
    })

    test('uses original message when date is after a limit', () => {
      const message = 'Date cannot be after today'
      const error = buildError('date', message)
      const { model } = new ViewModel({}, error)

      expect(error.details[0].text).toBe(message)
      expect(error.details[0].href).toBe('#debt-discovered-date-day')
      expect(model.date.errorMessage).toEqual({ text: message })
    })

    test('uses future date error for other date messages', () => {
      const error = buildError('date', 'some other message')
      const { model } = new ViewModel({}, error)

      expect(error.details[0].text).toBe(DATE_IN_FUTURE_ERROR)
      expect(model.date.errorMessage).toEqual({ text: DATE_IN_FUTURE_ERROR })
    })

    test('handles non-leap year error', () => {
      const error = buildError('date-not-leap-year')
      const { model } = new ViewModel({}, error)

      expect(error.details[0].text).toBe(NOT_A_LEAP_YEAR_ERROR)
      expect(error.details[0].href).toBe('#debt-discovered-date-day')
      expect(model.date.errorMessage).toEqual({ text: NOT_A_LEAP_YEAR_ERROR })
    })

    test('handles debt type error', () => {
      const error = buildError('debt-type')
      const { model } = new ViewModel({}, error)

      expect(error.details[0].text).toBe(INVALID_DEBT_TYPE_ERROR)
      expect(error.details[0].href).toBe('#debt-type')
      expect(model.radio.errorMessage).toEqual({ text: INVALID_DEBT_TYPE_ERROR })
      expect(model.date.errorMessage).toBeUndefined()
    })

    test('builds error summary containing error details', () => {
      const error = buildError('debt-type')
      const { model } = new ViewModel({}, error)

      expect(model.errorMessage).toEqual({
        titleText: 'There is a problem',
        errorList: error.details
      })
    })

    test('handles multiple errors', () => {
      const error = {
        details: [
          { context: { label: 'debt-type' }, message: 'a' },
          { context: { label: 'day' }, message: 'b' }
        ]
      }
      const { model } = new ViewModel({}, error)

      expect(model.radio.errorMessage).toEqual({ text: INVALID_DEBT_TYPE_ERROR })
      expect(model.date.errorMessage).toEqual({ text: INVALID_DATE_ERROR })
      expect(model.errorMessage.errorList).toHaveLength(2)
    })
  })

  describe('leap year validation', () => {
    test('uses errors added by isLeapYear', () => {
      isLeapYear.mockImplementation((payload, errorMessage) => {
        errorMessage['date-error'] = { text: NOT_A_LEAP_YEAR_ERROR }
      })
      const error = { details: [] }
      const { model } = new ViewModel({ day: '29', month: '2', year: '2023' }, error)

      expect(model.date.errorMessage).toEqual({ text: NOT_A_LEAP_YEAR_ERROR })
      expect(model.errorMessage).toEqual({
        titleText: 'There is a problem',
        errorList: []
      })
    })
  })
})
