const { convertToPounds, toCurrencyString } = require('../../helpers')
const { INVALID_RADIO_LEDGER_CHECK_ERROR } = require('../../constants/validation-errors')

function viewModel (manualLedgerData, error) {
  this.model = {
    manualLedgerData: buildManualLedger(manualLedgerData),
    ledgerAgreement: createLedgerAgreementComponent(error)
  }

  if (error) {
    this.model.errorMessage = [{ text: INVALID_RADIO_LEDGER_CHECK_ERROR, href: '#agree' }]
  }
}

const buildManualLedger = (manualLedgerData) => {
  manualLedgerData.valueInPounds = convertToPounds(manualLedgerData.value)
  manualLedgerData.valueInPoundsText = toCurrencyString(manualLedgerData.valueInPounds)
  manualLedgerData.arAutoValue = 0
  manualLedgerData.apAutoValue = 0
  const ledgerPaymentRequests = manualLedgerData.manualLedgerChecks

  for (const manualLedgerCheck of ledgerPaymentRequests) {
    manualLedgerData[`${manualLedgerCheck.ledgerPaymentRequest.ledger.toLowerCase()}AutoValue`] = convertToPounds(manualLedgerCheck.ledgerPaymentRequest.value)
  }

  return manualLedgerData
}

const createLedgerAgreementComponent = (error) => {
  const LedgerAgreementComponent = {
    classes: 'govuk-radios--small',
    id: 'agree',
    name: 'agree',
    fieldset: {
      legend: {
        text: 'Do you agree with the provisional values?',
        classes: 'govuk-fieldset__legend--s'
      }
    },
    hint: {
      text: 'Approved ledger assignments will need to be reviewed by another person.'
    },
    items: [
      {
        text: 'Yes, I agree',
        value: 'true'
      },
      {
        text: 'No, I do not agree',
        value: 'false'
      }
    ]
  }

  if (error) {
    LedgerAgreementComponent.errorMessage = {
      text: INVALID_RADIO_LEDGER_CHECK_ERROR
    }
  }

  return LedgerAgreementComponent
}

module.exports = viewModel
