const {
  getObjectKey,
  getObjectKeyEquals
} = require('../../helpers')

const {
  ADMINISTRATIVE,
  ADMINISTRATIVE_TEXT,
  IRREGULAR,
  IRREGULAR_TEXT
} = require('../../constants/request-editor/debt-types')

const DEBT_DISCOVERED_KEY = 'debt-discovered'
const DEBT_TYPE_KEY = 'debtType'
const STANDARD_WIDTH_CLASS = 'govuk-input--width-10'
const STANDARD_LABEL_CLASS = 'govuk-label--s'

const buildErrorMessages = (error) => {
  const errorMessages = {}

  if (!error) {
    return errorMessages
  }

  for (const x of error.details) {
    errorMessages[x.context.key] = x.message
  }

  errorMessages.summary = error.details.map(x => ({
    text: x.message,
    href: `#${x.context.key}`
  }))

  errorMessages.debtDate = Object.entries(errorMessages)
    .filter(([key]) => key.startsWith(DEBT_DISCOVERED_KEY) || key === 'date')
    .map(([, message]) => message)
    .join(' ')

  return errorMessages
}

const toErrorMessage = (errorMessages, key) => {
  return errorMessages[key] ? { text: errorMessages[key] } : ''
}

const dateInputClasses = (errorMessages, key, width) => {
  const classes = `govuk-input--width-${width}`
  return errorMessages[key] ? `${classes} govuk-input--error` : classes
}

const buildScheme = (schemes, payload, errorMessages) => {
  const schemeItems = [{
    value: '',
    text: 'Select a scheme',
    selected: !getObjectKey(payload, 'scheme')
  }].concat(schemes.map(x => ({
    value: x,
    text: x,
    selected: getObjectKeyEquals(payload, 'scheme', x)
  })))

  return {
    classes: STANDARD_WIDTH_CLASS,
    id: 'scheme',
    name: 'scheme',
    label: {
      text: 'Scheme',
      classes: STANDARD_LABEL_CLASS
    },
    items: schemeItems,
    errorMessage: toErrorMessage(errorMessages, 'scheme')
  }
}

const buildFrn = (payload, errorMessages) => ({
  label: {
    text: 'FRN (Firm Reference Number)',
    classes: STANDARD_LABEL_CLASS
  },
  classes: STANDARD_WIDTH_CLASS,
  id: 'frn',
  name: 'frn',
  value: getObjectKey(payload, 'frn'),
  errorMessage: toErrorMessage(errorMessages, 'frn')
})

const buildApplicationIdentifier = (payload, errorMessages) => ({
  label: {
    text: 'Agreement / claim number',
    classes: STANDARD_LABEL_CLASS
  },
  hint: {
    text: 'For example, SIP000000000001 or 12345678'
  },
  classes: STANDARD_WIDTH_CLASS,
  id: 'applicationIdentifier',
  name: 'applicationIdentifier',
  value: getObjectKey(payload, 'applicationIdentifier'),
  errorMessage: toErrorMessage(errorMessages, 'applicationIdentifier')
})

const buildNet = (payload, errorMessages) => ({
  prefix: {
    text: '£'
  },
  label: {
    text: 'Net value',
    classes: STANDARD_LABEL_CLASS
  },
  classes: STANDARD_WIDTH_CLASS,
  id: 'net',
  name: 'net',
  value: getObjectKey(payload, 'net'),
  errorMessage: toErrorMessage(errorMessages, 'net')
})

const buildDebtType = (payload, errorMessages) => ({
  classes: 'govuk-radios--small',
  name: DEBT_TYPE_KEY,
  fieldset: {
    legend: {
      text: 'Debt type',
      classes: 'govuk-fieldset__legend--s'
    }
  },
  items: [
    {
      text: ADMINISTRATIVE_TEXT,
      value: ADMINISTRATIVE,
      checked: getObjectKeyEquals(payload, DEBT_TYPE_KEY, ADMINISTRATIVE)
    },
    {
      text: IRREGULAR_TEXT,
      value: IRREGULAR,
      checked: getObjectKeyEquals(payload, DEBT_TYPE_KEY, IRREGULAR)
    }
  ],
  errorMessage: toErrorMessage(errorMessages, DEBT_TYPE_KEY)
})

const buildDebtDate = (payload, errorMessages) => ({
  id: DEBT_DISCOVERED_KEY,
  namePrefix: DEBT_DISCOVERED_KEY,
  fieldset: {
    legend: {
      text: 'Date debt discovered',
      classes: 'govuk-fieldset__legend--s'
    }
  },
  hint: {
    text: 'For example, 27 11 2023'
  },
  items: [
    {
      classes: dateInputClasses(errorMessages, `${DEBT_DISCOVERED_KEY}-day`, 2),
      name: 'day',
      value: getObjectKey(payload, `${DEBT_DISCOVERED_KEY}-day`)
    },
    {
      classes: dateInputClasses(errorMessages, `${DEBT_DISCOVERED_KEY}-month`, 2),
      name: 'month',
      value: getObjectKey(payload, `${DEBT_DISCOVERED_KEY}-month`)
    },
    {
      classes: dateInputClasses(errorMessages, `${DEBT_DISCOVERED_KEY}-year`, 4),
      name: 'year',
      value: getObjectKey(payload, `${DEBT_DISCOVERED_KEY}-year`)
    }
  ],
  errorMessage: toErrorMessage(errorMessages, 'debtDate')
})

function viewModel (schemes, payload, error) {
  const errorMessages = buildErrorMessages(error)

  this.model = {
    schemes,
    components: {
      scheme: buildScheme(schemes, payload, errorMessages),
      frn: buildFrn(payload, errorMessages),
      applicationIdentifier: buildApplicationIdentifier(payload, errorMessages),
      net: buildNet(payload, errorMessages),
      debtType: buildDebtType(payload, errorMessages),
      debtDate: buildDebtDate(payload, errorMessages)
    },
    errorSummary: errorMessages.summary
  }
}

module.exports = viewModel
