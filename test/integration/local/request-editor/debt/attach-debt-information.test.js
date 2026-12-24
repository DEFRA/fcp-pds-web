jest.mock('../../../../../app/event')
const { sendEnrichRequestBlockedEvent } = require('../../../../../app/event')

const db = require('../../../../../app/database')
const { truncate } = require('../../../../helpers/truncate')
const {
  attachDebtInformationIfExists,
  checkDebts
} = require('../../../../../app/request-editor/debt')

const { mockDebt1, mockQuality, mockRequest } = require('../../../../mocks/debt-information')

global.console.log = jest.fn()

const resetData = async () => {
  await truncate(['qualityChecks'])
  await truncate(['debtData'])
  await truncate(['paymentRequests'])
}

describe('attachDebtInformationIfExists', () => {
  let paymentRequest

  beforeEach(async () => {
    await resetData()

    await db.debtData().insert(mockDebt1)
    await db.qualityCheck().insert(mockQuality)
    const { invoiceLines, ...requestRow } = mockRequest
    ;[paymentRequest] = await db.paymentRequest().insert(requestRow).returning('*')
  })

  afterEach(async () => {
    jest.resetAllMocks()
  })

  afterAll(async () => {
    await resetData()
    await db.close()
  })

  const runAndFetch = async () => {
    await attachDebtInformationIfExists(paymentRequest)
    return db.debtData()
  }

  test('calls sendEnrichRequestBlockedEvent when no debt and alerting enabled', async () => {
    await truncate(['debtData'])
    await attachDebtInformationIfExists(paymentRequest)
    expect(sendEnrichRequestBlockedEvent).toHaveBeenCalled()
  })

  test('calls sendEnrichRequestBlockedEvent with paymentRequest spread', async () => {
    await truncate(['debtData'])
    await attachDebtInformationIfExists(paymentRequest)
    expect(sendEnrichRequestBlockedEvent).toHaveBeenCalledWith({ ...paymentRequest })
  })

  test('does not call sendEnrichRequestBlockedEvent when debt exists', async () => {
    await runAndFetch()
    expect(sendEnrichRequestBlockedEvent).not.toHaveBeenCalled()
  })
})

describe('checkDebts', () => {
  test.each([
    ['aaaaaaa'],
    ['not-a-number'],
    [undefined],
    [null]
  ])('returns empty object when FRN is invalid (%s)', async frn => {
    const result = await checkDebts(1, frn, 'REF', 100)
    expect(result).toStrictEqual({})
  })
})
