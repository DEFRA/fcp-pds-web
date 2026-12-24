const currencyFormatter = new Intl.NumberFormat('en-GB', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2
})

const toCurrencyString = (num) => {
  const formatted = currencyFormatter.format(Math.abs(num))
  return num >= 0 ? '£' + formatted : '-£' + formatted
}

module.exports = {
  toCurrencyString
}
