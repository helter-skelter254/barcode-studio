/*
  formats.js — the list of barcode types.
  Creates a global BARCODE_FORMATS array. Each entry:
    bcid    the symbology name bwip-js draws with
    label   what the dropdown shows
    hint    the one-line explanation under the dropdown
    twod    true for matrix codes (hides height and readable-text)
    extras  which extra settings to show ('qr' | 'pdf417' | null)
*/
const BARCODE_FORMATS = [
  { bcid: "code128",           label: "Code 128",            hint: "Any ASCII text. The most common general-purpose 1D code.", twod: false },
  { bcid: "code39",            label: "Code 39",             hint: "Digits and uppercase letters only.", twod: false },
  { bcid: "code39ext",         label: "Code 39 Extended",    hint: "Code 39 with the full ASCII set.", twod: false },
  { bcid: "code93",            label: "Code 93",             hint: "Compact alphanumeric 1D code.", twod: false },
  { bcid: "ean13",             label: "EAN-13",              hint: "12 or 13 digits. The retail code used outside North America.", twod: false },
  { bcid: "ean8",              label: "EAN-8",               hint: "7 or 8 digits. Short retail code for small packages.", twod: false },
  { bcid: "upca",              label: "UPC-A",               hint: "11 or 12 digits. The North American retail code.", twod: false },
  { bcid: "upce",              label: "UPC-E",               hint: "6 or 8 digits. Compressed UPC for small items.", twod: false },
  { bcid: "itf14",             label: "ITF-14",              hint: "13 or 14 digits. Carton and case marking.", twod: false },
  { bcid: "interleaved2of5",   label: "Interleaved 2 of 5",  hint: "Even number of digits only.", twod: false },
  { bcid: "gs1-128",           label: "GS1-128",             hint: "Application identifiers in brackets, e.g. (01)01234567890128.", twod: false },
  { bcid: "rationalizedCodabar", label: "Codabar",           hint: "Digits and a few symbols. Blood banks and libraries.", twod: false },
  { bcid: "msi",               label: "MSI Plessey",         hint: "Digits only. Shelf and inventory labels.", twod: false },
  { bcid: "pharmacode",        label: "Pharmacode",          hint: "A number from 3 to 131070. Pharmaceutical packaging.", twod: false },
  { bcid: "qrcode",            label: "QR Code",             hint: "Any text or URL. Scans from any direction.", twod: true, extras: "qr" },
  { bcid: "datamatrix",        label: "Data Matrix",         hint: "Tiny square code for parts and labels.", twod: true },
  { bcid: "pdf417",            label: "PDF417",              hint: "Wide stacked code. Long text and ID cards.", twod: true, extras: "pdf417" },
  { bcid: "aztec",             label: "Aztec",               hint: "Compact 2D code. Tickets and transit.", twod: true },
  { bcid: "gs1datamatrix",     label: "GS1 Data Matrix",      hint: "Data Matrix with bracketed application identifiers.", twod: true },
  { bcid: "gs1qrcode",         label: "GS1 QR Code",         hint: "QR with bracketed application identifiers.", twod: true, extras: "qr" }
];