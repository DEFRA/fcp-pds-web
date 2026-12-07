const { addHoldType, bulkHold, editHoldType, hold, holdResultsQuery, holdSearch } = require('../../../../app/routes/schemas/holds')

const messages = ({ error }) => error?.details.map(detail => detail.message) ?? []

describe('holds schemas', () => {
  describe('hold', () => {
    test('accepts a valid FRN and category', () => {
      expect(hold.validate({ frn: '1234567890', holdCategoryId: '3', selectScheme: 'SFI' }).error).toBeUndefined()
    })

    test('rejects an invalid FRN and missing category', () => {
      expect(messages(hold.validate({ frn: '123' }, { abortEarly: false }))).toEqual([
        'FRN must be between 1000000000 and 9999999999',
        'Choose a hold category'
      ])
    })

    test('rejects a missing FRN', () => {
      expect(messages(hold.validate({ holdCategoryId: '3' }))).toEqual(['Enter a 10-digit FRN'])
    })
  })

  describe('holdSearch', () => {
    test('allows empty filters', () => {
      expect(holdSearch.validate({ frn: '', name: '' }).value).toEqual({})
    })

    test('rejects an invalid FRN', () => {
      expect(messages(holdSearch.validate({ frn: '12' }))).toEqual(['FRN must be between 1000000000 and 9999999999'])
    })
  })

  describe('holdResultsQuery', () => {
    test('defaults page and perPage', () => {
      expect(holdResultsQuery.validate({}).value).toEqual({ page: 1, perPage: 100 })
    })

    test('rejects unsupported page sizes', () => {
      expect(holdResultsQuery.validate({ perPage: 7 }).error).toBeDefined()
    })
  })

  describe('bulkHold', () => {
    const file = {
      filename: 'holds.csv',
      path: '/tmp/holds.csv',
      headers: { 'content-disposition': 'form-data', 'content-type': 'text/csv' },
      bytes: 10
    }

    test('accepts a valid upload', () => {
      expect(bulkHold.validate({ file, type: 'add', selectScheme: 'SFI', holdCategoryId: '1' }).error).toBeUndefined()
    })

    test('rejects missing values with friendly messages', () => {
      expect(messages(bulkHold.validate({ file, type: 'other' }, { abortEarly: false }))).toEqual([
        'An error has occurred. Return to the manage payment holds in bulk page',
        'Select a scheme',
        'Category is required'
      ])
    })
  })

  describe('hold types', () => {
    test('accepts a new hold type', () => {
      expect(addHoldType.validate({ schemeId: '1', categoryName: 'New type' }).error).toBeUndefined()
    })

    test.each([
      ['empty', '', 'Provide a hold type name'],
      ['too long', 'a'.repeat(61), 'Hold type name must be 60 characters or fewer'],
      ['reserved', 'DAX rejection', 'This hold type name is reserved and cannot be used']
    ])('rejects a name that is %s', (_, categoryName, message) => {
      expect(messages(addHoldType.validate({ schemeId: 1, categoryName }))).toEqual([message])
    })

    test('requires a scheme for a new hold type', () => {
      expect(messages(addHoldType.validate({ categoryName: 'Type' }))).toEqual(['Select a scheme'])
    })

    test('requires a category to edit', () => {
      expect(messages(editHoldType.validate({ categoryName: 'Type' }))).toEqual(['A hold category must be selected to edit'])
    })
  })
})
