const BATCH_PROCESSOR_GET = {
  SEQUENCE: '/sequence'
}

const BATCH_PROCESSOR_POST = {
  UPDATE_SEQUENCE: '/update-sequence'
}

const PROCESSING_GET = {
  HOLDS: '/payment-holds',
  HOLD_CATEGORIES: '/payment-hold-categories',
  METRICS: '/metrics'
}

const PROCESSING_POST = {
  ADD_HOLD: '/add-payment-hold',
  ADD_HOLD_TYPE: '/add-hold-type',
  BULK_ADD_HOLDS: '/payment-holds/bulk/add',
  BULK_REMOVE_HOLDS: '/payment-holds/bulk/remove',
  EDIT_HOLD_TYPE: '/edit-hold-type',
  REMOVE_HOLD: '/remove-payment-hold',
  REMOVE_HOLD_TYPE: '/remove-hold-type'
}

const STATEMENT_PUBLISHER_GET = {
  METRICS: '/metrics'
}

module.exports = {
  BATCH_PROCESSOR_GET,
  BATCH_PROCESSOR_POST,
  PROCESSING_GET,
  PROCESSING_POST,
  STATEMENT_PUBLISHER_GET
}
