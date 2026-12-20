'use strict'

const API = 'https://addressvalidation.googleapis.com/v1:validateAddress'
const SCOPE = 'https://www.googleapis.com/auth/cloud-platform'

// Components Google fills in on nearly every address; changes to them aren't worth flagging
const IGNORED_COMPONENTS = ['country', 'postal_code_suffix']

// https://developers.google.com/maps/documentation/address-validation/reference/rest/v1/TopLevel/validateAddress#uspsdata
const DPV = {
  Y: null,
  N: 'USPS says this address is not deliverable',
  S: 'USPS confirmed the building, but the apartment or unit number is not valid',
  D: 'USPS confirmed the building, but it needs an apartment or unit number'
}

// Google can't validate APO/FPO/DPO military mail, so don't send those
const isMilitary = (addressLines) => /\b[AFD]PO\s+A[AEP]\b/i.test(addressLines.join(' '))

const validate = async (client, addressLines) => {
  const { data } = await client.request({
    method: 'POST',
    url: API,
    data: { address: { regionCode: 'US', addressLines }, enableUspsCass: true }
  })
  return data.result
}

// Formats Google's corrected address the same way the spreadsheet does: street line, then "City, ST 12345"
const suggestedLines = (result) => {
  const postal = result.address && result.address.postalAddress
  if (!postal || !postal.locality || !postal.administrativeArea) {
    return null
  }
  const zip = (postal.postalCode || '').slice(0, 5)
  return [...(postal.addressLines || []), `${postal.locality}, ${postal.administrativeArea} ${zip}`]
}

const describeComponent = (c) => {
  const what = c.componentType.replace(/_/g, ' ')
  const text = c.componentName && c.componentName.text
  if (c.spellCorrected) return `${what} spelling corrected to "${text}"`
  if (c.replaced) return `${what} replaced with "${text}"`
  if (c.unexpected) return `${what} "${text}" doesn't belong in this address`
  if (c.confirmationLevel === 'UNCONFIRMED_AND_SUSPICIOUS') return `${what} "${text}" looks wrong`
  if (c.confirmationLevel === 'UNCONFIRMED_BUT_PLAUSIBLE') return `${what} "${text}" couldn't be confirmed`
  return null
}

// Returns { ok, problems, suggestion } for one Address Validation API result
const review = (result) => {
  const problems = []
  const usps = result.uspsData || {}

  if (!usps.dpvConfirmation) {
    problems.push('USPS could not match this address')
  }
  else if (DPV[usps.dpvConfirmation]) {
    problems.push(DPV[usps.dpvConfirmation])
  }

  const components = (result.address && result.address.addressComponents) || []
  for (const c of components) {
    if (!IGNORED_COMPONENTS.includes(c.componentType)) {
      const problem = describeComponent(c)
      if (problem) problems.push(problem)
    }
  }

  const missing = ((result.address && result.address.missingComponentTypes) || [])
    .filter((type) => !IGNORED_COMPONENTS.includes(type))
    .filter((type) => !(type === 'subpremise' && usps.dpvConfirmation === 'D'))
    .map((type) => type === 'subpremise' ? 'apartment or unit number' : type.replace(/_/g, ' '))
  if (missing.length) {
    problems.push(`missing ${missing.join(', ')}`)
  }

  return { ok: problems.length === 0, problems, suggestion: suggestedLines(result) }
}

module.exports = { SCOPE, isMilitary, validate, review, suggestedLines }
