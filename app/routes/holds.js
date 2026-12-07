const { postProcessing } = require('../api')
const {
  buildHoldsViewModel,
  findHoldCategory,
  getHoldCategories,
  getHoldFormViewData,
  getHolds,
  groupHoldCategoriesByScheme,
  handleBulkHold,
  handleBulkHoldError
} = require('../holds')
const { filterAndPaginateHolds, getSchemes, parsePaginationParams, redirectWithFilters } = require('../helpers')

const { applicationAdmin, holdViewer } = require('../auth/permissions')
const { GET, POST } = require('../constants/api-methods')
const { PROCESSING_POST } = require('../constants/api-calls')
const { HOLDS_DEFAULT_PER_PAGE } = require('../constants/holds-per-page-options')
const { BAD_REQUEST } = require('../constants/http-status-codes')
const mandatoryHoldTypes = require('../constants/mandatory-hold-types')
const { HOLDS_PATHS } = require('../constants/paths')
const { HOLD_MAX_BYTES } = require('../constants/payload-sizes')
const { PAYMENT_HOLDS_LINKS } = require('../constants/section-links')
const { HOLDS_VIEWS } = require('../constants/views')
const { addHoldType, bulkHold, editHoldType, hold, holdResultsQuery, holdSearch } = require('./schemas/holds')

const AUTH_SCOPE = { scope: [applicationAdmin, holdViewer] }
const BULK_TYPES = new Set(['add', 'remove'])

const getEditableCategory = async (holdCategoryId) => {
  const { paymentHoldCategories } = await getHoldCategories()
  return findHoldCategory(paymentHoldCategories, holdCategoryId)
}

const renderSearchError = (h, errors, values = {}) =>
  h
    .view(HOLDS_VIEWS.SEARCH, { schemes: getSchemes(), errors, ...values })
    .code(BAD_REQUEST)
    .takeover()

const searchRoutes = [
  {
    method: GET,
    path: HOLDS_PATHS.MANAGE,
    options: {
      auth: AUTH_SCOPE,
      handler: (request, h) => {
        const [, ...cards] = PAYMENT_HOLDS_LINKS
        return h.view(HOLDS_VIEWS.MANAGE, { cards, holdAdded: request.query?.holdAdded })
      }
    }
  },
  {
    method: GET,
    path: HOLDS_PATHS.SEARCH,
    options: {
      auth: AUTH_SCOPE,
      handler: (request, h) => h.view(HOLDS_VIEWS.SEARCH, {
        schemes: getSchemes(),
        frn: request.query?.frn,
        schemeId: request.query?.schemeId
      })
    }
  },
  {
    method: POST,
    path: HOLDS_PATHS.RESULTS,
    options: {
      auth: AUTH_SCOPE,
      validate: {
        payload: holdSearch,
        failAction: (request, h, errors) => renderSearchError(h, errors, {
          frn: request.payload?.frn,
          schemeId: request.payload?.schemeId
        })
      },
      handler: (request, h) => redirectWithFilters(h, HOLDS_PATHS.RESULTS, HOLDS_DEFAULT_PER_PAGE, {
        frn: request.payload?.frn,
        name: request.payload?.name
      })
    }
  },
  {
    method: GET,
    path: HOLDS_PATHS.RESULTS,
    options: {
      auth: AUTH_SCOPE,
      validate: {
        query: holdResultsQuery,
        failAction: (_request, h, errors) => renderSearchError(h, errors)
      },
      handler: async (request, h) => {
        const { frn, name: schemeName } = request.query
        const { page, perPage } = parsePaginationParams(request.query, HOLDS_DEFAULT_PER_PAGE)
        const allHolds = await getHolds()
        const results = filterAndPaginateHolds(allHolds, { frn, schemeName, page, perPage })
        return h.view(HOLDS_VIEWS.RESULTS, buildHoldsViewModel({ results, page, perPage, frn, schemeName }))
      }
    }
  }
]

