'use strict'

const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('fs')
const path = require('path')
const csvStream = require('../src/csvStream')
const { makeTempDir } = require('./helpers')

const collect = async (csvFile, transform = (record) => record) => {
  const rows = []
  await csvStream(csvFile, transform, (data, callback) => {
    rows.push(data)
    callback(null, data)
  })
  return rows
}

test('parses rows into objects keyed by the header', async () => {
  const file = path.join(makeTempDir(), 'addresses.csv')
  fs.writeFileSync(file, 'exclude,name,line_one,line_two\n,The Smiths,  1 Main St  ,"Town, ST 12345"\n')

  const rows = await collect(file)

  assert.deepEqual(rows, [{
    exclude: '',
    name: 'The Smiths',
    line_one: '1 Main St',
    line_two: 'Town, ST 12345'
  }])
})

test('drops rows when the transform returns nothing', async () => {
  const file = path.join(makeTempDir(), 'addresses.csv')
  fs.writeFileSync(file, 'exclude,name\n,Keep Me\nx,Skip Me\n')

  const rows = await collect(file, (record) => record.exclude ? undefined : record.name)

  assert.deepEqual(rows, ['Keep Me'])
})

test('reads every row of the example spreadsheet', async () => {
  const rows = await collect('spreadsheets/example-addresses.csv')
  const lines = fs.readFileSync('spreadsheets/example-addresses.csv', 'utf8').trim().split('\n')

  assert.equal(rows.length, lines.length - 1)
})
