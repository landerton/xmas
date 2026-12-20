'use strict'

const { test } = require('node:test')
const assert = require('node:assert/strict')
const { execFileSync } = require('child_process')
const fs = require('fs')
const path = require('path')
const { makeTempDir, countPages, isPdf } = require('./helpers')

const run = (script, buildPath) => execFileSync(process.execPath, [script], {
  env: {
    ...process.env,
    NODE_ENV: 'example',
    NODE_CONFIG: JSON.stringify({ build_path: buildPath }),
    NODE_NO_WARNINGS: '1'
  }
})

test('labels script builds address labels from the example spreadsheet', () => {
  const buildPath = makeTempDir()
  run('src/labels.js', buildPath)

  const file = path.join(buildPath, 'address-labels.pdf')
  assert.ok(fs.existsSync(file))
  assert.ok(isPdf(file))
  assert.equal(countPages(file), 1)
})

test('returns script builds a full sheet of return labels', () => {
  const buildPath = makeTempDir()
  run('src/returns.js', buildPath)

  const file = path.join(buildPath, 'return-labels.pdf')
  assert.ok(isPdf(file))
  assert.equal(countPages(file), 1)
})
