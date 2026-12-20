'use strict'

const fs = require('fs')
const os = require('os')
const path = require('path')

const makeTempDir = () => fs.mkdtempSync(path.join(os.tmpdir(), 'xmas-test-'))

const countPages = (pdfFile) => {
  const contents = fs.readFileSync(pdfFile, 'latin1')
  return (contents.match(/\/Type \/Page\b(?!s)/g) || []).length
}

const isPdf = (pdfFile) => fs.readFileSync(pdfFile).subarray(0, 5).toString() === '%PDF-'

module.exports = { makeTempDir, countPages, isPdf }