const addRemoveRoutes = [
  {
    method: GET,
    path: HOLDS_PATHS.ADD,
    options: {
      auth: AUTH_SCOPE,
      handler: async (request, h) => {
        const { schemes, holdCategoryRadios, selectScheme, selectHoldCategoryId } = await getHoldFormViewData(request.query?.holdCategoryId)
        return h.view(HOLDS_VIEWS.ADD, {
          schemes,
          holdCategoryRadios,
          frn: request.query?.frn,
          selectScheme,
          selectHoldCategoryId
        })
      }
    }
  },
  {
    method: POST,
    path: HOLDS_PATHS.ADD_CONFIRM,
    options: {
      auth: AUTH_SCOPE,
      validate: {
        payload: hold,
        failAction: async (request, h, errors) => {
          const { schemes, holdCategoryRadios } = await getHoldFormViewData()
          return h
            .view(HOLDS_VIEWS.ADD, {
              schemes,
              holdCategoryRadios,
              errors,
              frn: request.payload?.frn,
              selectHoldCategoryId: request.payload?.holdCategoryId,
              selectScheme: request.payload?.selectScheme
            })
            .code(BAD_REQUEST)
            .takeover()
        }
      },
      handler: async (request, h) => {
        const { frn, holdCategoryId } = request.payload
        const { paymentHoldCategories } = await getHoldCategories()
        const selectedCategory = findHoldCategory(paymentHoldCategories, holdCategoryId)
        return h.view(HOLDS_VIEWS.ADD_CONFIRM, {
          frn,
          holdCategoryId,
          selectedScheme: selectedCategory?.schemeName,
          holdCategoryName: selectedCategory?.name
        })
      }
    }
  },
  {
    method: POST,
    path: HOLDS_PATHS.ADD,
    options: {
      auth: AUTH_SCOPE,
      validate: {
        payload: hold,
        failAction: async (request, h, errors) => {
          const { holdCategoryRadios, selectScheme, selectHoldCategoryId } = await getHoldFormViewData(request.payload?.holdCategoryId)
          return h
            .view(HOLDS_VIEWS.ADD, {
              holdCategoryRadios,
              errors,
              frn: request.payload?.frn,
              selectHoldCategoryId,
              selectScheme
            })
            .code(BAD_REQUEST)
            .takeover()
        }
      },
      handler: async (request, h) => {
        const { frn, holdCategoryId } = request.payload
        await postProcessing(PROCESSING_POST.ADD_HOLD, { holdCategoryId, frn }, null)
        return h.redirect(`${HOLDS_PATHS.MANAGE}?holdAdded=true`)
      }
    }
  },
  {
    method: POST,
    path: HOLDS_PATHS.REMOVE_CONFIRM,
    options: {
      auth: AUTH_SCOPE,
      handler: (request, h) => {
        const { holdId, frn, holdCategoryName, schemeName, page, perPage } = request.payload
        return h.view(HOLDS_VIEWS.REMOVE_CONFIRM, {
          holdId,
          frn,
          schemeName,
          holdCategoryName,
          page,
          perPage
        })
      }
    }
  },
  {
    method: POST,
    path: HOLDS_PATHS.REMOVE,
    options: {
      auth: AUTH_SCOPE,
      handler: async (request, h) => {
        await postProcessing(PROCESSING_POST.REMOVE_HOLD, { holdId: request.payload.holdId })

        const { frn, schemeName, holdCategoryName } = request.payload
        const { page, perPage } = parsePaginationParams(request.payload, HOLDS_DEFAULT_PER_PAGE)
        const allHolds = await getHolds()
        let results = filterAndPaginateHolds(allHolds, { frn, schemeName, page, perPage })

        // after a removal the current page may no longer exist, so fall back to the last page
        const totalPages = Math.ceil(results.numberOfHolds / perPage)
        const selectedPage = totalPages > 0 && page > totalPages ? totalPages : page
        if (selectedPage !== page) {
          results = filterAndPaginateHolds(allHolds, { frn, schemeName, page: selectedPage, perPage })
        }

        return h.view(HOLDS_VIEWS.RESULTS, {
          ...buildHoldsViewModel({ results, page: selectedPage, perPage, frn, schemeName }),
          holdRemoved: true,
          holdCategoryName
        })
      }
    }
  }
]

const bulkRoutes = [
  {
    method: GET,
    path: HOLDS_PATHS.BULK_LANDING,
    options: {
      auth: AUTH_SCOPE,
      handler: (request, h) => h.view(HOLDS_VIEWS.BULK_LANDING, { bulkStatus: request.query?.bulk })
    }
  },
  {
    method: GET,
    path: HOLDS_PATHS.BULK,
    options: {
      auth: AUTH_SCOPE,
      handler: async (request, h) => {
        const type = request.query?.type
        if (!BULK_TYPES.has(type)) {
          return h.redirect(HOLDS_PATHS.BULK_LANDING)
        }
        const { holdCategoryRadios, selectScheme, selectHoldCategoryId } = await getHoldFormViewData(request.query?.holdCategoryId)
        return h.view(HOLDS_VIEWS.BULK, {
          holdCategoryRadios,
          type,
          selectScheme,
          selectHoldCategoryId
        })
      }
    }
  },
  {
    method: POST,
    path: HOLDS_PATHS.BULK,
    options: {
      auth: AUTH_SCOPE,
      payload: {
        output: 'file',
        parse: true,
        allow: 'multipart/form-data',
        maxBytes: HOLD_MAX_BYTES,
        multipart: true,
        failAction: handleBulkHoldError
      },
      validate: {
        payload: bulkHold,
        failAction: handleBulkHoldError
      },
      handler: handleBulkHold
    }
  }
]

