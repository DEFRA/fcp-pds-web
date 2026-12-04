jest.mock('../../../app/holds/get-hold-categories')
jest.mock('../../../app/holds/map-hold-categories-to-radios')

const { getHoldCategories } = require('../../../app/holds/get-hold-categories')
const { mapHoldCategoriesToRadios } = require('../../../app/holds/map-hold-categories-to-radios')
const { handleBulkHoldError } = require('../../../app/holds/handle-bulk-hold-error')

describe('handleBulkHoldError', () => {
  let h
  let response

  beforeEach(() => {
    jest.clearAllMocks()
    response = { code: jest.fn().mockReturnThis(), takeover: jest.fn().mockReturnThis() }
    h = { view: jest.fn().mockReturnValue(response) }
    getHoldCategories.mockResolvedValue({ schemes: ['scheme'], paymentHoldCategories: ['category'] })
    mapHoldCategoriesToRadios.mockReturnValue(['radio'])
  })

  test('renders the bulk view with the validation errors and the submitted values', async () => {
    const joiError = { details: [{ message: 'bad', path: ['file'] }] }
    const request = { payload: { type: 'remove', selectScheme: 'SFI', holdCategoryId: 4, crumb: 'abc' }, state: {} }
    await handleBulkHoldError(request, h, joiError)
    expect(mapHoldCategoriesToRadios).toHaveBeenCalledWith(['scheme'], ['category'])
    expect(h.view).toHaveBeenCalledWith('payment-holds/bulk', {
      holdCategoryRadios: ['radio'],
      errors: joiError,
      selectScheme: 'SFI',
      selectHoldCategoryId: 4,
      crumb: 'abc',
      type: 'remove'
    })
    expect(response.code).toHaveBeenCalledWith(400)
    expect(response.takeover).toHaveBeenCalled()
  })

  test('shows a file too large error and falls back to the crumb in state', async () => {
    await handleBulkHoldError({ payload: undefined, state: { crumb: 'state-crumb' } }, h, { output: { statusCode: 413 } })
    expect(h.view.mock.calls[0][1]).toMatchObject({
      errors: { details: [{ message: 'The uploaded file is too large. Please upload a file smaller than 1 MB.', path: ['file'], context: { key: 'file' } }] },
      crumb: 'state-crumb'
    })
  })
})
