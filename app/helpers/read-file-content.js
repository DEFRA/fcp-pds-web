const fs = require('node:fs')

const readFileContent = (path) => {
  return fs.readFileSync(path, 'utf8')
}

module.exports = {
  readFileContent
}
