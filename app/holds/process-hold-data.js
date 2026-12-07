const { parsedHold } = require('../routes/schemas/holds')

const processHoldData = async (data) => {
  const uploadData = []
  const splitData = data.split(',')
  for (const frn of splitData) {
    const result = parsedHold.validate({ frn }, {
      abortEarly: false
    })
    if (result.error) {
      return {
        errors: result.error
      }
    } else {
      uploadData.push(frn)
    }
  }
  return {
    uploadData
  }
}

module.exports = {
  processHoldData
}
