jest.mock('../../../app/helpers/get-schemes', () => ({
  getSchemes: jest.fn()
}))

const { getSchemes } = require('../../../app/helpers/get-schemes')
const { getView } = require('../../../app/helpers/get-view')

describe('getView', () => {
  let h
  let viewResponse

  beforeEach(() => {
    jest.clearAllMocks()

    getSchemes.mockResolvedValue([
      { value: '1', text: 'Scheme 1' },
      { value: '2', text: 'Scheme 2' }
    ])

    viewResponse = {
      statusCode: 200
    }

    h = {
      view: jest.fn().mockReturnValue(viewResponse)
    }
  })

  test('should retrieve schemes before rendering the view', async () => {
    await getView('reports/index', h)

    expect(getSchemes).toHaveBeenCalledTimes(1)
  })

  test('should render the specified view with schemes', async () => {
    await getView('reports/index', h)

    expect(h.view).toHaveBeenCalledWith(
      'reports/index',
      {
        schemes: [
          { value: '1', text: 'Scheme 1' },
          { value: '2', text: 'Scheme 2' }
        ]
      }
    )
  })

  test('should include additional view data', async () => {
    const extraData = {
      reportTitle: 'Payment Report',
      selectedSchemeId: '1'
    }

    await getView('reports/index', h, extraData)

    expect(h.view).toHaveBeenCalledWith(
      'reports/index',
      {
        schemes: [
          { value: '1', text: 'Scheme 1' },
          { value: '2', text: 'Scheme 2' }
        ],
        reportTitle: 'Payment Report',
        selectedSchemeId: '1'
      }
    )
  })

  test('should allow additional data to override schemes', async () => {
    const customSchemes = [
      { value: '3', text: 'Custom Scheme' }
    ]

    await getView('reports/index', h, {
      schemes: customSchemes
    })

    expect(h.view).toHaveBeenCalledWith(
      'reports/index',
      {
        schemes: customSchemes
      }
    )
  })

  test('should return the Hapi view response', async () => {
    const result = await getView('reports/index', h)

    expect(result).toBe(viewResponse)
  })

  test('should handle an empty schemes list', async () => {
    getSchemes.mockResolvedValue([])

    await getView('reports/index', h)

    expect(h.view).toHaveBeenCalledWith(
      'reports/index',
      {
        schemes: []
      }
    )
  })

  test('should propagate errors from getSchemes', async () => {
    const error = new Error('Unable to retrieve schemes')

    getSchemes.mockRejectedValue(error)

    await expect(
      getView('reports/index', h)
    ).rejects.toThrow('Unable to retrieve schemes')

    expect(h.view).not.toHaveBeenCalled()
  })
})
