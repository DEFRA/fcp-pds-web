jest.mock('../../../app/helpers/get-schemes', () => ({
  getSchemes: jest.fn()
}))

const { getSchemes } = require('../../../app/helpers/get-schemes')
const { renderErrorPage } = require('../../../app/helpers/render-error-page')

describe('renderErrorPage', () => {
  let request
  let h
  let response

  beforeEach(() => {
    jest.clearAllMocks()

    getSchemes.mockResolvedValue([
      { value: '1', text: 'Scheme 1' },
      { value: '2', text: 'Scheme 2' }
    ])

    request = {
      log: jest.fn(),
      query: {}
    }

    response = {
      code: jest.fn().mockReturnThis(),
      takeover: jest.fn().mockReturnThis()
    }

    h = {
      view: jest.fn().mockReturnValue(response)
    }
  })

  test('should render validation errors with correct messages and field links', async () => {
    const error = {
      details: [
        { message: 'Scheme is required', path: ['schemeId'] },
        { message: 'Year is required', path: ['year'] }
      ]
    }

    await renderErrorPage('reports/index', request, h, error)

    expect(request.log).toHaveBeenCalledWith(
      ['error', 'validation'],
      error
    )

    expect(h.view).toHaveBeenCalledWith(
      'reports/index',
      expect.objectContaining({
        errors: [
          { text: 'Scheme is required', href: '#schemeId' },
          { text: 'Year is required', href: '#year' }
        ],
        errorMessages: {
          schemeId: 'Scheme is required',
          year: 'Year is required'
        }
      })
    )
  })

  test('should use only the first validation message for each field', async () => {
    const error = {
      details: [
        { message: 'First scheme error', path: ['schemeId'] },
        { message: 'Second scheme error', path: ['schemeId'] }
      ]
    }

    await renderErrorPage('reports/index', request, h, error)

    expect(h.view).toHaveBeenCalledWith(
      'reports/index',
      expect.objectContaining({
        errorMessages: {
          schemeId: 'First scheme error'
        }
      })
    )
  })

  test('should handle validation errors without a path', async () => {
    const error = {
      details: [
        { message: 'General validation error' }
      ]
    }

    await renderErrorPage('reports/index', request, h, error)

    expect(h.view).toHaveBeenCalledWith(
      'reports/index',
      expect.objectContaining({
        errors: [
          { text: 'General validation error', href: '#undefined' }
        ],
        errorMessages: {}
      })
    )
  })

  test('should handle missing error details', async () => {
    await renderErrorPage('reports/index', request, h, {})

    expect(h.view).toHaveBeenCalledWith(
      'reports/index',
      expect.objectContaining({
        errors: [],
        errorMessages: {}
      })
    )
  })

  test('should handle empty validation details', async () => {
    await renderErrorPage('reports/index', request, h, {
      details: []
    })

    expect(h.view).toHaveBeenCalledWith(
      'reports/index',
      expect.objectContaining({
        errors: [],
        errorMessages: {}
      })
    )
  })

  test('should populate the view with query parameters', async () => {
    request.query = {
      schemeId: '123',
      year: '2025',
      prn: 'PRN123',
      frn: 'FRN456',
      revenueOrCapital: 'Revenue'
    }

    await renderErrorPage('reports/index', request, h, {
      details: []
    })

    expect(h.view).toHaveBeenCalledWith(
      'reports/index',
      expect.objectContaining({
        selectedSchemeId: '123',
        year: '2025',
        prn: 'PRN123',
        frn: 'FRN456',
        revenueOrCapital: 'Revenue'
      })
    )
  })

  test('should use default values when query parameters are missing', async () => {
    await renderErrorPage('reports/index', request, h, {
      details: []
    })

    expect(h.view).toHaveBeenCalledWith(
      'reports/index',
      expect.objectContaining({
        selectedSchemeId: '',
        year: '',
        prn: '',
        frn: '',
        revenueOrCapital: ''
      })
    )
  })

  test('should handle missing request query', async () => {
    delete request.query

    await renderErrorPage('reports/index', request, h, {
      details: []
    })

    expect(h.view).toHaveBeenCalledWith(
      'reports/index',
      expect.objectContaining({
        selectedSchemeId: '',
        year: '',
        prn: '',
        frn: '',
        revenueOrCapital: ''
      })
    )
  })

  test('should include schemes returned by getSchemes', async () => {
    await renderErrorPage('reports/index', request, h, {
      details: []
    })

    expect(getSchemes).toHaveBeenCalledTimes(1)

    expect(h.view).toHaveBeenCalledWith(
      'reports/index',
      expect.objectContaining({
        schemes: [
          { value: '1', text: 'Scheme 1' },
          { value: '2', text: 'Scheme 2' }
        ]
      })
    )
  })

  test('should return HTTP 400 and take over the response', async () => {
    const result = await renderErrorPage(
      'reports/index',
      request,
      h,
      { details: [] }
    )

    expect(response.code).toHaveBeenCalledWith(400)
    expect(response.takeover).toHaveBeenCalledTimes(1)
    expect(result).toBe(response)
  })
})
