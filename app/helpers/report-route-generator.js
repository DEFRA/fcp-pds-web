const {
  applicationAdmin,
  reportViewer
} = require('../auth/permissions')

const { getView } = require('./get-view')
const { renderErrorPage } = require('./render-error-page')

const AUTH_SCOPE = {
  scope: [applicationAdmin, reportViewer]
}

const createFormRoute = (path, returnViewRoute) => ({
  method: 'GET',
  path,
  options: {
    auth: AUTH_SCOPE,
    handler: async (request, h) => {
      const noResults = request.query.noResults === 'true'

      return getView(returnViewRoute, h, { noResults })
    }
  }
})

const createDownloadRoute = (
  path,
  viewOnFail,
  validationSchema,
  requestHandler
) => {
  const options = {
    auth: AUTH_SCOPE,
    handler: requestHandler
  }

  if (validationSchema) {
    options.validate = {
      query: validationSchema,
      failAction: async (request, h, err) =>
        renderErrorPage(viewOnFail, request, h, err)
    }
  }

  return {
    method: 'GET',
    path,
    options
  }
}

module.exports = {
  createFormRoute,
  createDownloadRoute
}
