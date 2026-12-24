const ViewModel = require('../../../../app/routes/models/capture-debt')
const {
  ADMINISTRATIVE,
  IRREGULAR
} = require('../../../../app/constants/request-editor/debt-types')

const schemes = ['SFI', 'BPS']

const buildError = (...keys) => ({
  details: keys.map(key => ({
    context: { key },
    message: `${key} is invalid`
  }))
})

describe('capture-debt ViewModel', () => {
  describe('without payload or error', () => {
    let model

    beforeEach(() => {
      model = new ViewModel(schemes, undefined, undefined).model
    })

    test('exposes the schemes', () => {
      expect(model.schemes).toEqual(schemes)
    })

    test('has no error summary', () => {
      expect(model.errorSummary).toBeUndefined()
    })

    test('builds all components', () => {
      expect(Object.keys(model.components)).toEqual([
        'scheme',
        'frn',
        'applicationIdentifier',
        'net',
        'debtType',
        'debtDate'
      ])
    })

    test('scheme select has placeholder plus each scheme', () => {
      const items = model.components.scheme.items
      expect(items).toHaveLength(schemes.length + 1)
      expect(items[0]).toMatchObject({ value: '', text: 'Select a scheme' })
      expect(items[1]).toMatchObject({ value: 'SFI', text: 'SFI' })
      expect(items[2]).toMatchObject({ value: 'BPS', text: 'BPS' })
    })

    test('placeholder is selected by default', () => {
      expect(model.components.scheme.items[0].selected).toBeTruthy()
    })

    test('has empty error messages', () => {
      expect(model.components.scheme.errorMessage).toBe('')
      expect(model.components.frn.errorMessage).toBe('')
      expect(model.components.applicationIdentifier.errorMessage).toBe('')
      expect(model.components.net.errorMessage).toBe('')
      expect(model.components.debtType.errorMessage).toBe('')
      expect(model.components.debtDate.errorMessage).toBe('')
    })

    test('has no error classes on date inputs', () => {
      const items = model.components.debtDate.items
      expect(items[0].classes).toBe('govuk-input--width-2')
      expect(items[1].classes).toBe('govuk-input--width-2')
      expect(items[2].classes).toBe('govuk-input--width-4')
    })

    test('uses expected component configuration', () => {
      expect(model.components.frn).toMatchObject({ id: 'frn', name: 'frn', classes: 'govuk-input--width-10' })
      expect(model.components.applicationIdentifier).toMatchObject({ id: 'applicationIdentifier', name: 'applicationIdentifier' })
      expect(model.components.net.prefix.text).toBe('£')
      expect(model.components.debtDate).toMatchObject({ id: 'debt-discovered', namePrefix: 'debt-discovered' })
    })
  })

  describe('with payload', () => {
    const payload = {
      scheme: 'BPS',
      frn: '1234567890',
      applicationIdentifier: 'SIP000000000001',
      net: '100.50',
      debtType: ADMINISTRATIVE,
      'debt-discovered-day': '27',
      'debt-discovered-month': '11',
      'debt-discovered-year': '2023'
    }
    let model

    beforeEach(() => {
      model = new ViewModel(schemes, payload, undefined).model
    })

    test('selects the matching scheme only', () => {
      const items = model.components.scheme.items
      expect(items[0].selected).toBeFalsy()
      expect(items[1].selected).toBeFalsy()
      expect(items[2].selected).toBeTruthy()
    })

    test('populates text inputs', () => {
      expect(model.components.frn.value).toBe('1234567890')
      expect(model.components.applicationIdentifier.value).toBe('SIP000000000001')
      expect(model.components.net.value).toBe('100.50')
    })

    test('checks the matching debt type', () => {
      const items = model.components.debtType.items
      expect(items[0]).toMatchObject({ value: ADMINISTRATIVE, checked: true })
      expect(items[1]).toMatchObject({ value: IRREGULAR, checked: false })
    })

    test('checks the irregular debt type', () => {
      const irregular = new ViewModel(schemes, { ...payload, debtType: IRREGULAR }, undefined).model
      const items = irregular.components.debtType.items
      expect(items[0].checked).toBe(false)
      expect(items[1].checked).toBe(true)
    })

    test('populates date inputs', () => {
      const items = model.components.debtDate.items
      expect(items.map(x => x.name)).toEqual(['day', 'month', 'year'])
      expect(items.map(x => x.value)).toEqual(['27', '11', '2023'])
    })
  })

  describe('with errors', () => {
    test('builds error summary with hrefs', () => {
      const error = buildError('frn', 'net')
      const model = new ViewModel(schemes, {}, error).model
      expect(model.errorSummary).toEqual([
        { text: 'frn is invalid', href: '#frn' },
        { text: 'net is invalid', href: '#net' }
      ])
    })

    test('sets field error messages', () => {
      const error = buildError('scheme', 'frn', 'applicationIdentifier', 'net', 'debtType')
      const { components } = new ViewModel(schemes, {}, error).model
      expect(components.scheme.errorMessage).toEqual({ text: 'scheme is invalid' })
      expect(components.frn.errorMessage).toEqual({ text: 'frn is invalid' })
      expect(components.applicationIdentifier.errorMessage).toEqual({ text: 'applicationIdentifier is invalid' })
      expect(components.net.errorMessage).toEqual({ text: 'net is invalid' })
      expect(components.debtType.errorMessage).toEqual({ text: 'debtType is invalid' })
    })

    test('does not set errors on fields without errors', () => {
      const { components } = new ViewModel(schemes, {}, buildError('frn')).model
      expect(components.net.errorMessage).toBe('')
      expect(components.debtDate.errorMessage).toBe('')
    })

    test('adds error class to the affected date input only', () => {
      const error = buildError('debt-discovered-month')
      const items = new ViewModel(schemes, {}, error).model.components.debtDate.items
      expect(items[0].classes).toBe('govuk-input--width-2')
      expect(items[1].classes).toBe('govuk-input--width-2 govuk-input--error')
      expect(items[2].classes).toBe('govuk-input--width-4')
    })

    test('adds error class to all date inputs when all have errors', () => {
      const error = buildError('debt-discovered-day', 'debt-discovered-month', 'debt-discovered-year')
      const items = new ViewModel(schemes, {}, error).model.components.debtDate.items
      items.forEach(item => expect(item.classes).toContain('govuk-input--error'))
    })

    test('combines date errors into a single debtDate message', () => {
      const error = buildError('debt-discovered-day', 'date')
      const { debtDate } = new ViewModel(schemes, {}, error).model.components
      expect(debtDate.errorMessage).toEqual({
        text: 'debt-discovered-day is invalid date is invalid'
      })
    })

    test('does not include non-date errors in debtDate message', () => {
      const error = buildError('frn', 'date')
      const { debtDate } = new ViewModel(schemes, {}, error).model.components
      expect(debtDate.errorMessage).toEqual({ text: 'date is invalid' })
    })
  })
})
