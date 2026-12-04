jest.mock('../../../../app/api')
jest.mock('../../../../app/auth')

const cheerio = require('cheerio')
const { getSchemeNames } = require('ffc-pay-schemes')
const { createServer } = require('../../../../app/server')
const { applicationAdmin, holdViewer } = require('../../../../app/auth/permissions')
const { getProcessingData, postProcessing } = require('../../../../app/api')
const { HOLDS_PATHS } = require('../../../../app/constants/paths')
const { MAX_BYTES } = require('../../../../app/constants/payload-sizes')
const { PAYMENT_HOLDS_LINKS } = require('../../../../app/constants/section-links')
const getCrumbs = require('../../../helpers/get-crumbs')
const { testPageAccess } = require('../../../helpers/test-page-access')

const { BPS, SFI } = getSchemeNames()

const FRN = '1234567890'
const OTHER_FRN = '9876543210'
const BOUNDARY = 'hold-upload-boundary'

const categories = [
  { holdCategoryId: 1, name: 'Outstanding debt', schemeId: 2, schemeName: SFI },
  { holdCategoryId: 2, name: 'DAX rejection', schemeId: 2, schemeName: SFI },
  { holdCategoryId: 3, name: 'Bank account anomaly', schemeId: 1, schemeName: BPS }
]

const buildHold = (holdId, frn, overrides = {}) => ({
  holdId,
  frn,
  holdCategoryName: 'Outstanding debt',
  holdCategorySchemeName: SFI,
  marketingYear: null,
  agreementNumber: null,
  contractNumber: null,
  dateTimeAdded: '2024-08-19T12:34:56Z',
  dateTimeClosed: null,
  ...overrides
})

let holds

const mockProcessing = () => {
  getProcessingData.mockImplementation(async (url) => {
    if (url === '/payment-hold-categories') {
      return { payload: { paymentHoldCategories: categories } }
    }
    if (url === '/payment-holds') {
      return { payload: { paymentHolds: holds } }
    }
    throw new Error(`Unexpected url ${url}`)
  })
}

const load = (res) => cheerio.load(res.payload)
const getErrors = (res) => {
  const $ = load(res)
  return $('.govuk-error-summary__list li').map((_, el) => $(el).text().trim()).get()
}

