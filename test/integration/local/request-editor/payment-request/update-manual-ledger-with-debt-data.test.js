const mockSendEvent = jest.fn()
const mockPublishEvent = jest.fn()

const MockPublishEvent = jest.fn().mockImplementation(() => ({ sendEvent: mockSendEvent }))
const MockEventPublisher = jest.fn().mockImplementation(() => ({ publishEvent: mockPublishEvent }))

jest.mock('ffc-pay-event-publisher', () => ({
  PublishEvent: MockPublishEvent,
  EventPublisher: MockEventPublisher
}))

const { getSchemeIds, getSchemeNames } = require('ffc-pay-schemes')
const { SFI_PILOT: SCHEME_ID_SFI_PILOT } = getSchemeIds()
const { SFI_PILOT: SCHEME_NAME_SFI_PILOT } = getSchemeNames()
const db = require('../../../../../app/database')
const { truncate } = require('../../../../helpers/truncate')
const { updateManualLedgerWithDebtData, attachDebtToManualLedger } = require('../../../../../app/request-editor/ledger')
const { AR, AP } = require('../../../../../app/constants/ledgers')
const { PENDING } = require('../../../../../app/constants/request-editor/statuses')
const { ADMINISTRATIVE } = require('../../../../../app/constants/request-editor/debt-types')
const { convertDateToDDMMYYYY } = require('../../../../../app/helpers')

let scheme
let paymentRequest
let qualityCheck
let manualLedgerPaymentRequest

const resetData = async () => {
  await truncate(['qualityChecks'])
  await truncate(['debtData'])
  await truncate(['schemes'])
  await truncate(['manualLedgerPaymentRequest'])
  await truncate(['paymentRequests'])
}

const recoveryDate = () => {
  const date = new Date()
  return convertDateToDDMMYYYY(date.getDate(), date.getMonth(), date.getYear())
}

const insertPaymentRequest = ({ invoiceLines, ...row }) => db.paymentRequest().insert(row)

