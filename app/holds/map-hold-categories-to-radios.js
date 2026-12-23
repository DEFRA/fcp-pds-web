const capitalise = (text) => text.charAt(0).toUpperCase() + text.slice(1).toLowerCase()

const mapCategoryToRadio = (schemeId) => (category) => {
  const text = capitalise(category.name ?? '')
  return {
    id: `${schemeId}_${text}_id`,
    value: category.holdCategoryId ?? '',
    text
  }
}

const mapHoldCategoriesToRadios = (schemes, paymentHoldCategories) => {
  const categoriesBySchemeId = Object.groupBy(paymentHoldCategories, category => category.schemeId)

  return schemes.map(scheme => ({
    scheme,
    radios: (categoriesBySchemeId[scheme.id] ?? []).map(mapCategoryToRadio(scheme.id))
  }))
}

module.exports = {
  mapHoldCategoriesToRadios
}
