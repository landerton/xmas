'use strict'

const config = require('config')
const { fetchSheetRows, updateCell } = require('./googleSheet')

const usage = `Usage:
  npm run sheet -- find <text>                     Show rows containing <text>
  npm run sheet -- set <name> <column> <value>     Change one cell in the row with that exact name`

const main = async ([command, ...args]) => {
  const url = config.get('labels.input')
  const options = { keyFile: config.get('google.key_file') }

  if (command === 'find' && args.length === 1) {
    const { rows } = await fetchSheetRows(url, options)
    const [header, ...records] = rows
    const needle = args[0].toLowerCase()
    records.forEach((row, i) => {
      if (row.join(' ').toLowerCase().includes(needle)) {
        console.log(`row ${i + 2}:`, Object.fromEntries(header.map((h, j) => [h, row[j]])))
      }
    })
  }
  else if (command === 'set' && args.length === 3) {
    const [name, column, value] = args
    const { sheetRow, before, after } = await updateCell(url, { name, column, value }, options)
    console.log(`row ${sheetRow} ${column}: "${before}" -> "${after}"`)
  }
  else {
    console.log(usage)
    process.exitCode = 1
  }
}

main(process.argv.slice(2)).catch((error) => {
  console.error(error.message)
  process.exit(1)
})
