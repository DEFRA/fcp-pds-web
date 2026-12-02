const mockGetContainerClient = jest.fn()
jest.mock('../../../app/storage/container-manager', () => ({ getContainerClient: mockGetContainerClient }))
jest.mock('../../../app/config', () => ({ storageConfig: { statementsContainer: 'statements-container' } }))

const MODULE_PATH = '../../../app/statements/search-helpers/get-statement-parts'

describe('get-statement-parts helpers', () => {
  afterEach(() => {
    jest.clearAllMocks()
    // Reset module cache to ensure fresh state for each test
    delete require.cache[require.resolve(MODULE_PATH)]
  })

  describe('parseFilename', () => {
    test('parses expected parts and trims .pdf from timestamp', () => {
      const { parseFilename } = require(MODULE_PATH)
      const input = 'outbound/FFC_PaymentDelinkedStatement_SFI_2024_100_20240101120000.pdf'
      expect(parseFilename(input)).toEqual({
        scheme: 'SFI',
        year: '2024',
        frn: '100',
        timestamp: '01-01-2024 12:00',
        timestamp16: '20240101120000'
      })
    })

    test('returns null when filename has too few parts', () => {
      const { parseFilename } = require(MODULE_PATH)
      expect(parseFilename('short_name.pdf')).toBeNull()
      expect(parseFilename('FFC_SFI_2024.pdf')).toBeNull()
    })

    test('returns null for null, undefined, or empty input', () => {
      const { parseFilename } = require(MODULE_PATH)
      expect(parseFilename(null)).toBeNull()
      expect(parseFilename(undefined)).toBeNull()
      expect(parseFilename('')).toBeNull()
    })

    test('handles filenames with extra underscore parts (ignores extras after timestamp)', () => {
      const { parseFilename } = require(MODULE_PATH)
      const input = 'FFC_PaymentDelinkedStatement_SFI_2024_100_20240101120000_extra.pdf'
      const parsed = parseFilename(input)
      expect(parsed).toEqual({
        scheme: 'SFI',
        year: '2024',
        frn: '100',
        timestamp: '01-01-2024 12:00',
        timestamp16: '20240101120000'
      })
    })

    test('handles filenames without outbound prefix', () => {
      const { parseFilename } = require(MODULE_PATH)
      const input = 'FFC_PaymentDelinkedStatement_SFI_2024_100_20240101120000.pdf'
      expect(parseFilename(input)).toEqual({
        scheme: 'SFI',
        year: '2024',
        frn: '100',
        timestamp: '01-01-2024 12:00',
        timestamp16: '20240101120000'
      })
    })
  })

  describe('getStatementsContainer', () => {
    test('gets the statements container from the container manager', async () => {
      mockGetContainerClient.mockResolvedValue({ client: 'mocked-client' })
      const { getStatementsContainer } = require(MODULE_PATH)

      const result = await getStatementsContainer()

      expect(mockGetContainerClient).toHaveBeenCalledWith('statements-container')
      expect(result).toEqual({ client: 'mocked-client' })
    })

    test('propagates errors from getContainerClient', async () => {
      mockGetContainerClient.mockRejectedValue(new Error('Container client error'))
      const { getStatementsContainer } = require(MODULE_PATH)

      await expect(getStatementsContainer()).rejects.toThrow('Container client error')
    })
  })
})