describe('Payment holds routes', () => {
  let server
  let auth

  beforeEach(async () => {
    jest.clearAllMocks()
    holds = [
      buildHold(1, FRN),
      buildHold(2, OTHER_FRN, { holdCategorySchemeName: BPS, holdCategoryName: 'Bank account anomaly', marketingYear: '2024', agreementNumber: 'A1', contractNumber: 'C1' }),
      buildHold(3, FRN, { dateTimeClosed: '2024-08-20T12:00:00Z' })
    ]
    mockProcessing()
    postProcessing.mockResolvedValue({})
    auth = { strategy: 'session-auth', credentials: { scope: [holdViewer] } }
    server = await createServer()
    await server.initialize()
  })

  afterEach(async () => {
    await server.stop()
  })

  const postForm = async (url, payload, crumbUrl = HOLDS_PATHS.ADD) => {
    const { cookieCrumb, viewCrumb } = await getCrumbs(mockProcessing, server, crumbUrl, auth)
    return server.inject({
      method: 'POST',
      url,
      auth,
      payload: { crumb: viewCrumb, ...payload },
      headers: { cookie: `crumb=${cookieCrumb}` }
    })
  }

  describe('page access', () => {
    const pages = [
      [HOLDS_PATHS.MANAGE, 'Manage payment holds'],
      [HOLDS_PATHS.SEARCH, 'Search for a payment hold'],
      [HOLDS_PATHS.RESULTS, 'Payment holds'],
      [HOLDS_PATHS.ADD, 'Create a payment hold'],
      [HOLDS_PATHS.BULK_LANDING, 'Manage payment holds in bulk'],
      [`${HOLDS_PATHS.BULK}?type=add`, 'Add payment holds in bulk'],
      [HOLDS_PATHS.TYPES, 'Manage payment hold types'],
      [HOLDS_PATHS.ADD_TYPE, null]
    ]

    pages.forEach(([url, h1]) => {
      testPageAccess(() => server, () => auth, 'GET', url, h1)
    })

    test('application admins can access holds', async () => {
      const res = await server.inject({ method: 'GET', url: HOLDS_PATHS.MANAGE, auth: { strategy: 'session-auth', credentials: { scope: [applicationAdmin] } } })
      expect(res.statusCode).toBe(200)
    })
  })

  describe(`GET ${HOLDS_PATHS.MANAGE}`, () => {
    test('shows all hold links except the manage link', async () => {
      const $ = load(await server.inject({ method: 'GET', url: HOLDS_PATHS.MANAGE, auth }))
      const hrefs = $('.card__heading a').map((_, el) => $(el).attr('href')).get()
      expect(hrefs).toEqual(PAYMENT_HOLDS_LINKS.slice(1).map(link => link.href))
    })

    test('shows a success banner when a hold was added', async () => {
      const $ = load(await server.inject({ method: 'GET', url: `${HOLDS_PATHS.MANAGE}?holdAdded=true`, auth }))
      expect($('.govuk-notification-banner__heading').text()).toContain('Payment hold successfully created.')
    })
  })

  describe('search', () => {
    test('redirects a search to the results page with filters', async () => {
      const res = await postForm(HOLDS_PATHS.RESULTS, { frn: FRN, name: SFI }, HOLDS_PATHS.SEARCH)
      expect(res.statusCode).toBe(302)
      expect(res.headers.location).toBe(`${HOLDS_PATHS.RESULTS}?page=1&perPage=100&frn=${FRN}&name=${encodeURIComponent(SFI).replaceAll('%20', '+')}`)
    })

    test('shows a validation error for an invalid FRN', async () => {
      const res = await postForm(HOLDS_PATHS.RESULTS, { frn: '123' }, HOLDS_PATHS.SEARCH)
      expect(res.statusCode).toBe(400)
      expect(getErrors(res)).toEqual(['FRN (Firm Reference Number) must be 10 digits'])
    })

    test('lists open holds only', async () => {
      const $ = load(await server.inject({ method: 'GET', url: HOLDS_PATHS.RESULTS, auth }))
      expect($('tbody tr')).toHaveLength(2)
    })

    test('filters results by FRN and scheme', async () => {
      const $ = load(await server.inject({ method: 'GET', url: `${HOLDS_PATHS.RESULTS}?frn=${FRN}&name=${encodeURIComponent(SFI)}`, auth }))
      expect($('h1').text()).toBe(`Payment holds for ${SFI} and ${FRN}`)
      expect($('tbody tr')).toHaveLength(1)
    })

    test('only offers removal for holds that can be removed', async () => {
      const $ = load(await server.inject({ method: 'GET', url: HOLDS_PATHS.RESULTS, auth }))
      expect($('tbody form input[name=holdId]').map((_, el) => $(el).val()).get()).toEqual(['1'])
    })

    test('paginates results', async () => {
      holds = Array.from({ length: 150 }, (_, i) => buildHold(i + 1, String(1000000000 + i)))
      const $ = load(await server.inject({ method: 'GET', url: `${HOLDS_PATHS.RESULTS}?page=2&perPage=100`, auth }))
      expect($('tbody tr')).toHaveLength(50)
      expect($('#payment-hold-count').text()).toContain('Showing 50 payment holds')
    })

    test('returns 400 for an invalid results query', async () => {
      const res = await server.inject({ method: 'GET', url: `${HOLDS_PATHS.RESULTS}?perPage=3`, auth })
      expect(res.statusCode).toBe(400)
    })
  })

  describe('add a hold', () => {
    test('pre-selects the scheme for a category passed in the query', async () => {
      const $ = load(await server.inject({ method: 'GET', url: `${HOLDS_PATHS.ADD}?frn=${FRN}&holdCategoryId=1`, auth }))
      expect($('#selectScheme option[selected]').val()).toBe(SFI)
      expect($('#selectHoldCategoryId option[selected]').val()).toBe('1')
    })

    test('shows the confirmation page', async () => {
      const res = await postForm(HOLDS_PATHS.ADD_CONFIRM, { frn: FRN, holdCategoryId: 1, selectScheme: SFI })
      expect(res.statusCode).toBe(200)
      const text = load(res)('.govuk-summary-list').text()
      expect(text).toContain(FRN)
      expect(text).toContain(SFI)
      expect(text).toContain('Outstanding debt')
    })

    test('shows validation errors on the add page', async () => {
      const res = await postForm(HOLDS_PATHS.ADD_CONFIRM, { frn: '12' })
      expect(res.statusCode).toBe(400)
      expect(getErrors(res)).toEqual(expect.arrayContaining(['FRN (Firm Reference Number) must be 10 digits']))
    })

    test('creates the hold and redirects to manage', async () => {
      const res = await postForm(HOLDS_PATHS.ADD, { frn: FRN, holdCategoryId: 1 })
      expect(postProcessing).toHaveBeenCalledWith('/add-payment-hold', { holdCategoryId: 1, frn: 1234567890 }, null)
      expect(res.statusCode).toBe(302)
      expect(res.headers.location).toBe(`${HOLDS_PATHS.MANAGE}?holdAdded=true`)
    })

    test('does not create a hold when validation fails', async () => {
      const res = await postForm(HOLDS_PATHS.ADD, { frn: FRN })
      expect(res.statusCode).toBe(400)
      expect(postProcessing).not.toHaveBeenCalled()
    })
  })

  describe('remove a hold', () => {
    test('shows the confirmation page', async () => {
      const res = await postForm(HOLDS_PATHS.REMOVE_CONFIRM, {
        holdId: 1, frn: FRN, schemeName: SFI, holdCategoryName: 'Outstanding debt', page: 1, perPage: 100
      })
      const $ = load(res)
      expect(res.statusCode).toBe(200)
      expect($('h1').text()).toContain('Are you sure you want to remove this payment hold?')
      expect($('input[name=holdId]').val()).toBe('1')
      expect($('input[name=frn]').val()).toBe(FRN)
      expect($('input[name=name]').val()).toBe(SFI)
      expect($('input[name=holdCategoryName]').val()).toBe('Outstanding debt')
    })

    test('removes the hold and shows the remaining holds for the FRN', async () => {
      holds = [buildHold(4, FRN), buildHold(2, OTHER_FRN)]
      const res = await postForm(HOLDS_PATHS.REMOVE, {
        holdId: 1, frn: FRN, name: SFI, holdCategoryName: 'Outstanding debt'
      })
      const $ = load(res)
      expect(postProcessing).toHaveBeenCalledWith('/remove-payment-hold', { holdId: 1 })
      expect(res.statusCode).toBe(200)
      expect($('.govuk-notification-banner__heading').text()).toContain(`Payment hold for ${FRN} | Outstanding debt has been`)
      expect($('h1').text()).toBe(`Payment holds for ${FRN}`)
      expect($('tbody tr')).toHaveLength(1)
    })

    test('falls back to the last page when the current page no longer exists', async () => {
      holds = Array.from({ length: 100 }, (_, i) => buildHold(i + 1, FRN))
      const res = await postForm(HOLDS_PATHS.REMOVE, { holdId: 101, frn: FRN, page: 2, perPage: 100 })
      expect(load(res)('tbody tr')).toHaveLength(100)
    })
  })

  describe('bulk holds', () => {
    const upload = async (fields, fileContents = `${FRN},${OTHER_FRN}`, contentType = 'text/csv') => {
      const { cookieCrumb, viewCrumb } = await getCrumbs(mockProcessing, server, `${HOLDS_PATHS.BULK}?type=add`, auth)
      const parts = Object.entries({ crumb: viewCrumb, ...fields })
        .map(([name, value]) => `--${BOUNDARY}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`)
      const payload = Buffer.concat([
        Buffer.from(parts.join('')),
        Buffer.from(`--${BOUNDARY}\r\nContent-Disposition: form-data; name="file"; filename="holds.csv"\r\nContent-Type: ${contentType}\r\n\r\n`),
        Buffer.from(fileContents),
        Buffer.from(`\r\n--${BOUNDARY}--\r\n`)
      ])
      return server.inject({
        method: 'POST',
        url: HOLDS_PATHS.BULK,
        auth,
        payload,
        headers: { cookie: `crumb=${cookieCrumb}`, 'content-type': `multipart/form-data; boundary=${BOUNDARY}` }
      })
    }

    test('redirects to the landing page for an unknown bulk type', async () => {
      const res = await server.inject({ method: 'GET', url: `${HOLDS_PATHS.BULK}?type=other`, auth })
      expect(res.statusCode).toBe(302)
      expect(res.headers.location).toBe(HOLDS_PATHS.BULK_LANDING)
    })

    // the upload is processed in the background, so wait for the job status to leave 'processing'
    const getJobStatus = async (res) => {
      const jobId = res.payload.match(/jobId: "([^"]+)"/)[1]
      let status
      for (let attempt = 0; attempt < 50; attempt++) {
        const statusRes = await server.inject({ method: 'GET', url: `/loading/${jobId}`, auth })
        status = JSON.parse(statusRes.payload)
        if (status.status !== 'processing') {
          return status
        }
        await new Promise(resolve => setImmediate(resolve))
      }
      return status
    }

    test.each([
      ['add', '/payment-holds/bulk/add'],
      ['remove', '/payment-holds/bulk/remove']
    ])('bulk %s shows the loading page and sends the FRNs', async (type, endpoint) => {
      const res = await upload({ type, selectScheme: SFI, holdCategoryId: 1 })
      expect(res.statusCode).toBe(200)
      expect(load(res)('h1').text()).toBe('Processing bulk upload')
      expect(res.payload).toContain(`redirectUrl: "${HOLDS_PATHS.BULK_LANDING}?bulk=${type}"`)

      expect(await getJobStatus(res)).toEqual({ status: 'completed' })
      expect(postProcessing).toHaveBeenCalledWith(endpoint, { data: [FRN, OTHER_FRN], holdCategoryId: 1 }, null)
    })

    test.each([
      ['add', 'added'],
      ['remove', 'removed']
    ])('shows a success banner after a bulk %s', async (type, verb) => {
      const $ = load(await server.inject({ method: 'GET', url: `${HOLDS_PATHS.BULK_LANDING}?bulk=${type}`, auth }))
      expect($('.govuk-notification-banner__heading').text()).toContain(`Bulk payment holds successfully ${verb}.`)
    })

    test('fails the job for an invalid FRN in the file', async () => {
      jest.spyOn(console, 'warn').mockImplementation(() => {})
      const res = await upload({ type: 'add', selectScheme: SFI, holdCategoryId: 1 }, `${FRN},123`)
      expect(res.statusCode).toBe(200)
      expect(await getJobStatus(res)).toEqual({
        status: 'failed',
        message: 'There was a problem validating your uploaded data. The FRN, "123" is invalid. Please check your file and try again.'
      })
      expect(postProcessing).not.toHaveBeenCalled()
    })

    test('shows an error when the file is empty', async () => {
      const res = await upload({ type: 'add', selectScheme: SFI, holdCategoryId: 1 }, '')
      expect(res.statusCode).toBe(400)
      expect(getErrors(res)).toEqual(['An error occurred whilst reading the file'])
    })

    test('shows only the scheme error when the scheme and category are missing', async () => {
      const res = await upload({ type: 'add' })
      expect(res.statusCode).toBe(400)
      expect(getErrors(res)).toEqual(['Scheme is required'])
    })

    test('shows an error when the file is not a CSV', async () => {
      const res = await upload({ type: 'add', selectScheme: SFI, holdCategoryId: 1 }, 'x', 'text/plain')
      expect(res.statusCode).toBe(400)
      expect(getErrors(res)).toEqual(['Provide a CSV file'])
    })

    test('shows an error when the file is too large', async () => {
      const res = await upload({ type: 'add', selectScheme: SFI, holdCategoryId: 1 }, 'a'.repeat(MAX_BYTES + 1))
      expect(res.statusCode).toBe(400)
      expect(getErrors(res)).toEqual(['The uploaded file is too large. Please upload a file smaller than 1 MB.'])
    })

    test('fails the job when the processing service fails', async () => {
      postProcessing.mockRejectedValue(new Error('down'))
      jest.spyOn(console, 'error').mockImplementation(() => {})
      const res = await upload({ type: 'remove', selectScheme: SFI, holdCategoryId: 1 })
      expect(res.statusCode).toBe(200)
      expect(await getJobStatus(res)).toEqual({
        status: 'failed',
        message: 'An error occurred while processing the data: down'
      })
    })
  })

  describe('hold types', () => {
    test('lists hold types grouped by scheme and marks mandatory types', async () => {
      const $ = load(await server.inject({ method: 'GET', url: HOLDS_PATHS.TYPES, auth }))
      const text = $('.govuk-accordion').text()
      expect(text).toContain(SFI)
      expect(text).toContain('DAX rejection (mandatory)')
      expect($('a[href="/payment-holds/edit-type?holdCategoryId=2"]')).toHaveLength(0)
      expect($('a[href="/payment-holds/edit-type?holdCategoryId=1"]')).toHaveLength(1)
    })

    test.each([
      ['createdCategory=New', 'New has been successfully created.'],
      ['editedCategory=New', 'New has been successfully renamed.'],
      ['removedCategory=New', 'New has been successfully removed.']
    ])('shows a success banner for %s', async (query, message) => {
      const $ = load(await server.inject({ method: 'GET', url: `${HOLDS_PATHS.TYPES}?${query}`, auth }))
      expect($('.govuk-notification-banner__heading').text()).toContain(message)
    })

    test('creates a hold type', async () => {
      const res = await postForm(HOLDS_PATHS.ADD_TYPE, { schemeId: 2, categoryName: 'New type' }, HOLDS_PATHS.ADD_TYPE)
      expect(postProcessing).toHaveBeenCalledWith('/add-hold-type', { categoryName: 'New type', schemeId: 2 }, null)
      expect(res.headers.location).toBe(`${HOLDS_PATHS.TYPES}?createdCategory=New%20type`)
    })

    test('rejects a reserved hold type name', async () => {
      const res = await postForm(HOLDS_PATHS.ADD_TYPE, { schemeId: 2, categoryName: 'DAX rejection' }, HOLDS_PATHS.ADD_TYPE)
      expect(res.statusCode).toBe(400)
      expect(getErrors(res)).toEqual(['This hold type name is reserved and cannot be used'])
      expect(postProcessing).not.toHaveBeenCalled()
    })

    test.each([
      [HOLDS_PATHS.EDIT_TYPE, ''],
      [HOLDS_PATHS.EDIT_TYPE, '?holdCategoryId=2'],
      [HOLDS_PATHS.REMOVE_TYPE, ''],
      [HOLDS_PATHS.REMOVE_TYPE, '?holdCategoryId=3']
    ])('redirects %s%s for a missing or mandatory hold type', async (path, query) => {
      const res = await server.inject({ method: 'GET', url: `${path}${query}`, auth })
      expect(res.statusCode).toBe(302)
      expect(res.headers.location).toBe(HOLDS_PATHS.TYPES)
    })

    test('shows the edit page for an editable hold type', async () => {
      const $ = load(await server.inject({ method: 'GET', url: `${HOLDS_PATHS.EDIT_TYPE}?holdCategoryId=1`, auth }))
      expect($('input[name=holdCategoryId]').val()).toBe('1')
      expect($('input[name=categoryName]').val()).toBe('Outstanding debt')
    })

    test('renames a hold type', async () => {
      const res = await postForm(HOLDS_PATHS.EDIT_TYPE, { holdCategoryId: 1, categoryName: 'Renamed' }, `${HOLDS_PATHS.EDIT_TYPE}?holdCategoryId=1`)
      expect(postProcessing).toHaveBeenCalledWith('/edit-hold-type', { categoryName: 'Renamed', holdCategoryId: 1 }, null)
      expect(res.headers.location).toBe(`${HOLDS_PATHS.TYPES}?editedCategory=Renamed`)
    })

    test('shows a validation error when a rename fails validation', async () => {
      const res = await postForm(HOLDS_PATHS.EDIT_TYPE, { holdCategoryId: 1, categoryName: '' }, `${HOLDS_PATHS.EDIT_TYPE}?holdCategoryId=1`)
      expect(res.statusCode).toBe(400)
      expect(getErrors(res)).toEqual(['Provide a hold type name'])
      expect(postProcessing).not.toHaveBeenCalled()
    })

    test('does not remove a mandatory hold type', async () => {
      const res = await postForm(HOLDS_PATHS.REMOVE_TYPE_CONFIRM, { holdCategoryId: 2 }, `${HOLDS_PATHS.REMOVE_TYPE}?holdCategoryId=1`)
      expect(postProcessing).not.toHaveBeenCalled()
      expect(res.headers.location).toBe(HOLDS_PATHS.TYPES)
    })

    test('shows the remove confirmation for an editable hold type', async () => {
      const $ = load(await server.inject({ method: 'GET', url: `${HOLDS_PATHS.REMOVE_TYPE}?holdCategoryId=1`, auth }))
      expect($('h1').text()).toContain(`Are you sure you want to remove Outstanding debt from ${SFI}?`)
    })

    test('removes a hold type', async () => {
      const res = await postForm(HOLDS_PATHS.REMOVE_TYPE_CONFIRM, { holdCategoryId: 1 }, `${HOLDS_PATHS.REMOVE_TYPE}?holdCategoryId=1`)
      expect(postProcessing).toHaveBeenCalledWith('/remove-hold-type', { holdCategoryId: 1 })
      expect(res.headers.location).toBe(`${HOLDS_PATHS.TYPES}?removedCategory=Outstanding%20debt`)
    })

    test('redirects with an error when a hold type cannot be removed', async () => {
      postProcessing.mockRejectedValue(new Error('active holds'))
      jest.spyOn(console, 'error').mockImplementation(() => {})
      const res = await postForm(HOLDS_PATHS.REMOVE_TYPE_CONFIRM, { holdCategoryId: 1 }, `${HOLDS_PATHS.REMOVE_TYPE}?holdCategoryId=1`)
      expect(res.headers.location).toBe('payment-holds/types?error=true')
    })
  })
})
