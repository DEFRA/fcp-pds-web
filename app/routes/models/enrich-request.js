const { getObjectKeyEquals, isLeapYear } = require('../../helpers')
const { INVALID_DATE_ERROR, NOT_A_LEAP_YEAR_ERROR, INVALID_DEBT_TYPE_ERROR, DATE_IN_FUTURE_ERROR } = require('../../constants/validation-errors')

const {
  ADMINISTRATIVE,
  ADMINISTRATIVE_TEXT,
  IRREGULAR,
  IRREGULAR_TEXT
} = require('../../constants/request-editor/debt-types')

function viewModel (payload, error) {
  const errorMessage = { }

  if (error) {
    for (const detail of error.details) {
      detail.text = detail.message
      errorMessage[detail.context.label] = 'govuk-input--error'
      if (detail.context.label === 'day' ||
        detail.context.label === 'month' ||
        detail.context.label === 'year') {
        detail.href = `#debt-discovered-date-${detail.context.label}`
        errorMessage['date-error'] = {
          text: INVALID_DATE_ERROR
        }
      } else if (detail.context.label === 'date') {
        const text = getDateText(detail.message)
        detail.href = '#debt-discovered-date-day'
        detail.text = text
        errorMessage['date-error'] = {
          text
        }
      } else if (detail.context.label === 'date-not-leap-year') {
        const text = NOT_A_LEAP_YEAR_ERROR
        detail.href = '#debt-discovered-date-day'
        detail.text = text
        errorMessage['date-error'] = {
          text
        }
      } else {
        const text = INVALID_DEBT_TYPE_ERROR
        detail.href = `#${detail.context.label}`
        detail.text = text
        errorMessage['radio-error'] = {
          text
        }
      }
    }
  }

  isLeapYear(payload, errorMessage)

  if (Object.keys(errorMessage).length > 0) {
    errorMessage.summary = {
      titleText: 'There is a problem',
      errorList: error.details
    }
  }

  this.model = {
    errorMessage: errorMessage.summary,
    radio: {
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
    },
    date: {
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
        {
          classes: `govuk-input--width-2 ${errorMessage.day}`,
          name: 'day',
          value: payload ? payload.day : ''
        },
        {
          classes: `govuk-input--width-2 ${errorMessage.month}`,
          name: 'month',
          value: payload ? payload.month : ''
        },
        {
          classes: `govuk-input--width-4 ${errorMessage.year}`,
          name: 'year',
          value: payload ? payload.year : ''
        }
      ]
    }
  }
}

const getDateText = (msg) => {
  if (msg.includes('cannot be after')) {
    return msg
  }
  return DATE_IN_FUTURE_ERROR
}

module.exports = viewModel
