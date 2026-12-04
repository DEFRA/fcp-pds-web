const Boom = require('@hapi/boom')
const { handleManualPaymentUploadPost, manualPaymentUploadFailAction, getManualPaymentUploadHistory } = require('../manual-payments')
const { getDocumentationDownload } = require('../storage/documentation')

const { MAX_BYTES } = require('../constants/payload-sizes')
const { applicationAdmin, manualPaymentsAdmin } = require('../auth/permissions')

const fileSchema = require('./schemas/manual-payment-file-schema')
const MANUAL_PAYMENT_VIEWS = require('../constants/manual-payment-views')
const { MANUAL_PAYMENT_PATHS } = require('../constants/paths')
const AUTH_SCOPE = { scope: [applicationAdmin, manualPaymentsAdmin] }
const GUIDE_FILENAME = 'DS1-Manual payment upload - service design.pdf'

module.exports = [
  {
    method: 'GET',
    path: MANUAL_PAYMENT_PATHS.MANUAL_PAYMENTS,
    options: {
      auth: AUTH_SCOPE,
      handler: async (request, h) => {
        const user = request.auth?.credentials.account
        const uploaderNameOrEmail = user?.name || user?.username || user?.email

        console.log(`User ${uploaderNameOrEmail} accessed the upload page.`)

        const uploadHistory = await getManualPaymentUploadHistory()
        const flash = request.state.manualPaymentUpload

        const response = h.view(MANUAL_PAYMENT_VIEWS.MANUAL_PAYMENTS, {
          uploadHistory,
          success: flash?.success,
          errors: flash?.errors,
          crumb: request.plugins?.crumb
        })

        if (flash) {
          response.unstate('manualPaymentUpload')
        }

        return response
      }
    }
  },
  {
    method: 'GET',
    path: MANUAL_PAYMENT_PATHS.GUIDE,
    options: {
      auth: AUTH_SCOPE,
      handler: async (_request, h) => {
        try {
          const { readableStreamBody } = await getDocumentationDownload(GUIDE_FILENAME)

          return h.response(readableStreamBody)
            .type('application/pdf')
            .header('Content-Disposition', `attachment; filename="${GUIDE_FILENAME}"`)
        } catch (error) {
          if (error.code === 'BlobNotFound') {
            throw Boom.notFound()
          }
          throw error
        }
      }
    }
  },
  {
    method: 'POST',
    path: MANUAL_PAYMENT_PATHS.UPLOAD,
    handler: handleManualPaymentUploadPost,
    options: {
      auth: AUTH_SCOPE,
      payload: {
        output: 'file',
        parse: true,
        allow: 'multipart/form-data',
        maxBytes: MAX_BYTES,
        multipart: true,
        failAction: async (request, h, error) => {
          console.error('Manual payment upload payload validation failed:', error?.message)
          return manualPaymentUploadFailAction(request, h, error)
        }
      },
      validate: {
        payload: fileSchema,
        failAction: async (request, h, error) => {
          console.error('Manual payment upload Joi validation failed:', error?.details || error)
          return manualPaymentUploadFailAction(request, h, error)
        }
      }
    }
  }
]
