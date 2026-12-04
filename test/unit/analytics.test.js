const path = require('node:path')
const vm = require('node:vm')
const cheerio = require('cheerio')
const nunjucks = require('nunjucks')

const containerId = 'GTM-NL7G6CGR'
const tagUrl = 'https://www.googletagmanager.com/gtm.js?id='
const startupCommand = "gtag('js', new Date())"
const environment = new nunjucks.Environment(new nunjucks.FileSystemLoader([
  path.join(__dirname, '../../app/views'),
  path.join(__dirname, '../../node_modules/govuk-frontend/dist')
]), { autoescape: true })

environment.addGlobal('getAssetPath', assetPath => `/static${assetPath}`)

describe('Google Tag Manager', () => {
  describe.each(['_layout.template.njk', '_layout.njk'])('%s', template => {
    const renderLayout = context => environment.render(template, {
      serviceName: 'Payment and Document Services',
      auth: { isAuthenticated: false },
      googleTagManagerContainerId: containerId,
      analyticsEnabled: true,
      analyticsAlwaysTrack: false,
      ...context
    })

    test.each([
      ['no preference', undefined],
      ['no decision', { analytics: false, confirmed: false }],
      ['rejected analytics', { analytics: false, confirmed: true }],
      ['no analytics permission', { confirmed: true }]
    ])('does not render GTM with %s', (_description, cookiesPolicy) => {
      const html = renderLayout({ cookiesPolicy })

      expect(html).not.toContain('www.googletagmanager.com')
      expect(html).not.toContain(startupCommand)
    })

    test('renders the GTM bootstrap in the head and noscript tag after consent', () => {
      const html = renderLayout({ cookiesPolicy: { analytics: true, confirmed: true } })
      const $ = cheerio.load(html)

      expect($(`head script[async][src="${tagUrl}${containerId}"]`)).toHaveLength(1)
      expect($('head').html()).toContain(startupCommand)
      expect(html).toContain(`https://www.googletagmanager.com/ns.html?id=${containerId}`)
      expect(html.split(tagUrl)).toHaveLength(2)
      expect(html).not.toContain('googletagmanager.com/gtag/js')
      expect(html).not.toContain("gtag('config'")
    })

    test.each([
      [false, false, false, false],
      [false, false, true, false],
      [false, true, false, false],
      [false, true, true, false],
      [true, false, false, false],
      [true, false, true, true],
      [true, true, false, true],
      [true, true, true, true]
    ])('enabled=%s, alwaysTrack=%s, consent=%s renders analytics=%s', (analyticsEnabled, analyticsAlwaysTrack, analytics, expected) => {
      const html = renderLayout({
        analyticsEnabled,
        analyticsAlwaysTrack,
        cookiesPolicy: { analytics, confirmed: true }
      })

      expect(html.includes(startupCommand)).toBe(expected)
      expect(html.includes(`ns.html?id=${containerId}`)).toBe(expected)
    })

    test.each([undefined, null, {}])('allows an explicit override without a consent preference (%s)', cookiesPolicy => {
      const html = renderLayout({ analyticsAlwaysTrack: true, cookiesPolicy })

      expect(html).toContain(tagUrl)
      expect(html).toContain(`ns.html?id=${containerId}`)
    })

    test('fails closed when the global enabled setting is missing', () => {
      const html = renderLayout({
        analyticsEnabled: undefined,
        analyticsAlwaysTrack: true,
        cookiesPolicy: { analytics: true, confirmed: true }
      })

      expect(html).not.toContain('www.googletagmanager.com')
    })

    test.each([
      ['', false],
      [undefined, false],
      ['', true],
      [undefined, true]
    ])('does not render without a container ID (%s), even with alwaysTrack=%s', (googleTagManagerContainerId, analyticsAlwaysTrack) => {
      const html = renderLayout({
        cookiesPolicy: { analytics: true, confirmed: true },
        googleTagManagerContainerId,
        analyticsAlwaysTrack
      })

      expect(html).not.toContain('www.googletagmanager.com')
      expect(html).not.toContain(startupCommand)
    })
  })

  describe('tag initialisation', () => {
    const renderHead = googleTagManagerContainerId => environment.render('tag-manager/_head-content.njk', {
      googleTagManagerContainerId
    })

    const initialiseTag = dataLayer => {
      const $ = cheerio.load(renderHead(containerId))
      const inlineScript = $('script:not([src])').html()
      const window = { dataLayer, Date }
      window.window = window

      vm.runInNewContext(inlineScript, window)
      return window.dataLayer
    }

    test('creates the data layer and queues the startup command', () => {
      const dataLayer = initialiseTag()

      expect(dataLayer).toHaveLength(1)
      expect(Array.from(dataLayer[0])).toEqual(['js', expect.any(Date)])
    })

    test('preserves events already in the data layer', () => {
      const existingEvent = { event: 'existing-event' }
      const dataLayer = [existingEvent]

      expect(initialiseTag(dataLayer)).toBe(dataLayer)
      expect(dataLayer).toHaveLength(2)
      expect(dataLayer[0]).toBe(existingEvent)
      expect(dataLayer[1][0]).toBe('js')
    })

    test('uses the configured container ID rather than a hard-coded ID', () => {
      const customContainerId = 'GTM-TEST1234'
      const html = renderHead(customContainerId)
      const $ = cheerio.load(html)

      expect($(`script[async][src="${tagUrl}${customContainerId}"]`)).toHaveLength(1)
      expect(html).not.toContain(containerId)
    })
  })

  describe('configuration', () => {
    const environmentVariables = [
      'GOOGLE_TAG_MANAGER_CONTAINER_ID',
      'ANALYTICS_ENABLED',
      'ANALYTICS_ALWAYS_TRACK'
    ]
    const originalEnvironment = Object.fromEntries(environmentVariables.map(name => [name, process.env[name]]))

    beforeEach(() => {
      for (const name of environmentVariables) {
        delete process.env[name]
      }
    })

    afterEach(() => {
      for (const [name, value] of Object.entries(originalEnvironment)) {
        if (value === undefined) {
          delete process.env[name]
        } else {
          process.env[name] = value
        }
      }
    })

    test('defaults to no container ID when the environment variable is absent', () => {
      delete process.env.GOOGLE_TAG_MANAGER_CONTAINER_ID

      jest.isolateModules(() => {
        const config = require('../../app/config')
        expect(config.get('googleTagManagerContainerId')).toBe('')
      })
    })

    test('reads the container ID from the environment variable', () => {
      process.env.GOOGLE_TAG_MANAGER_CONTAINER_ID = 'GTM-TEST1234'

      jest.isolateModules(() => {
        const config = require('../../app/config')
        expect(config.get('googleTagManagerContainerId')).toBe('GTM-TEST1234')
      })
    })

    test('enables analytics but requires consent by default', () => {
      jest.isolateModules(() => {
        const config = require('../../app/config')
        expect(config.get('analyticsEnabled')).toBe(true)
        expect(config.get('analyticsAlwaysTrack')).toBe(false)
      })
    })

    test.each([
      ['ANALYTICS_ENABLED', 'analyticsEnabled', 'true', true],
      ['ANALYTICS_ENABLED', 'analyticsEnabled', 'false', false],
      ['ANALYTICS_ALWAYS_TRACK', 'analyticsAlwaysTrack', 'true', true],
      ['ANALYTICS_ALWAYS_TRACK', 'analyticsAlwaysTrack', 'false', false]
    ])('parses %s=%s as a Boolean', (name, setting, value, expected) => {
      process.env[name] = value

      jest.isolateModules(() => {
        const config = require('../../app/config')
        expect(config.get(setting)).toBe(expected)
      })
    })
  })
})
