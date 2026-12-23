const { getHoldCategories, findHoldCategory } = require('./get-hold-categories')
const { mapHoldCategoriesToRadios } = require('./map-hold-categories-to-radios')

const getHoldFormViewData = async (selectHoldCategoryId) => {
  const { schemes, paymentHoldCategories } = await getHoldCategories()
  const selectedCategory = selectHoldCategoryId
    ? findHoldCategory(paymentHoldCategories, selectHoldCategoryId)
    : undefined

  return {
    schemes,
    paymentHoldCategories,
    holdCategoryRadios: mapHoldCategoriesToRadios(schemes, paymentHoldCategories),
    selectScheme: selectedCategory?.schemeName,
    selectHoldCategoryId
  }
}

module.exports = {
  getHoldFormViewData
}
