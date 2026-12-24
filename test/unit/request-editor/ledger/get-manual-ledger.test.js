jest.mock('../../../../app/database', () => ({
  paymentRequest: jest.fn(),
  invoiceLine: jest.fn()
}))

jest.mock('../../../../app/request-editor/ledger/get-manual-ledger-requests', () => ({
  getManualLedgerRequests: jest.fn()
}))

jest.mock('../../../../app/helpers', () => ({
  addPaymentRequestFields: jest.fn(row => row),
  addInvoiceLineFields: jest.fn(row => row)
}))

const { paymentRequest, invoiceLine } = require('../../../../app/database')
const {
  getManualLedgerRequests
} = require('../../../../app/request-editor/ledger/get-manual-ledger-requests')
const {
  getManualLedger
} = require('../../../../app/request-editor/ledger/get-manual-ledger')

describe('getManualLedger', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  const mockPaymentRequestQuery = row => {
    const first = jest.fn().mockResolvedValue(row)
    const where = jest.fn().mockReturnValue({ first })
    const leftJoin = jest.fn().mockReturnValue({ where })
    const select = jest.fn().mockReturnValue({ leftJoin })

    paymentRequest.mockReturnValue({ select })
  }

  const mockInvoiceLineQuery = lines => {
    const orderBy = jest.fn().mockResolvedValue(lines)
    const where = jest.fn().mockReturnValue({ orderBy })

    invoiceLine.mockReturnValue({ where })
  }

  test('returns a manual ledger payment request with invoice lines and checks', async () => {
    mockPaymentRequestQuery({
      paymentRequestId: 1,
      schemeId: 1,
      schemeName: 'SFI',
      ledger: 'AP',
      value: 100
    })
    mockInvoiceLineQuery([
      { invoiceLineId: 10, description: 'G00', value: 100 }
    ])
    getManualLedgerRequests.mockResolvedValue([
      {
        ledgerPaymentRequestId: 2,
        ledgerPaymentRequest: { paymentRequestId: 2, ledger: 'AR' }
      }
    ])

    const result = await getManualLedger(1)

    expect(result).toEqual({
      paymentRequestId: 1,
      schemeId: 1,
      ledger: 'AP',
      value: 100,
      schemes: { name: 'SFI' },
      invoiceLines: [
        { invoiceLineId: 10, description: 'G00', value: 100 }
      ],
      manualLedgerChecks: [
        {
          ledgerPaymentRequestId: 2,
          ledgerPaymentRequest: { paymentRequestId: 2, ledger: 'AR' }
        }
      ]
    })

    expect(getManualLedgerRequests).toHaveBeenCalledWith(1)
  })

  test('returns an empty object when the payment request does not exist', async () => {
    mockPaymentRequestQuery(undefined)

    const result = await getManualLedger(999)

    expect(result).toEqual({})
    expect(getManualLedgerRequests).not.toHaveBeenCalled()
    expect(invoiceLine).not.toHaveBeenCalled()
  })

  test('returns an empty object when no active manual ledger checks exist', async () => {
    mockPaymentRequestQuery({
      paymentRequestId: 1,
      schemeName: 'SFI'
    })
    getManualLedgerRequests.mockResolvedValue([])

    const result = await getManualLedger(1)

    expect(result).toEqual({})
    expect(invoiceLine).not.toHaveBeenCalled()
  })
})
