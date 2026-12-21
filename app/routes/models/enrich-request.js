const { getObjectKeyEquals, isLeapYear } = require('../../helpers')
const { INVALID_DATE_ERROR, NOT_A_LEAP_YEAR_ERROR, INVALID_DEBT_TYPE_ERROR, DATE_IN_FUTURE_ERROR } = require('../../constants/validation-errors')

const {
  ADMINISTRATIVE,
  ADMINISTRATIVE_TEXT,
  IRREGULAR,
  IRREGULAR_TEXT
} = require('../../constants/request-editor/debt-types')

const DATE_PART_LABELS = new Set(['day', 'month', 'year'])
const DATE_HREF = '#debt-discovered-date-day'

const getDateText = (msg) => {
  if (msg.includes('cannot be after')) {
    return msg
  }
  return DATE_IN_FUTURE_ERROR
}

const setDateError = (detail, errorMessage, text, href) => {
  detail.href = href
  detail.text = text
  errorMessage['date-error'] = { text }
}

const handleDetail = (detail, errorMessage) => {
  const label = detail.context.label
  detail.text = detail.message
  errorMessage[label] = 'govuk-input--error'

  if (DATE_PART_LABELS.has(label)) {
    setDateError(detail, errorMessage, INVALID_DATE_ERROR, `#debt-discovered-date-${label}`)
  } else if (label === 'date') {
    setDateError(detail, errorMessage, getDateText(detail.message), DATE_HREF)
  } else if (label === 'date-not-leap-year') {
    setDateError(detail, errorMessage, NOT_A_LEAP_YEAR_ERROR, DATE_HREF)
  } else {
    detail.href = `#${label}`
    detail.text = INVALID_DEBT_TYPE_ERROR
    errorMessage['radio-error'] = { text: INVALID_DEBT_TYPE_ERROR }
  }
}

const buildErrorMessage = (payload, error) => {
  const errorMessage = {}

  if (error) {
    for (const detail of error.details) {
      handleDetail(detail, errorMessage)
    }
  }

  isLeapYear(payload, errorMessage)

  if (Object.keys(errorMessage).length > 0) {
    errorMessage.summary = {
      titleText: 'There is a problem',
      errorList: error.details
    }
  }

  return errorMessage
}

const getPayloadValue = (payload, key) => payload ? payload[key] : ''

const buildRadio = (payload, errorMessage) => ({
  id: 'debt-type',
  name: 'debt-type',
  classes: 'govuk-radios--small',
  fieldset: {
    legend: {
      text: 'Debt type',
      classes: 'govuk-label'
    }
  },
  items: [
    {
      text: ADMINISTRATIVE_TEXT,
      value: ADMINISTRATIVE,
      checked: getObjectKeyEquals(payload, 'debt-type', ADMINISTRATIVE)
    },
    {
      text: IRREGULAR_TEXT,
      value: IRREGULAR,
      checked: getObjectKeyEquals(payload, 'debt-type', IRREGULAR)
    }
  ],
  errorMessage: errorMessage['radio-error']
})

const buildDateItem = (payload, errorMessage, name, width) => ({
  classes: `govuk-input--width-${width} ${errorMessage[name]}`,
  name,
  value: getPayloadValue(payload, name)
})

const buildDate = (payload, errorMessage) => ({
  id: 'debt-discovered-date',
  fieldset: {
    legend: {
      text: 'Debt date discovered',
      classes: 'govuk-fieldset__legend'
    }
  },
  hint: {
    text: 'For example, 27 11 2023'
  },
  errorMessage: errorMessage['date-error'],
  items: [
    buildDateItem(payload, errorMessage, 'day', 2),
    buildDateItem(payload, errorMessage, 'month', 2),
    buildDateItem(payload, errorMessage, 'year', 4)
  ]
})

function viewModel (payload, error) {
  const errorMessage = buildErrorMessage(payload, error)

  this.model = {
    errorMessage: errorMessage.summary,
    radio: buildRadio(payload, errorMessage),
    date: buildDate(payload, errorMessage)
  }
}

module.exports = viewModel
