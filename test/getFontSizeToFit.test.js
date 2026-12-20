'use strict'

const { test } = require('node:test')
const assert = require('node:assert/strict')
const Pdfkit = require('pdfkit')
const getFontSizeToFit = require('../src/getFontSizeToFit')

const font = 'fonts/PTMono-Regular.ttf'

test('keeps the ideal size when the text fits', () => {
  const doc = new Pdfkit()
  assert.equal(getFontSizeToFit(doc, 'Hi', font, 15, 500), 15)
})

test('shrinks the size so long text fits the width', () => {
  const doc = new Pdfkit()
  const text = 'A very long family name that will not fit'
  const size = getFontSizeToFit(doc, text, font, 15, 100)

  assert.ok(size < 15)
  doc.font(font).fontSize(size)
  assert.ok(doc.widthOfString(text) <= 100.001)
})

test('uses the smallest size needed for a list of lines', () => {
  const doc = new Pdfkit()
  const short = getFontSizeToFit(doc, 'Short', font, 15, 100)
  const long = getFontSizeToFit(doc, 'A much much longer line', font, 15, 100)
  const both = getFontSizeToFit(doc, ['Short', 'A much much longer line'], font, 15, 100)

  assert.equal(both, Math.min(short, long))
})