const typeRoutes = [
  {
    method: GET,
    path: HOLDS_PATHS.TYPES,
    options: {
      auth: AUTH_SCOPE,
      handler: async (request, h) => {
        const { paymentHoldCategories } = await getHoldCategories()
        return h.view(HOLDS_VIEWS.TYPES, {
          paymentHoldCategories: groupHoldCategoriesByScheme(paymentHoldCategories),
          createdCategory: request.query?.createdCategory,
          editedCategory: request.query?.editedCategory,
          removedCategory: request.query?.removedCategory,
          error: request.query?.error
        })
      }
    }
  },
  {
    method: GET,
    path: HOLDS_PATHS.ADD_TYPE,
    options: {
      auth: AUTH_SCOPE,
      handler: (_request, h) => h.view(HOLDS_VIEWS.ADD_TYPE, { schemes: getSchemes() })
    }
  },
  {
    method: POST,
    path: HOLDS_PATHS.ADD_TYPE,
    options: {
      auth: AUTH_SCOPE,
      validate: {
        payload: addHoldType,
        failAction: (request, h, errors) => h
          .view(HOLDS_VIEWS.ADD_TYPE, {
            schemes: getSchemes(),
            errors,
            schemeId: request.payload?.schemeId,
            categoryName: request.payload?.categoryName
          })
          .code(BAD_REQUEST)
          .takeover()
      },
      handler: async (request, h) => {
        const { schemeId, categoryName } = request.payload
        await postProcessing(PROCESSING_POST.ADD_HOLD_TYPE, { categoryName, schemeId }, null)
        return h.redirect(`${HOLDS_PATHS.TYPES}?createdCategory=${encodeURIComponent(categoryName)}`)
      }
    }
  },
  {
    method: GET,
    path: HOLDS_PATHS.EDIT_TYPE,
    options: {
      auth: AUTH_SCOPE,
      handler: async (request, h) => {
        const holdCategoryId = request.query?.holdCategoryId
        if (!holdCategoryId) {
          return h.redirect(HOLDS_PATHS.TYPES)
        }
        const category = await getEditableCategory(holdCategoryId)
        if (mandatoryHoldTypes.includes(category.name)) {
          return h.redirect(HOLDS_PATHS.TYPES)
        }
        return h.view(HOLDS_VIEWS.EDIT_TYPE, {
          schemeName: category.schemeName,
          categoryName: category.name,
          holdCategoryId
        })
      }
    }
  },
  {
    method: POST,
    path: HOLDS_PATHS.EDIT_TYPE,
    options: {
      auth: AUTH_SCOPE,
      validate: {
        payload: editHoldType,
        failAction: async (request, h, errors) => {
          const category = await getEditableCategory(request.payload?.holdCategoryId)
          return h
            .view(HOLDS_VIEWS.EDIT_TYPE, {
              errors,
              schemeName: category.schemeName,
              categoryName: request.payload.categoryName
            })
            .code(BAD_REQUEST)
            .takeover()
        }
      },
      handler: async (request, h) => {
        const { holdCategoryId, categoryName } = request.payload
        await postProcessing(PROCESSING_POST.EDIT_HOLD_TYPE, { categoryName, holdCategoryId }, null)
        return h.redirect(`${HOLDS_PATHS.TYPES}?editedCategory=${encodeURIComponent(categoryName)}`)
      }
    }
  },
  {
    method: GET,
    path: HOLDS_PATHS.REMOVE_TYPE,
    options: {
      auth: AUTH_SCOPE,
      handler: async (request, h) => {
        const holdCategoryId = request.query?.holdCategoryId
        if (!holdCategoryId) {
          return h.redirect(HOLDS_PATHS.TYPES)
        }
        const category = await getEditableCategory(holdCategoryId)
        if (mandatoryHoldTypes.includes(category.name)) {
          return h.redirect(HOLDS_PATHS.TYPES)
        }
        return h.view(HOLDS_VIEWS.REMOVE_TYPE, {
          schemeName: category.schemeName,
          categoryName: category.name,
          holdCategoryId
        })
      }
    }
  },
  {
    method: POST,
    path: HOLDS_PATHS.REMOVE_TYPE,
    options: {
      auth: AUTH_SCOPE,
      handler: async (request, h) => {
        const holdCategoryId = request.payload?.holdCategoryId
        if (!holdCategoryId) {
          return h.redirect(HOLDS_PATHS.TYPES)
        }
        const category = await getEditableCategory(holdCategoryId)
        if (mandatoryHoldTypes.includes(category.name)) {
          return h.redirect(HOLDS_PATHS.TYPES)
        }
        try {
          await postProcessing(PROCESSING_POST.REMOVE_HOLD_TYPE, { holdCategoryId })
          return h.redirect(`${HOLDS_PATHS.TYPES}?removedCategory=${encodeURIComponent(category.name)}`)
        } catch (error) {
          console.error(`A hold category could not be removed: ${error.message}`)
          return h.redirect(`${HOLDS_VIEWS.TYPES}?error=true`)
        }
      }
    }
  }
]

module.exports = [
  ...searchRoutes,
  ...addRemoveRoutes,
  ...bulkRoutes,
  ...typeRoutes
]
