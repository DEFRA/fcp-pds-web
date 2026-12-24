const schema = require('../../../../app/routes/schemas/reports/ap-ar-report-schema')

const { AP, AR } = require('../../../../app/constants/report-types')

describe('AP/AR report schema', () => {
  const validRequest = {
    'report-title': 'AP Report',
    'report-url': '/reports/ap',
    'select-type': AP
  }

  const validate = (data) => schema.validate(data, {
    abortEarly: false
  })

  test('should accept a valid request without dates', () => {
    const { error } = validate(validRequest)

    expect(error).toBeUndefined()
  })

  test('should accept a complete start and end date', () => {
    const { error } = validate({
      ...validRequest,
      'start-date-day': 1,
      'start-date-month': 1,
      'start-date-year': 2025,
      'end-date-day': 31,
      'end-date-month': 12,
      'end-date-year': 2025
    })

    expect(error).toBeUndefined()
  })

  test('should reject an incomplete start date', () => {
    const { error } = validate({
      ...validRequest,
      'start-date-day': 1
    })

    expect(error).toBeDefined()
    expect(error.message).toContain(
      'Start date must include day, month, and year'
    )
  })

  test('should reject an incomplete end date', () => {
    const { error } = validate({
      ...validRequest,
      'end-date-day': 31
    })

    expect(error).toBeDefined()
    expect(error.message).toContain(
      'End date must include day, month, and year'
    )
  })

  test('should reject an end date before the start date', () => {
    const { error } = validate({
      ...validRequest,
      'start-date-day': 31,
      'start-date-month': 12,
      'start-date-year': 2025,
      'end-date-day': 1,
      'end-date-month': 1,
      'end-date-year': 2025
    })

    expect(error).toBeDefined()
    expect(error.message).toContain(
      'End date cannot be less than start date'
    )
  })

  test('should accept equal start and end dates', () => {
    const { error } = validate({
      ...validRequest,
      'start-date-day': 1,
      'start-date-month': 6,
      'start-date-year': 2025,
      'end-date-day': 1,
      'end-date-month': 6,
      'end-date-year': 2025
    })

    expect(error).toBeUndefined()
  })

  test('should reject an invalid report type', () => {
    const { error } = validate({
      ...validRequest,
      'select-type': 'INVALID'
    })

    expect(error).toBeDefined()
  })

  test('should accept AR report type', () => {
    const { error } = validate({
      ...validRequest,
      'select-type': AR
    })

    expect(error).toBeUndefined()
  })

  test('should reject a missing report title', () => {
    const { 'report-title': title, ...request } = validRequest

    const { error } = validate(request)

    expect(error).toBeDefined()
  })

  test('should reject a missing report URL', () => {
    const { 'report-url': url, ...request } = validRequest

    const { error } = validate(request)

    expect(error).toBeDefined()
  })

  test('should reject a missing report type', () => {
    const { 'select-type': type, ...request } = validRequest

    const { error } = validate(request)

    expect(error).toBeDefined()
  })

  test('should reject a day greater than 31', () => {
    const { error } = validate({
      ...validRequest,
      'start-date-day': 32
    })

    expect(error).toBeDefined()
  })

  test('should reject a month greater than 12', () => {
    const { error } = validate({
      ...validRequest,
      'start-date-month': 13
    })

    expect(error).toBeDefined()
  })

  test('should reject a year before 2015', () => {
    const { error } = validate({
      ...validRequest,
      'start-date-year': 2014
    })

    expect(error).toBeDefined()
  })

  test('should accept empty date fields', () => {
    const { error } = validate({
      ...validRequest,
      'start-date-day': '',
      'start-date-month': '',
      'start-date-year': '',
      'end-date-day': '',
      'end-date-month': '',
      'end-date-year': ''
    })

    expect(error).toBeUndefined()
  })
})
