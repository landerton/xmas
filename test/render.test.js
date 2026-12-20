'use strict'

const { test } = require('node:test')
const assert = require('node:assert/strict')
const { once } = require('events')
const path = require('path')
const render = require('../src/render')
const template = require('../config/avery-5260')
const { makeTempDir, countPages, isPdf } = require('./helpers')

const fontTitle = 'fonts/PTSerif-Bold.ttf'
const fontAddress = 'fonts/PTMono-Regular.ttf'
const perPage = template.cols * template.rows
const address = ['The Smiths', '1 Main St', 'Town, ST 12345']

const renderPdf = async (addresses, offsetCol = 1, offsetRow = 1) => {
  const file = path.join(makeTempDir(), 'labels.pdf')
  const stream = render(file, template, addresses, fontTitle, fontAddress, 15, 'left', false, offsetCol, offsetRow)
  await once(stream, 'finish')
  return file
}

test('writes a one-page PDF for a single sheet of labels', async () => {
  const file = await renderPdf(Array(perPage).fill(address))

  assert.ok(isPdf(file))
  assert.equal(countPages(file), 1)
})

test('starts a new page once a sheet is full', async () => {
  const file = await renderPdf(Array(perPage + 1).fill(address))

  assert.equal(countPages(file), 2)
})

test('offsets push labels onto the next page', async () => {
  const file = await renderPdf(Array(perPage - 1).fill(address), 1, 2)

  assert.equal(countPages(file), 2)
})

test('skips labels with fewer than two lines', async () => {
  const file = await renderPdf([['Only a name'], undefined, address])

  assert.ok(isPdf(file))
  assert.equal(countPages(file), 1)
})
