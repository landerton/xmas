'use strict'

const fs = require('fs')
const csv = require('csv/sync')
const { JWT } = require('google-auth-library')

const SHEET_URL = /^https:\/\/docs\.google\.com\/spreadsheets\/d\/([\w-]+)/
const API = 'https://sheets.googleapis.com/v4/spreadsheets'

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
const rowsToCsv = (rows) => {
  if (!rows.length) {
    return ''
  }
  const width = rows[0].length
  return csv.stringify(rows.map((row) => [...row, ...Array(Math.max(0, width - row.length)).fill('')].slice(0, width)))
}

const getClient = async (keyFile) => {
  keyFile = process.env.GOOGLE_APPLICATION_CREDENTIALS || keyFile
  if (!fs.existsSync(keyFile)) {
    throw new Error(`Google service account key not found at ${keyFile}. See "Using a Google Sheet" in the README.`)
  }
  const key = JSON.parse(fs.readFileSync(keyFile, 'utf8'))
  return new JWT({
    email: key.client_email,
    key: key.private_key,
    scopes: ['https://www.googleapis.com/auth/spreadsheets.readonly']
  })
}

const fetchSheetCsv = async (url, { keyFile, client } = {}) => {
  const { spreadsheetId, gid } = parseSheetUrl(url)
  client = client || await getClient(keyFile)

  try {
    const { data: meta } = await client.request({
      url: `${API}/${spreadsheetId}?fields=sheets.properties(sheetId,title)`
    })
    const sheet = gid === null ?
      meta.sheets[0] :
      meta.sheets.find((s) => s.properties.sheetId === gid)
    if (!sheet) {
      throw new Error(`No tab with gid=${gid} in the spreadsheet`)
    }

    const range = encodeURIComponent(`'${sheet.properties.title.replace(/'/g, "''")}'`)
    const { data } = await client.request({ url: `${API}/${spreadsheetId}/values/${range}` })
    return rowsToCsv(data.values || [])
  }
  catch (error) {
    const status = error.response && error.response.status
    if (status === 403 || status === 404) {
      throw new Error(`Google denied access to the sheet. Share it with ${client.email || 'your service account email'} as a Viewer.`)
    }
    throw error
  }
}

module.exports = { isSheetUrl, parseSheetUrl, rowsToCsv, fetchSheetCsv }
