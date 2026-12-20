'use strict'

const { test } = require('node:test')
const assert = require('node:assert/strict')
const csvStream = require('../src/csvStream')
const { isSheetUrl, parseSheetUrl, rowsToCsv, columnLetter, fetchSheetCsv, updateCell } = require('../src/googleSheet')

const url = 'https://docs.google.com/spreadsheets/d/abc-123_XYZ/edit?pli=1&gid=42#gid=42'

const fakeClient = (values, sheets = [{ properties: { sheetId: 42, title: "Mom's List" } }]) => {
  const requests = []
  return {
    email: 'labels@example.iam.gserviceaccount.com',
    requests,
    request: async ({ method = 'GET', url, data }) => {
      requests.push(method === 'GET' ? url : { method, url, data })
      return url.includes('/values/') ? { data: { values } } : { data: { sheets } }
    }
  }
}

test('recognizes Google Sheets URLs but not file paths', () => {
  assert.ok(isSheetUrl(url))
  assert.ok(!isSheetUrl('./spreadsheets/example-addresses.csv'))
})

test('pulls the spreadsheet id and tab gid out of the URL', () => {
  assert.deepEqual(parseSheetUrl(url), { spreadsheetId: 'abc-123_XYZ', gid: 42 })
  assert.deepEqual(
    parseSheetUrl('https://docs.google.com/spreadsheets/d/abc/edit'),
    { spreadsheetId: 'abc', gid: null }
  )
})

test('pads short rows so every row has every column', () => {
  const out = rowsToCsv([['exclude', 'name', 'line_one'], ['', 'The Smiths']])
  assert.equal(out, 'exclude,name,line_one\n,The Smiths,\n')
})

test('reads the tab named by the gid', async () => {
  const client = fakeClient([['name'], ['The Smiths']], [
    { properties: { sheetId: 0, title: 'Other' } },
    { properties: { sheetId: 42, title: "Mom's List" } }
  ])

  assert.equal(await fetchSheetCsv(url, { client }), 'name\nThe Smiths\n')
  assert.ok(client.requests[1].endsWith(`/values/${encodeURIComponent("'Mom''s List'")}`))
})

test('explains how to share the sheet when Google denies access', async () => {
  const client = {
    email: 'labels@example.iam.gserviceaccount.com',
    request: async () => {
      const error = new Error('forbidden')
      error.response = { status: 403 }
      throw error
    }
  }

  await assert.rejects(fetchSheetCsv(url, { client }), /Share it with labels@example\.iam\.gserviceaccount\.com/)
})

test('points to the README when the key file is missing', async () => {
  const saved = process.env.GOOGLE_APPLICATION_CREDENTIALS
  delete process.env.GOOGLE_APPLICATION_CREDENTIALS
  try {
    await assert.rejects(fetchSheetCsv(url, { keyFile: 'nope.json' }), /key not found at nope\.json/)
  }
  finally {
    if (saved !== undefined) process.env.GOOGLE_APPLICATION_CREDENTIALS = saved
  }
})

test('converts column numbers to sheet letters', () => {
  assert.equal(columnLetter(0), 'A')
  assert.equal(columnLetter(3), 'D')
  assert.equal(columnLetter(25), 'Z')
  assert.equal(columnLetter(26), 'AA')
})

const addressRows = [
  ['exclude', 'name', 'line_one', 'line_two'],
  ['', 'The Smiths', '1 Main St', 'Twon, ST 12345'],
  ['', 'The Joneses', '2 Main St', 'Town, ST 12345']
]

test('updates one cell in the row with a matching name', async () => {
  const client = fakeClient(addressRows)

  const result = await updateCell(url, { name: 'The Smiths', column: 'line_two', value: 'Town, ST 12345' }, { client })

  assert.deepEqual(result, { sheetRow: 2, column: 'line_two', before: 'Twon, ST 12345', after: 'Town, ST 12345' })
  const write = client.requests.find((r) => r.method === 'PUT')
  assert.ok(write.url.includes(encodeURIComponent("'Mom''s List'!D2")))
  assert.ok(write.url.endsWith('valueInputOption=RAW'))
  assert.deepEqual(write.data.values, [['Town, ST 12345']])
})

test('can target a row by number when names repeat', async () => {
  const client = fakeClient([...addressRows, ['', 'The Smiths', '9 Elm St', 'Town, ST 12345']])

  await assert.rejects(updateCell(url, { name: 'The Smiths', column: 'exclude', value: '*' }, { client }), /found 2/)
  const result = await updateCell(url, { row: 4, column: 'exclude', value: '*' }, { client })

  assert.equal(result.sheetRow, 4)
  assert.ok(client.requests.find((r) => r.method === 'PUT').url.includes(encodeURIComponent("'Mom''s List'!A4")))
})

test('refuses to write when the name or column does not match', async () => {
  const client = fakeClient(addressRows)

  await assert.rejects(updateCell(url, { name: 'Nobody', column: 'line_two', value: 'x' }, { client }), /exactly one row named "Nobody", found 0/)
  await assert.rejects(updateCell(url, { name: 'The Smiths', column: 'zip', value: 'x' }, { client }), /No column named "zip"/)
  assert.ok(!client.requests.some((r) => r.method === 'PUT'))
})

test('csvStream reads address rows straight from a sheet', async () => {
  const client = fakeClient([
    ['exclude', 'name', 'line_one', 'line_two'],
    ['', 'The Smiths', '1 Main St', 'Town, ST 12345'],
    ['x', 'The Joneses', '2 Main St']
  ])
  const rows = []

  await csvStream(url, (record) => record, (data, callback) => {
    rows.push(data)
    callback(null, data)
  }, { client })

  assert.deepEqual(rows, [
    { exclude: '', name: 'The Smiths', line_one: '1 Main St', line_two: 'Town, ST 12345' },
    { exclude: 'x', name: 'The Joneses', line_one: '2 Main St', line_two: '' }
  ])
})
