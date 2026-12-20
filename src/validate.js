'use strict'

const config = require('config')
const { fetchSheetRows, getClient } = require('./googleSheet')
const { SCOPE, regionFor, isMilitary, validate, review } = require('./validateAddress')

const main = async () => {
  const keyFile = config.get('google.key_file')
  const { rows } = await fetchSheetRows(config.get('labels.input'), { keyFile })
  const [header, ...records] = rows
  const client = await getClient(keyFile, [SCOPE])
  const nameCol = header.indexOf('name')
  const excludeCol = header.indexOf('exclude')

  let checked = 0
  let flagged = 0
  const skipped = []
  for (const [i, row] of records.entries()) {
    if (row[excludeCol]) {
      continue
    }
    const lines = row.filter((_, j) => j !== nameCol && j !== excludeCol && row[j])
    if (!lines.length) {
      continue
    }

    if (isMilitary(lines)) {
      skipped.push(row[nameCol])
      continue
    }

    checked++
    const region = regionFor(lines)
    const { ok, problems, suggestion } = review(await validate(client, lines, region), region)
    if (ok) {
      continue
    }

    flagged++
    console.log(`\nrow ${i + 2}: ${row[nameCol]}${region === 'US' ? '' : ` (${region})`}`)
    console.log(`  current:   ${lines.join(' / ')}`)
    if (suggestion) {
      console.log(`  suggested: ${suggestion.join(' / ')}`)
    }
    for (const problem of problems) {
      console.log(`  - ${problem}`)
    }
  }

  if (skipped.length) {
    console.log(`\nSkipped military addresses Google can't check: ${skipped.join(', ')}`)
  }
  console.log(`\nChecked ${checked} addresses, ${flagged} need a look.`)
}

main().catch((error) => {
  const status = error.response && error.response.status
  console.error(status === 403 ?
    'Google denied the Address Validation request. Make sure billing is linked and addressvalidation.googleapis.com is enabled on the project.' :
    error.message)
  process.exit(1)
})
