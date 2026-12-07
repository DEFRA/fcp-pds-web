jest.mock('../../../app/holds/get-hold-categories')

const { getHoldCategories } = require('../../../app/holds/get-hold-categories')
const { handleFileError } = require('../../../app/holds/handle-file-error')

describe('handleFileError', () => {
  test('renders the bulk view with a file read error', async () => {
    const response = { code: jest.fn().mockReturnThis(), takeover: jest.fn().mockReturnThis() }
    const h = { view: jest.fn().mockReturnValue(response) }
    getHoldCategories.mockResolvedValue({ schemes: ['scheme'], paymentHoldCategories: ['category'] })

    await handleFileError(h)

    expect(h.view).toHaveBeenCalledWith('payment-holds/bulk', {
      schemes: ['scheme'],
      paymentHoldCategories: ['category'],
      errors: { details: [{ message: 'An error occurred whilst reading the file' }] }
    })
    expect(response.code).toHaveBeenCalledWith(400)
    expect(response.takeover).toHaveBeenCalled()
  })
})
