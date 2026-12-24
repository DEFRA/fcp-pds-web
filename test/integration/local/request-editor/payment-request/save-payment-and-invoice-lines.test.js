const db = require('../../../../../app/database')
const { truncate } = require('../../../../helpers/truncate')
const { savePaymentAndInvoiceLines } = require('../../../../../app/request-editor/payment-request')

let paymentRequest
let categoryId

describe('savePaymentAndInvoiceLines tests', () => {
  const resetData = async () => {
    await truncate(['paymentRequests'])
    await truncate(['invoiceLines'])
  }

  beforeEach(async () => {
    categoryId = 1
    paymentRequest = {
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
      value: 15000,
      invoiceLines: [
        {
          schemeCode: '80001',
          accountCode: 'SOS273',
          fundCode: 'DRD10',
          agreementNumber: 'SIP00000000000001',
          description: 'G00 - Gross value of claim',
          value: 25000
        }
      ]
    }
    await resetData()
  })

  afterAll(async () => {
    await resetData()
    await db.close()
  })

  test('should save payment request and invoice lines correctly', async () => {
    const paymentRequestId = await savePaymentAndInvoiceLines(paymentRequest, categoryId)

    const pr = await db.paymentRequest().where({ paymentRequestId }).first()
    expect(pr.paymentRequestId).toBe(paymentRequestId)
    expect(parseInt(pr.frn)).toBe(paymentRequest.frn)

    const invoiceLine = await db.invoiceLine().where({ paymentRequestId }).first()
    expect(invoiceLine.value).toBe(paymentRequest.invoiceLines[0].value)
    expect(invoiceLine.paymentRequestId).toBe(paymentRequestId)
    expect(invoiceLine.schemeCode).toBe(paymentRequest.invoiceLines[0].schemeCode)
    expect(invoiceLine.agreementNumber).toBe(paymentRequest.invoiceLines[0].agreementNumber)
  })

  test('should save invoice line without agreement number if not present', async () => {
    delete paymentRequest.invoiceLines[0].agreementNumber
    const paymentRequestId = await savePaymentAndInvoiceLines(paymentRequest, categoryId)

    const invoiceLine = await db.invoiceLine().where({ paymentRequestId }).first()
    expect(invoiceLine.agreementNumber).toBeNull()
  })

  test('should overwrite existing paymentRequestId on invoice line', async () => {
    paymentRequest.invoiceLines[0].paymentRequestId = 999
    const paymentRequestId = await savePaymentAndInvoiceLines(paymentRequest, categoryId)

    const invoiceLine = await db.invoiceLine().where({ paymentRequestId }).first()
    expect(invoiceLine.paymentRequestId).toBe(paymentRequestId)
  })
})
