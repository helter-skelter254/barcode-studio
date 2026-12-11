/*
  formats.js — the list of barcode types this site can make.

  Each entry describes one barcode type:
    id      the name the bwip-js library uses for it (its "bcid")
    name    the name shown to you in the Format menu
    dim     1 for linear (1D) barcodes, 2 for matrix/stacked (2D) barcodes
    sample  example data that is valid for this type
    hint    a short note about what data this type accepts
    opts    (optional) which extra settings panel to show: "qr" or "pdf417"
    noText  (optional) true if this type never prints readable text under the bars

  To add a new barcode type, add one more entry here. The full list of
  types bwip-js supports is at https://github.com/metafloor/bwip-js/wiki/BWIPP-Barcode-Types
*/

window.BARCODE_FORMATS = [
  {
    group: "1D (linear)",
    items: [
      { id: "code128", name: "Code 128", dim: 1, sample: "ABC-12345-xyz", hint: "Any ASCII text. The most common general-purpose 1D code." },
      { id: "code39", name: "Code 39", dim: 1, sample: "PART-00427", hint: "Uppercase A–Z, digits, space and - . $ / + %." },
      { id: "code39ext", name: "Code 39 Extended", dim: 1, sample: "Part-00427", hint: "Full ASCII using Code 39 shift pairs." },
      { id: "code93", name: "Code 93", dim: 1, sample: "SHELF 7B", hint: "Uppercase A–Z, digits, space and - . $ / + %. Denser than Code 39." },
      { id: "ean13", name: "EAN-13", dim: 1, sample: "5901234123457", hint: "12 digits (check digit added for you) or 13 digits with a valid check digit." },
      { id: "ean8", name: "EAN-8", dim: 1, sample: "96385074", hint: "7 digits (check digit added for you) or 8 digits with a valid check digit." },
      { id: "upca", name: "UPC-A", dim: 1, sample: "036000291452", hint: "11 digits (check digit added for you) or 12 digits with a valid check digit." },
      { id: "upce", name: "UPC-E", dim: 1, sample: "01234565", hint: "Compressed UPC: 7 or 8 digits starting with 0 or 1." },
      { id: "itf14", name: "ITF-14", dim: 1, sample: "15400141288763", hint: "13 digits (check digit added for you) or 14 digits. Used on shipping cartons." },
      { id: "interleaved2of5", name: "Interleaved 2 of 5", dim: 1, sample: "2401234567", hint: "Digits only, and an even number of them." },
      { id: "gs1-128", name: "GS1-128", dim: 1, sample: "(01)09521234543213(3103)000123", hint: "GS1 application identifiers in brackets, e.g. (01)GTIN(17)expiry." },
      { id: "rationalizedCodabar", name: "Codabar", dim: 1, sample: "A40156B", hint: "Digits and - $ : / . +, wrapped in start/stop letters A–D." },
      { id: "msi", name: "MSI Plessey", dim: 1, sample: "0123456700", hint: "Digits only. Common on shelf labels." },
      { id: "pharmacode", name: "Pharmacode", dim: 1, sample: "117480", hint: "A whole number from 3 to 131070.", noText: true }
    ]
  },
  {
    group: "2D (matrix / stacked)",
    items: [
      { id: "qrcode", name: "QR Code", dim: 2, sample: "https://example.com/menu", hint: "Text, links, contacts, Wi-Fi. Phone cameras read it directly.", opts: "qr" },
      { id: "datamatrix", name: "Data Matrix", dim: 2, sample: "SN:A7-55210 LOT:2026-12", hint: "Very compact. Common for marking small parts." },
      { id: "pdf417", name: "PDF417", dim: 2, sample: "Order 88213 | 3 cartons | Dock 4", hint: "Stacked code that holds long text. Used on tickets and shipping labels.", opts: "pdf417" },
      { id: "azteccode", name: "Aztec", dim: 2, sample: "TICKET 4471-B SEAT 12C", hint: "Needs no blank margin. Common on transit tickets." },
      { id: "gs1datamatrix", name: "GS1 Data Matrix", dim: 2, sample: "(01)09521234543213(17)271231(10)ABC123", hint: "GS1 application identifiers in brackets." },
      { id: "gs1qrcode", name: "GS1 QR Code", dim: 2, sample: "(01)09521234543213(17)271231(10)ABC123", hint: "GS1 application identifiers in brackets." }
    ]
  }
];

// A quick lookup table so other files can write BARCODE_BY_ID["qrcode"]
// instead of searching through the groups every time.
window.BARCODE_BY_ID = {};
window.BARCODE_FORMATS.forEach(function (group) {
  group.items.forEach(function (format) {
    window.BARCODE_BY_ID[format.id] = format;
  });
});
