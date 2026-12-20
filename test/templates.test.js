'use strict'

const { test } = require('node:test')
const assert = require('node:assert/strict')

const letter = { width: 8.5 * 72, height: 11 * 72 }

for (const name of ['avery-5260', 'avery-18167']) {
  test(`${name} labels fit on a US Letter page without overlapping`, () => {
    const t = require(`../config/${name}`)
    const right = t.left_margin + t.x_stride * (t.cols - 1) + t.label_width
    const bottom = t.top_margin + t.y_stride * (t.rows - 1) + t.label_height

    assert.ok(right <= letter.width, `right edge ${right} is past ${letter.width}`)
    assert.ok(bottom <= letter.height, `bottom edge ${bottom} is past ${letter.height}`)
    assert.ok(t.x_stride >= t.label_width)
    assert.ok(t.y_stride >= t.label_height)
  })
}
