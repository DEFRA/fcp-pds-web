const { enrichMessage } = require('../../../../../app/request-editor/messaging/service-bus/enrich-message')

describe('enrichMessage', () => {
  test('maps type and source into applicationProperties', () => {
    const message = {
      body: { claimId: 1 },
      type: 'uk.gov.demo.claim.validated',
      source: 'fcp-pds-web'
    }

    const enriched = enrichMessage(message)

    expect(enriched.applicationProperties).toEqual({
      type: 'uk.gov.demo.claim.validated',
      source: 'fcp-pds-web'
    })
  })

  test('spreads metadata into applicationProperties', () => {
    const message = {
      body: { claimId: 1 },
      type: 'uk.gov.demo.claim.validated',
      source: 'fcp-pds-web',
      metadata: {
        customField: 'custom-value'
      }
    }

    const enriched = enrichMessage(message)

    expect(enriched.applicationProperties).toEqual({
      type: 'uk.gov.demo.claim.validated',
      source: 'fcp-pds-web',
      customField: 'custom-value'
    })
  })

  test('preserves existing message properties', () => {
    const message = {
      body: { claimId: 1 },
      type: 'uk.gov.demo.claim.validated',
      source: 'fcp-pds-web',
      subject: 'New Claim'
    }

    const enriched = enrichMessage(message)

    expect(enriched.body).toEqual({ claimId: 1 })
    expect(enriched.type).toBe('uk.gov.demo.claim.validated')
    expect(enriched.source).toBe('fcp-pds-web')
    expect(enriched.subject).toBe('New Claim')
  })
})
