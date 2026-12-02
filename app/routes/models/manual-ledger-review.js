const { FAILED, PASSED } = require('../../constants/request-editor/statuses')
const { INVALID_RADIO_LEDGER_REVIEW_ERROR } = require('../../constants/validation-errors')

function viewModel (manualLedgerData, error) {
  this.model = {
    manualLedgerData,
    ledgerAgreement: createLedgerAgreementComponent(error)
  }

  if (error) {
    this.model.errorMessage = [{ text: INVALID_RADIO_LEDGER_REVIEW_ERROR, href: '#status' }]
  }
}

const createLedgerAgreementComponent = (error) => {
  const LedgerAgreementComponent = {
    classes: 'govuk-radios--small',
    id: 'status',
    name: 'status',
    fieldset: {
      legend: {
        text: 'Has the request been edited correctly?',
        classes: 'govuk-fieldset__legend--s'
      }
    },
    hint: {
      text: 'Correctly edited requests will be immediately released from the editor.'
    },
    items: [
      {
        text: 'Yes, edited correctly',
        value: PASSED
      },
      {
        text: 'No, not edited correctly',
        value: FAILED
      }
    ]
  }

  if (error) {
    LedgerAgreementComponent.errorMessage = {
      text: INVALID_RADIO_LEDGER_REVIEW_ERROR
    }
  }

  return LedgerAgreementComponent
}

module.exports = viewModel
