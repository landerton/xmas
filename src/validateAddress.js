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

// Google only confirms foreign addresses this precisely or better; anything coarser means it couldn't find the building
const PRECISE_GRANULARITY = ['PREMISE', 'SUB_PREMISE']

// Retired codes that Intl still names after current countries, like DD ("Germany") and FX ("France")
const RETIRED_CODES = ['AN', 'BU', 'CS', 'DD', 'DY', 'FX', 'HV', 'NH', 'RH', 'SU', 'TP', 'UK', 'VD', 'YD', 'YU', 'ZR']

// Lowercase English country names to region codes, e.g. "france" -> "FR"
const COUNTRY_CODES = (() => {
  const names = new Intl.DisplayNames(['en'], { type: 'region' })
  const codes = { usa: 'US', 'united states of america': 'US', uk: 'GB', england: 'GB', scotland: 'GB', wales: 'GB' }
  for (let a = 65; a <= 90; a++) {
    for (let b = 65; b <= 90; b++) {
      const code = String.fromCharCode(a, b)
      const name = names.of(code)
      if (name && name !== code && !RETIRED_CODES.includes(code)) {
        codes[name.toLowerCase()] = code
        codes[name.replace(/\s*\(.*\)$/, '').toLowerCase()] = code
      }
    }
  }
  return codes
})()

// Addresses are US unless the last line ends in a country name, like "75001 Paris, France" or "FRANCE"
const regionFor = (addressLines) => {
  const last = (addressLines[addressLines.length - 1] || '').trim().toLowerCase()
  const tail = last.split(',').pop().trim()
  return COUNTRY_CODES[tail] || COUNTRY_CODES[last] || 'US'
}

// Google can't validate APO/FPO/DPO military mail, so don't send those
const isMilitary = (addressLines) => /\b[AFD]PO\s+A[AEP]\b/i.test(addressLines.join(' '))

const validate = async (client, addressLines, region = regionFor(addressLines)) => {
  const { data } = await client.request({
    method: 'POST',
    url: API,
    data: {
      address: { regionCode: region, addressLines },
      ...(region === 'US' && { enableUspsCass: true })
    }
  })
  return data.result
}

// Formats Google's corrected US address the same way the spreadsheet does: street line, then "City, ST 12345".
// Other countries order their lines differently, so use Google's own formatting for those.
const suggestedLines = (result, region = 'US') => {
  if (region !== 'US') {
    return result.address && result.address.formattedAddress ? [result.address.formattedAddress] : null
  }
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
const review = (result, region = 'US') => {
  const problems = []
  const usps = result.uspsData || {}

  if (region !== 'US') {
    const granularity = (result.verdict && result.verdict.validationGranularity) || 'OTHER'
    if (!PRECISE_GRANULARITY.includes(granularity)) {
      problems.push(`Google could only confirm this address down to the ${granularity.toLowerCase().replace(/_/g, ' ')} level, not the building`)
    }
  }
  else if (!usps.dpvConfirmation) {
    problems.push('USPS could not match this address')
  }
  else if (DPV[usps.dpvConfirmation]) {
    problems.push(DPV[usps.dpvConfirmation])
  }

  const components = (result.address && result.address.addressComponents) || []
  for (const c of components) {
    // Google rarely has apartment numbers outside the US, so it can't confirm them there
    const unknowable = region !== 'US' && c.componentType === 'subpremise' && !c.spellCorrected && !c.replaced
    if (!IGNORED_COMPONENTS.includes(c.componentType) && !unknowable) {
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

  return { ok: problems.length === 0, problems, suggestion: suggestedLines(result, region) }
}

module.exports = { SCOPE, regionFor, isMilitary, validate, review, suggestedLines }