describe('Manual Ledger Processing', () => {
  beforeEach(async () => {
    await resetData()

    scheme = { schemeId: SCHEME_ID_SFI_PILOT, name: SCHEME_NAME_SFI_PILOT }
    paymentRequest = {
      paymentRequestId: 1,
      sourceSystem: 'SFIP',
      deliveryBody: 'RP00',
      invoiceNumber: 'S00000001SFIP000001V001',
      frn: 1234567890,
      sbi: 123456789,
      paymentRequestNumber: 1,
      agreementNumber: 'SIP00000000000001',
      contractNumber: 'SFIP000001',
      marketingYear: 2022,
      currency: 'GBP',
      schedule: 'M12',
      dueDate: '2015-08-15',
      value: 2000,
      netValue: 3000,
      categoryId: 2,
      invoiceLines: [
        { schemeCode: '80001', accountCode: 'SOS273', fundCode: 'DRD10', description: 'G00 - Gross value of claim', value: 25000 },
        { schemeCode: '80001', accountCode: 'SOS273', fundCode: 'DRD10', description: 'P02 - Over declaration penalty', value: -10000 }
      ]
    }

    qualityCheck = { qualityCheckId: 1, paymentRequestId: 1, status: PENDING }
    manualLedgerPaymentRequest = { paymentRequestId: 1, ledgerPaymentRequestId: 1, active: true, original: true }

    await db.scheme().insert(scheme)
  })

  afterAll(async () => {
    await resetData()
    await db.close()
  })

  test.each([
    [AP, 2, 'manual ledger not updated when ledger is AP'],
    [AR, 4, 'manual ledger updated when ledger is AR and matching debt-data exists']
  ])('manual ledger updates correctly for ledger %s', async (ledger, expectedCategoryId, description) => {
    paymentRequest.ledger = ledger
    await insertPaymentRequest(paymentRequest)
    await db.qualityCheck().insert(qualityCheck)
    await db.manualLedgerPaymentRequest().insert(manualLedgerPaymentRequest)
    await db.debtData().insert({ debtDataId: 1, frn: 1234567890, reference: 'SIP00000000000001', paymentRequestId: ledger === AR ? null : 1, netValue: 1500, debtType: ledger === AR ? ADMINISTRATIVE : undefined, recoveryDate: recoveryDate() })

    await updateManualLedgerWithDebtData(paymentRequest.paymentRequestId)
    const updatedPR = await db.paymentRequest().where({ paymentRequestId: paymentRequest.paymentRequestId }).first()
    expect(updatedPR.categoryId).toBe(expectedCategoryId)
  })

  test('manual ledger is published to ffc-pay-quality-check if debt data is already attached', async () => {
    await insertPaymentRequest(paymentRequest)
    await db.qualityCheck().insert(qualityCheck)
    await db.debtData().insert({ debtDataId: 1, frn: 1234567890, reference: 'SIP00000000000001', paymentRequestId: 1, netValue: 15000 })

    await updateManualLedgerWithDebtData(paymentRequest.paymentRequestId)
    const qcAfterUpdate = await db.qualityCheck().where({ paymentRequestId: paymentRequest.paymentRequestId }).first()
    expect(qcAfterUpdate.status).toBe(PENDING)
  })

  test('manual ledger attaches a copy of the debt data when ledger is AR', async () => {
    paymentRequest.ledger = AR
    await insertPaymentRequest(paymentRequest)
    await db.qualityCheck().insert(qualityCheck)
    await db.manualLedgerPaymentRequest().insert(manualLedgerPaymentRequest)
    await db.debtData().insert({ frn: 1234567890, reference: 'SIP00000000000001', paymentRequestId: null, netValue: 3000, debtType: ADMINISTRATIVE, recoveryDate: recoveryDate() })

    const debtBefore = await db.debtData().orderBy('debtDataId')
    expect(debtBefore).toHaveLength(1)
    expect(debtBefore[0].paymentRequestId).toBeNull()

    await updateManualLedgerWithDebtData(paymentRequest.paymentRequestId)

    const debtAfter = await db.debtData().orderBy('debtDataId')
    expect(debtAfter).toHaveLength(2)
    expect(debtAfter[0].paymentRequestId).toBeNull()
    expect(debtAfter[1].paymentRequestId).toBe(1)
    expect(debtAfter[1].frn).toBe(debtBefore[0].frn)
    expect(debtAfter[1].reference).toBe(debtBefore[0].reference)
  })

  test('manual ledger does not attach debt data when ledger is not AR', async () => {
    paymentRequest.ledger = AP
    await insertPaymentRequest(paymentRequest)
    await db.qualityCheck().insert(qualityCheck)
    await db.manualLedgerPaymentRequest().insert(manualLedgerPaymentRequest)
    await db.debtData().insert({ debtDataId: 1, frn: 1234567890, reference: 'SIP00000000000001', paymentRequestId: null, netValue: 3000 })

    const debtBefore = await db.debtData().where({ debtDataId: 1 }).first()
    expect(debtBefore.paymentRequestId).toBeNull()

    await updateManualLedgerWithDebtData(paymentRequest.paymentRequestId)

    const debtAfter = await db.debtData().where({ debtDataId: 1 }).first()
    expect(debtAfter.paymentRequestId).toBeNull()
  })

  test('attaches debt type to manual ledger payment request', async () => {
    await insertPaymentRequest(paymentRequest)
    await db.qualityCheck().insert(qualityCheck)
    await db.manualLedgerPaymentRequest().insert(manualLedgerPaymentRequest)
    await db.debtData().insert({ debtDataId: 1, frn: 1234567890, reference: 'SIP00000000000001', paymentRequestId: 1, netValue: 3000, debtType: ADMINISTRATIVE, recoveryDate: recoveryDate() })

    const prBefore = await db.paymentRequest().where({ paymentRequestId: paymentRequest.paymentRequestId }).first()
    expect(prBefore.debtType).toBe(undefined)

    await attachDebtToManualLedger({ paymentRequest: prBefore })
    expect(prBefore.debtType).toBe(ADMINISTRATIVE)
  })
})
