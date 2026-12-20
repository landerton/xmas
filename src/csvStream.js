const csv = require('csv')
const fs = require('fs')
const path = require('path')
const { Readable } = require('stream')
const { isSheetUrl, fetchSheetCsv } = require('./googleSheet')

const csvStream = async (input, transform, output, options = {}) => {
  const readStream = isSheetUrl(input) ?
    Readable.from([await fetchSheetCsv(input, options)]) :
    fs.createReadStream(path.resolve(input))
  const parser = csv.parse({ columns: true, ltrim: true, rtrim: true })
  const transformer = csv.transform(transform, { parallel: 20 })
  const toFile = csv.transform(output, { consume: true, parallel: 20 })

  readStream.pipe(parser).pipe(transformer).pipe(toFile)

  return new Promise((resolve, reject) => {
    toFile.on('end', () => {
      resolve()
    })

    toFile.on('error', (err) => {
      console.log(err)
      reject(err)
    })
  })
}

module.exports = csvStream
