'use strict'

const fs = require('fs')
const csv = require('csv/sync')
const { JWT } = require('google-auth-library')

const SHEET_URL = /^https:\/\/docs\.google\.com\/spreadsheets\/d\/([\w-]+)/
const API = 'https://sheets.googleapis.com/v4/spreadsheets'
const READ_SCOPE = 'https://www.googleapis.com/auth/spreadsheets.readonly'
const WRITE_SCOPE = 'https://www.googleapis.com/auth/spreadsheets'

const isSheetUrl = (input) => SHEET_URL.test(input)

const parseSheetUrl = (url) => {
  const match = url.match(SHEET_URL)
  if (!match) {
    throw new Error(`Not a Google Sheets URL: ${url}`)
  }
  const gid = url.match(/[#&?]gid=(\d+)/)
  return { spreadsheetId: match[1], gid: gid ? Number(gid[1]) : null }
}

// The Sheets API drops trailing empty cells, so pad every row to the header width
const padRows = (rows) => {
  const width = rows.length ? rows[0].length : 0
  return rows.map((row) => [...row, ...Array(Math.max(0, width - row.length)).fill('')].slice(0, width))
}

const rowsToCsv = (rows) => rows.length ? csv.stringify(padRows(rows)) : ''

const columnLetter = (index) => {
  let letter = ''
  for (let n = index + 1; n > 0; n = Math.floor((n - 1) / 26)) {
    letter = String.fromCharCode(65 + (n - 1) % 26) + letter
  }
  return letter
}

const getClient = async (keyFile, scopes = [READ_SCOPE]) => {
  keyFile = process.env.GOOGLE_APPLICATION_CREDENTIALS || keyFile
  if (!fs.existsSync(keyFile)) {
    throw new Error(`Google service account key not found at ${keyFile}. See "Using a Google Sheet" in the README.`)
  }
  const key = JSON.parse(fs.readFileSync(keyFile, 'utf8'))
  return new JWT({ email: key.client_email, key: key.private_key, scopes })
}

const explainAccessErrors = async (client, role, fn) => {
  try {
    return await fn()
  }
  catch (error) {
    const status = error.response && error.response.status
    if (status === 403 || status === 404) {
      throw new Error(`Google denied access to the sheet. Share it with ${client.email || 'your service account email'} as ${role}.`)
    }
    throw error
  }
}

const readTab = async (client, url) => {
  const { spreadsheetId, gid } = parseSheetUrl(url)
  const { data: meta } = await client.request({
    url: `${API}/${spreadsheetId}?fields=sheets.properties(sheetId,title)`
  })
  const sheet = gid === null ?
    meta.sheets[0] :
    meta.sheets.find((s) => s.properties.sheetId === gid)
  if (!sheet) {
    throw new Error(`No tab with gid=${gid} in the spreadsheet`)
  }

  const title = `'${sheet.properties.title.replace(/'/g, "''")}'`
  const { data } = await client.request({ url: `${API}/${spreadsheetId}/values/${encodeURIComponent(title)}` })
  return { spreadsheetId, title, rows: padRows(data.values || []) }
}

const fetchSheetCsv = async (url, { keyFile, client } = {}) => {
  client = client || await getClient(keyFile)
  return explainAccessErrors(client, 'a Viewer', async () => rowsToCsv((await readTab(client, url)).rows))
}

const fetchSheetRows = async (url, { keyFile, client } = {}) => {
  client = client || await getClient(keyFile)
  return explainAccessErrors(client, 'a Viewer', () => readTab(client, url))
}

// Finds the one row whose `name` column matches exactly (or the given sheet row number), then overwrites one cell in it
const updateCell = async (url, { name, row: rowNumber, column, value }, { keyFile, client } = {}) => {
  client = client || await getClient(keyFile, [WRITE_SCOPE])
  return explainAccessErrors(client, 'an Editor', async () => {
    const { spreadsheetId, title, rows } = await readTab(client, url)
    const [header, ...records] = rows

    const col = header.indexOf(column)
    if (col === -1) {
      throw new Error(`No column named "${column}". Columns are: ${header.join(', ')}`)
    }
    const nameCol = header.indexOf('name')
    const matches = records
      .map((row, i) => ({ row, sheetRow: i + 2 }))
      .filter(({ row, sheetRow }) => rowNumber ? sheetRow === rowNumber : row[nameCol] === name)
    if (matches.length !== 1) {
      throw new Error(rowNumber ?
        `Row ${rowNumber} is not an address row` :
        `Expected exactly one row named "${name}", found ${matches.length}. Use the row number instead, like "row 21".`)
    }

    const { row, sheetRow } = matches[0]
    const range = `${title}!${columnLetter(col)}${sheetRow}`
    await client.request({
      method: 'PUT',
      url: `${API}/${spreadsheetId}/values/${encodeURIComponent(range)}?valueInputOption=RAW`,
      data: { range, values: [[value]] }
    })
    return { sheetRow, column, before: row[col], after: value }
  })
}

module.exports = { isSheetUrl, parseSheetUrl, rowsToCsv, columnLetter, getClient, fetchSheetCsv, fetchSheetRows, updateCell }
