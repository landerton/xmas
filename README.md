# xmas 🎄

Turns a spreadsheet of names and addresses into printable PDF address labels, plus a sheet of return-address labels, for the annual Christmas card mailing.

## Requirements

- Node.js 22 or newer, with npm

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

1. Read addresses from either a Google Sheet (see [Using a Google Sheet](#using-a-google-sheet)) or a CSV file in `spreadsheets/`. Everything in that folder except the example is gitignored.
2. Create `config/real.json`, which is also gitignored. Set `labels.input` to the Google Sheet URL or the CSV path:

   ```json
   {
     "labels": {
       "input": "https://docs.google.com/spreadsheets/d/<sheet-id>/edit#gid=<tab-id>"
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

## Using a Google Sheet

The labels script can read the sheet live every time it runs, so you don't need to download a CSV. The sheet stays private: the script signs in as a Google Cloud service account that you share the sheet with, like you'd share it with a person.

One-time setup:

1. Go to the [Google Cloud console](https://console.cloud.google.com/) and create a project (for example `xmas-labels`). There's no cost.
2. [Enable the Google Sheets API](https://console.cloud.google.com/apis/library/sheets.googleapis.com) for that project.
3. Go to **IAM & Admin → Service Accounts → Create service account**. Give it any name and skip the optional role and access steps.
4. Open the new service account and go to **Keys → Add key → Create new key → JSON**. Save the downloaded file as `config/google-service-account.json`, which is gitignored. Treat it like a password.
5. Copy the service account's email address (it looks like `xmas-labels@your-project.iam.gserviceaccount.com`). In your Google Sheet, click **Share** and add that email as a **Viewer**.
6. Set `labels.input` in `config/real.json` to the sheet's URL, copied from your browser while you're on the right tab. The `gid` in the URL selects the tab. If there's no `gid`, the first tab is used.

After that, `npm run labels` pulls the current contents of the sheet. The sheet needs the same columns as the CSV format below, with the header in the first row.

To keep the key somewhere else, change `google.key_file` in your config or set the `GOOGLE_APPLICATION_CREDENTIALS` environment variable to its path.

## Spreadsheet format

A CSV or Google Sheet tab with a header row. Each row becomes one label:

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
| `google.key_file` | Path to the service account key used when `labels.input` is a Google Sheet |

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
