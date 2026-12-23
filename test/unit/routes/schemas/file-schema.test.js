const fileSchema = require('../../../../app/routes/schemas/file-schema')
const { INVALID_CSV_ERROR } = require('../../../../app/constants/validation-errors')

describe('File upload schema', () => {
  const validFile = {
    filename: 'closures.csv',
    path: '/tmp/closures.csv',
    headers: {
      'content-disposition': 'form-data; name="file"; filename="closures.csv"',
      'content-type': 'text/csv'
    },
    bytes: 1024
  }

  test('accepts valid CSV file metadata', () => {
    const { error, value } = fileSchema.validate(validFile)

    expect(error).toBeUndefined()
    expect(value).toEqual(validFile)
  })

  test.each([
    ['the filename is missing', { filename: undefined }],
    ['the path is missing', { path: undefined }],
    ['the headers are missing', { headers: undefined }],
    ['the content disposition is missing', { headers: { ...validFile.headers, 'content-disposition': undefined } }],
    ['the content type is missing', { headers: { ...validFile.headers, 'content-type': undefined } }],
    ['the content type is not CSV', { headers: { ...validFile.headers, 'content-type': 'application/pdf' } }],
    ['the byte count is missing', { bytes: undefined }],
    ['the byte count is not numeric', { bytes: 'invalid' }]
  ])('returns the CSV error when %s', (_description, overrides) => {
    const { error } = fileSchema.validate({ ...validFile, ...overrides })

    expect(error).toMatchObject({ details: [{ message: INVALID_CSV_ERROR }] })
  })
})
