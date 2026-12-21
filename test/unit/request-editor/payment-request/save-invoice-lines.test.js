jest.mock('../../../../app/database', () => ({
  invoiceLine: jest.fn()
}))

jest.mock('../../../../app/constants/tables', () => ({
  invoiceLine: 'invoiceLine-table'
}))

jest.mock('../../../../app/constants/columns', () => ({
  pickColumns: jest.fn()
}))

const { invoiceLine } = require('../../../../app/database')
const TABLES = require('../../../../app/constants/tables')
const { pickColumns } = require('../../../../app/constants/columns')
const { saveInvoiceLines } = require('../../../../app/request-editor/payment-request/save-invoice-lines')

describe('saveInvoiceLines', () => {
  const paymentRequestId = 123

  let invoiceLineQuery
  let invoiceLines
  let transaction

  beforeEach(() => {
    jest.clearAllMocks()

    invoiceLineQuery = {
      insert: jest.fn().mockResolvedValue()
    }
    invoiceLine.mockReturnValue(invoiceLineQuery)
    pickColumns.mockImplementation(line => ({ picked: true, ...line }))

    transaction = { id: 'transaction' }

    invoiceLines = [
      { invoiceLineId: 1, description: 'G00 - Gross value of claim', value: 25000 },
      { invoiceLineId: 2, description: 'P02 - Over declaration penalty', value: -10000 }
    ]
  })

  describe('when there are no invoice lines', () => {
    test('does not insert anything', async () => {
      await saveInvoiceLines([], paymentRequestId, transaction)

      expect(invoiceLine).not.toHaveBeenCalled()
      expect(invoiceLineQuery.insert).not.toHaveBeenCalled()
      expect(pickColumns).not.toHaveBeenCalled()
    })
  })

  describe('inserting invoice lines', () => {
    test('inserts one row per invoice line', async () => {
      await saveInvoiceLines(invoiceLines, paymentRequestId, transaction)

      expect(invoiceLine).toHaveBeenCalledTimes(2)
      expect(invoiceLineQuery.insert).toHaveBeenCalledTimes(2)
    })

    test('uses the transaction when one is provided', async () => {
      await saveInvoiceLines(invoiceLines, paymentRequestId, transaction)

      expect(invoiceLine).toHaveBeenNthCalledWith(1, transaction)
      expect(invoiceLine).toHaveBeenNthCalledWith(2, transaction)
    })

    test.each([undefined, null])('uses undefined when the transaction is %p', async (emptyTransaction) => {
      await saveInvoiceLines(invoiceLines, paymentRequestId, emptyTransaction)

      expect(invoiceLine).toHaveBeenNthCalledWith(1, undefined)
      expect(invoiceLine).toHaveBeenNthCalledWith(2, undefined)
    })

    test('picks columns using the invoiceLine table for each line', async () => {
      await saveInvoiceLines(invoiceLines, paymentRequestId, transaction)

      expect(pickColumns).toHaveBeenCalledTimes(2)
      expect(pickColumns).toHaveBeenNthCalledWith(
        1,
        expect.objectContaining({ description: 'G00 - Gross value of claim', value: 25000 }),
        TABLES.invoiceLine
      )
      expect(pickColumns).toHaveBeenNthCalledWith(
        2,
        expect.objectContaining({ description: 'P02 - Over declaration penalty', value: -10000 }),
        TABLES.invoiceLine
      )
    })

    test('sets the paymentRequestId on each line before picking columns', async () => {
      await saveInvoiceLines(invoiceLines, paymentRequestId, transaction)

      expect(pickColumns.mock.calls[0][0].paymentRequestId).toBe(paymentRequestId)
      expect(pickColumns.mock.calls[1][0].paymentRequestId).toBe(paymentRequestId)
    })

    test('overwrites an existing paymentRequestId on a line', async () => {
      invoiceLines[0].paymentRequestId = 999

      await saveInvoiceLines(invoiceLines, paymentRequestId, transaction)

      expect(pickColumns.mock.calls[0][0].paymentRequestId).toBe(paymentRequestId)
    })

    test('inserts the result of pickColumns', async () => {
      pickColumns
        .mockReturnValueOnce({ row: 1 })
        .mockReturnValueOnce({ row: 2 })

      await saveInvoiceLines(invoiceLines, paymentRequestId, transaction)

      expect(invoiceLineQuery.insert).toHaveBeenNthCalledWith(1, { row: 1 })
      expect(invoiceLineQuery.insert).toHaveBeenNthCalledWith(2, { row: 2 })
    })

    test('removes invoiceLineId from each line', async () => {
      await saveInvoiceLines(invoiceLines, paymentRequestId, transaction)

      expect(invoiceLines[0]).not.toHaveProperty('invoiceLineId')
      expect(invoiceLines[1]).not.toHaveProperty('invoiceLineId')
      expect(pickColumns.mock.calls[0][0]).not.toHaveProperty('invoiceLineId')
      expect(pickColumns.mock.calls[1][0]).not.toHaveProperty('invoiceLineId')
    })

    test('does not add paymentRequestId to the original lines', async () => {
      await saveInvoiceLines(invoiceLines, paymentRequestId, transaction)

      expect(invoiceLines[0]).not.toHaveProperty('paymentRequestId')
      expect(invoiceLines[1]).not.toHaveProperty('paymentRequestId')
    })

    test('inserts lines sequentially in order', async () => {
      const order = []
      pickColumns.mockImplementation(line => ({ description: line.description }))
      invoiceLineQuery.insert.mockImplementation(async (row) => {
        order.push(`start ${row.description}`)
        await Promise.resolve()
        order.push(`end ${row.description}`)
      })

      await saveInvoiceLines(invoiceLines, paymentRequestId, transaction)

      expect(order).toEqual([
        'start G00 - Gross value of claim',
        'end G00 - Gross value of claim',
        'start P02 - Over declaration penalty',
        'end P02 - Over declaration penalty'
      ])
    })
  })

  describe('error handling', () => {
    test('rethrows when an insert fails', async () => {
      const error = new Error('Insert failed')
      invoiceLineQuery.insert.mockRejectedValue(error)

      await expect(saveInvoiceLines(invoiceLines, paymentRequestId, transaction)).rejects.toThrow(error.message)
    })

    test('does not insert remaining lines after a failure', async () => {
      invoiceLineQuery.insert.mockRejectedValueOnce(new Error('Insert failed'))

      await expect(saveInvoiceLines(invoiceLines, paymentRequestId, transaction)).rejects.toThrow('Insert failed')

      expect(invoiceLineQuery.insert).toHaveBeenCalledTimes(1)
    })

    test('rethrows when pickColumns fails', async () => {
      pickColumns.mockImplementation(() => { throw new Error('Pick columns failed') })

      await expect(saveInvoiceLines(invoiceLines, paymentRequestId, transaction)).rejects.toThrow('Pick columns failed')

      expect(invoiceLineQuery.insert).not.toHaveBeenCalled()
    })

    test('rejects when invoiceLines is not iterable', async () => {
      await expect(saveInvoiceLines(undefined, paymentRequestId, transaction)).rejects.toThrow()
    })
  })
})
