const { getProcessingData } = require('../api')
const { PROCESSING_GET } = require('../constants/api-calls')

const byName = (a, b) => a.name.localeCompare(b.name)

const getHoldCategories = async () => {
  const { payload } = await getProcessingData(PROCESSING_GET.HOLD_CATEGORIES)

  const paymentHoldCategories = [...(payload.paymentHoldCategories ?? [])].sort(byName)

  const schemesById = new Map(
    paymentHoldCategories.map(category => [category.schemeId, { id: category.schemeId, name: category.schemeName }])
  )

  return {
    schemes: [...schemesById.values()].sort(byName),
    paymentHoldCategories
  }
}

const findHoldCategory = (paymentHoldCategories, holdCategoryId) =>
  paymentHoldCategories.find(category => String(category.holdCategoryId) === String(holdCategoryId))

module.exports = {
  findHoldCategory,
  getHoldCategories
}
