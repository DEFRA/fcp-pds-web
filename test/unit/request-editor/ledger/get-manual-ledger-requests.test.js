jest.mock('../../../../app/database')
jest.mock('../../../../app/request-editor/payment-request/get-payment-requests-with-lines')

const { manualLedgerPaymentRequest } = require('../../../../app/database')
const {
  getPaymentRequestsWithLines
} = require('../../../../app/request-editor/payment-request/get-payment-requests-with-lines')
const {
  getManualLedgerRequests
} = require('../../../../app/request-editor/ledger/get-manual-ledger-requests')

describe('getManualLedgerRequests', () => {
  beforeEach(() => {
    jest.clearAllMocks()
  })

  test('gets active manual ledger requests in order', async () => {
    const orderBy = jest.fn().mockResolvedValue([
      { paymentRequestId: 10, ledgerPaymentRequestId: 101, active: true },
      { paymentRequestId: 10, ledgerPaymentRequestId: 102, active: true }
    ])
    const where = jest.fn().mockReturnValue({ orderBy })

    manualLedgerPaymentRequest.mockReturnValue({ where })

    getPaymentRequestsWithLines.mockResolvedValue([
      { paymentRequestId: 101, ledger: 'AR' },
      { paymentRequestId: 102, ledger: 'AP' }
    ])

    const result = await getManualLedgerRequests(10)

    expect(manualLedgerPaymentRequest).toHaveBeenCalledTimes(1)
    expect(where).toHaveBeenCalledWith({
      paymentRequestId: 10,
      active: true
    })
    expect(orderBy).toHaveBeenCalledWith('manualLedgerPaymentRequestId', 'asc')
    expect(getPaymentRequestsWithLines).toHaveBeenCalledWith(
      [101, 102],
      { includeSchemes: true }
    )
    expect(result).toEqual([
      {
        paymentRequestId: 10,
        ledgerPaymentRequestId: 101,
        active: true,
        ledgerPaymentRequest: { paymentRequestId: 101, ledger: 'AR' }
      },
      {
        paymentRequestId: 10,
        ledgerPaymentRequestId: 102,
        active: true,
        ledgerPaymentRequest: { paymentRequestId: 102, ledger: 'AP' }
      }
    ])
  })

  test('sets ledgerPaymentRequest to null when no matching payment request is found', async () => {
    const orderBy = jest.fn().mockResolvedValue([
      { paymentRequestId: 10, ledgerPaymentRequestId: 101, active: true }
    ])
    const where = jest.fn().mockReturnValue({ orderBy })

    manualLedgerPaymentRequest.mockReturnValue({ where })
    getPaymentRequestsWithLines.mockResolvedValue([])

    const result = await getManualLedgerRequests(10)

    expect(result).toEqual([
      {
        paymentRequestId: 10,
        ledgerPaymentRequestId: 101,
        active: true,
        ledgerPaymentRequest: null
      }
    ])
  })

  test('passes an empty list when no manual ledger requests exist', async () => {
    const orderBy = jest.fn().mockResolvedValue([])
    const where = jest.fn().mockReturnValue({ orderBy })

    manualLedgerPaymentRequest.mockReturnValue({ where })
    getPaymentRequestsWithLines.mockResolvedValue([])

    const result = await getManualLedgerRequests(10)

    expect(getPaymentRequestsWithLines).toHaveBeenCalledWith(
      [],
      { includeSchemes: true }
    )
    expect(result).toEqual([])
  })
})
