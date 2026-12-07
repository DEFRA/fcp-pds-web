const groupHoldCategoriesByScheme = (paymentHoldCategories) => {
  const groups = paymentHoldCategories.reduce((acc, category) => {
    if (!acc.has(category.schemeId)) {
      acc.set(category.schemeId, {
        schemeId: category.schemeId,
        schemeName: category.schemeName,
        holdCategories: []
      })
    }
    acc.get(category.schemeId).holdCategories.push({
      holdCategoryId: category.holdCategoryId,
      holdCategoryName: category.name
    })
    return acc
  }, new Map())

  return [...groups.values()]
    .map(group => ({
      ...group,
      holdCategories: group.holdCategories.sort((a, b) => a.holdCategoryName.localeCompare(b.holdCategoryName))
    }))
    .sort((a, b) => a.schemeName.localeCompare(b.schemeName))
}

module.exports = {
  groupHoldCategoriesByScheme
}
