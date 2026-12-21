const { MIN_FRN, MAX_FRN } = require('../../app/constants/min-max-values')
const { INVALID_FRN_ERROR, FRN_NOT_NUMERIC_ERROR } = require('../../app/constants/validation-errors')

module.exports = [
  { name: 'non-numeric', frn: 'not-a-frn', message: FRN_NOT_NUMERIC_ERROR },
  { name: 'below minimum', frn: MIN_FRN - 1, message: INVALID_FRN_ERROR },
  { name: 'above maximum', frn: MAX_FRN + 1, message: INVALID_FRN_ERROR },
  { name: 'decimal', frn: MIN_FRN + 0.5, message: INVALID_FRN_ERROR },
  { name: 'missing', frn: undefined, message: INVALID_FRN_ERROR }
]
