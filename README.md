# xmas 🎄

Turns a spreadsheet of names and addresses into printable PDF address labels, plus a sheet of return-address labels, for the annual Christmas card mailing.

## Requirements

- Node.js 20.11 or newer, with npm

## Setup

```sh
npm install
```

## Try it with the example data

```sh
npm run example
```

This reads `spreadsheets/example-addresses.csv` and writes `build/address-labels.pdf`.

To make example return labels:

```sh
NODE_ENV=example node src/returns.js
```

## Running the tests

```sh
npm test
```

The tests use Node's built-in test runner and write their PDFs to a temp folder, so they never touch `build/`.

## Printing your real labels

1. Put your address spreadsheet in `spreadsheets/`. Everything in that folder except the example is gitignored.
2. Create `config/real.json`, which is also gitignored:

   ```json
   {
     "labels": {
       "input": "./spreadsheets/address-labels.csv"
     },
     "returns": {
       "address": [
         "Your Family",
         "123 Main St",
         "Anytown, ST 12345"
       ]
     }
   }
   ```

3. Generate the PDFs:

   ```sh
   npm run labels    # build/address-labels.pdf
   npm run returns   # build/return-labels.pdf
   ```

4. Print at **actual size** (100% scale, no "fit to page") onto the matching Avery sheets.

## Spreadsheet format

A CSV with a header row. Each row becomes one label:

```csv
exclude,name,line_one,line_two
,The Manwaring Family,721 Dusty Trail,"Yukon, OK 73099"
x,The Old Neighbors,1 Gone Away Ln,"Nowhere, NV 89000"
```

- **`exclude`**: put anything in this column to skip that row this year.
- **First column after `exclude`**: printed in bold as the name line.
- **All remaining columns**: printed in order as the address lines. Add more columns if you need more lines.

Text automatically shrinks to fit the label width.

## Configuration

Settings come from [`config`](https://github.com/node-config/node-config). `config/default.json` holds the defaults, and `NODE_ENV` chooses which file is layered on top: `real` for `npm run labels` and `npm run returns`, or `example` for `npm run example`.

| Setting | What it does |
| --- | --- |
| `labels.template` / `returns.template` | Avery layout in `config/` (`avery-5260` or `avery-18167`) |
| `labels.offset_col`, `labels.offset_row` | Start on a specific label, to reuse a partly used sheet (1-based) |
| `labels.show_outline` | Draw label borders, handy for test prints on plain paper |
| `labels.align` | `left`, `center`, or `right` |
| `labels.ideal_font_size` | Largest font size to try before shrinking to fit |
| `returns.labels_needed` | How many return labels to print (80 is one full sheet) |
| `font_title`, `font_address` | TTF fonts for the name line and address lines |

The same `offset_*`, `show_outline`, `align`, and `ideal_font_size` options exist under `returns` too.

### Label templates

| Template | Size | Per sheet | Used for |
| --- | --- | --- | --- |
| `avery-5260` | 2⅝" × 1" | 30 (3 × 10) | Address labels (also fits 5160, 8160, and similar) |
| `avery-18167` | 1¾" × ½" | 80 (4 × 20) | Return labels (also fits 5167, 8167, and similar) |

To add another layout, copy one of the template files and fill in the measurements. The [gLabels template database](https://github.com/GNOME/glabels/blob/master/templates/avery-us-templates.xml) lists most Avery sheets. All values are in PDF points (72 per inch).

## Fonts

Uses [PT Serif](https://fonts.google.com/specimen/PT+Serif) Bold for names and [PT Mono](https://fonts.google.com/specimen/PT+Mono) for addresses. Both are in `fonts/`.

## License

MIT
