# Barcode studio

A website for making 1D and 2D barcodes. Pick a template, fill in a short form, choose a barcode type, and download the result as a PNG image or an SVG file.

It runs entirely in your browser. There is no server or database, and nothing you type is sent anywhere.

## What it can do

**Templates** (step 1 on the page):

| Template | What scanning it does | Example of the data it builds |
|---|---|---|
| Free text | Shows the text | `ABC-12345-xyz` |
| Website link | Opens the page | `https://example.com/menu` |
| Contact card (vCard) | Offers to save the contact | `BEGIN:VCARD` … `END:VCARD` |
| Wi-Fi network | Joins the network | `WIFI:T:WPA;S:Cafe Guest;P:latte2026;;` |
| Email message | Opens a new email | `mailto:orders@example.com?subject=…` |
| Product label (GS1) | Gives product number, expiry, batch | `(01)09521234543213(17)271231(10)ABC123` |
| Shipping / inventory label | Gives order details | `ORDER:88213\|SKU:SKU-10021\|QTY:3` |

**Barcode types:** Code 128, Code 39, Code 93, EAN-13, EAN-8, UPC-A, UPC-E, ITF-14, Interleaved 2 of 5, GS1-128, Codabar, MSI Plessey, Pharmacode, QR Code, Data Matrix, PDF417, Aztec, GS1 Data Matrix and GS1 QR Code.

**Batch mode** makes one barcode per line of text, up to 200 at a time.

## How the files fit together

```
barcode-studio/
├── index.html        The page structure: menus, inputs, buttons, preview  (HTML)
├── css/
│   └── styles.css    How it looks: colours, fonts, layout                 (CSS)
├── js/
│   ├── formats.js    The list of barcode types                            (JavaScript)
│   ├── templates.js  The data-entry forms and how each builds its data    (JavaScript)
│   └── app.js        Makes the page work: reads the form, draws, downloads (JavaScript)
└── README.md         This file
```

The barcodes themselves are drawn by [bwip-js](https://github.com/metafloor/bwip-js), a free open-source library (MIT licence). `index.html` loads it from the jsDelivr CDN.

**What happens when you type something:**

1. `app.js` notices the change and calls `update()`.
2. The chosen template's `build()` function in `templates.js` turns your form into barcode text. The page shows this under **Data inside the barcode**.
3. `bwipjs.toCanvas()` draws that text as a barcode in the preview.
4. **Download PNG** saves the drawn image. **Download SVG** asks bwip-js for a vector version, which stays sharp at any size and is better for printing.

## Run it on your computer

1. Download this folder.
2. Double-click `index.html`. It opens in your browser.

That's all. It needs an internet connection the first time to load bwip-js and the fonts.

### Run it fully offline (optional)

1. Download `bwip-js-min.js` from https://cdn.jsdelivr.net/npm/bwip-js@4.11.4/dist/bwip-js-min.js and save it in the `js` folder.
2. In `index.html`, change this line:
   ```html
   <script src="https://cdn.jsdelivr.net/npm/bwip-js@4.11.4/dist/bwip-js-min.js"></script>
   ```
   to:
   ```html
   <script src="js/bwip-js-min.js"></script>
   ```

## Put it on GitHub and publish it free

**Upload the files**

1. Sign in to github.com and click **+** (top right), then **New repository**.
2. Name it `barcode-studio`, set it to **Public**, and click **Create repository**.
3. On the next page, click **uploading an existing file**.
4. Drag in everything inside this folder (`index.html`, `README.md`, and the `css` and `js` folders) and click **Commit changes**.

**Turn on GitHub Pages**

1. In the repository, open **Settings**, then **Pages** in the left menu.
2. Under **Branch**, choose `main` and `/ (root)`, then click **Save**.
3. After a minute or two, your site is live at `https://YOUR-USERNAME.github.io/barcode-studio/`.

Every time you upload a changed file, the live site updates within a minute or two.

## Changing things

- **Colours:** edit the variables at the top of `css/styles.css` (for example `--accent`).
- **Add a barcode type:** add an entry to `js/formats.js`. The bwip-js names for all types are listed at https://github.com/metafloor/bwip-js/wiki/BWIPP-Barcode-Types
- **Add a template:** copy one of the entries in `js/templates.js`, give it a new `id` and `name`, change its `fields`, and write its `build()` function. It appears in the Template menu automatically.
- **See errors:** press F12 in the browser and open the **Console** tab. If something breaks after an edit, the console says which file and line.

## Learning resources

- HTML, CSS and JavaScript: https://developer.mozilla.org (MDN Web Docs)
- bwip-js options: https://github.com/metafloor/bwip-js
- GitHub Pages: https://docs.github.com/pages
