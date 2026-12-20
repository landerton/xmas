'use strict'

const { test } = require('node:test')
const assert = require('node:assert/strict')
const { isMilitary, validate, review } = require('../src/validateAddress')

const component = (componentType, text, extra = {}) => ({
  componentType,
  componentName: { text },
  confirmationLevel: 'CONFIRMED',
  ...extra
})

const result = ({ dpv = 'Y', components = [], missing, postal = {} } = {}) => ({
  uspsData: dpv ? { dpvConfirmation: dpv } : {},
  address: {
    postalAddress: {
      addressLines: ['1 Main St'],
      locality: 'Town',
      administrativeArea: 'ST',
      postalCode: '12345-6789',
      ...postal
    },
    addressComponents: [
      component('street_number', '1'),
      component('country', 'USA'),
      component('postal_code_suffix', '6789', { inferred: true }),
      ...components
    ],
    missingComponentTypes: missing
  }
})

test('a deliverable, fully confirmed address is ok', () => {
  assert.deepEqual(review(result()), {
    ok: true,
    problems: [],
    suggestion: ['1 Main St', 'Town, ST 12345']
  })
})

test('flags addresses USPS cannot match', () => {
  const { ok, problems } = review(result({ dpv: null }))
  assert.equal(ok, false)
  assert.deepEqual(problems, ['USPS could not match this address'])
})

test('flags a building that needs a unit number only once', () => {
  const { problems } = review(result({ dpv: 'D', missing: ['subpremise'] }))
  assert.deepEqual(problems, ['USPS confirmed the building, but it needs an apartment or unit number'])
})

test('explains spelling fixes and replaced cities', () => {
  const { problems } = review(result({
    components: [
      component('route', 'Main Street', { spellCorrected: true }),
      component('locality', 'Millcreek', { replaced: true })
    ]
  }))
  assert.deepEqual(problems, [
    'route spelling corrected to "Main Street"',
    'locality replaced with "Millcreek"'
  ])
})

test('ignores changes Google makes to the country and ZIP+4', () => {
  const { ok } = review(result({
    components: [component('country', 'USA', { replaced: true })]
  }))
  assert.equal(ok, true)
})

test('gives no suggestion when Google could not find a city', () => {
  assert.equal(review(result({ postal: { locality: undefined } })).suggestion, null)
})

test('recognizes military addresses', () => {
  assert.ok(isMilitary(['PSC 80 Box 16805', 'APO AP 96367']))
  assert.ok(isMilitary(['Unit 2050 Box 4190', 'FPO AE 09509']))
  assert.ok(!isMilitary(['1 Apollo Way', 'Town, ST 12345']))
})

test('sends address lines with USPS checking turned on', async () => {
  let sent
  const client = { request: async (req) => { sent = req; return { data: { result: 'r' } } } }

  assert.equal(await validate(client, ['1 Main St', 'Town, ST 12345']), 'r')
  assert.equal(sent.method, 'POST')
  assert.deepEqual(sent.data, {
    address: { regionCode: 'US', addressLines: ['1 Main St', 'Town, ST 12345'] },
    enableUspsCass: true
  })
})
