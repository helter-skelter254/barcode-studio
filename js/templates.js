/*
  templates.js — the forms offered in the Template dropdown.
  Each entry builds the final payload string from the filled values.
  Field types: text | textarea | date | select | check
  A field may set: required, pattern (RegExp source), msg, sample, full, options
*/
const BARCODE_TEMPLATES = [
  {
    id: "text",
    label: "Free text",
    desc: "Type anything. What you type is exactly what goes into the barcode.",
    format: "code128",
    fields: [
      { name: "data", label: "Data", type: "textarea", required: true, full: true, sample: "ABC-12345-xyz" }
    ],
    build: v => v.data
  },
  {
    id: "url",
    label: "Website link",
    desc: "A URL, encoded as a QR Code by default.",
    format: "qrcode",
    fields: [
      { name: "url", label: "URL", type: "text", required: true, full: true,
        pattern: "^https?://\\S+$", msg: "Start with http:// or https:// and leave out spaces.",
        sample: "https://venice.ai" }
    ],
    build: v => v.url.trim()
  },
  {
    id: "vcard",
    label: "Contact card (vCard)",
    desc: "Contact details a phone can save in one tap.",
    format: "qrcode",
    fields: [
      { name: "first", label: "First name", type: "text", required: true, sample: "Ada" },
      { name: "last",  label: "Last name",  type: "text", required: true, sample: "Lovelace" },
      { name: "org",   label: "Organisation", type: "text", full: true, sample: "Analytical Engines Ltd" },
      { name: "phone", label: "Phone", type: "tel", full: true, sample: "+44 20 7946 0000" },
      { name: "email", label: "Email", type: "email", full: true, sample: "ada@example.com" }
    ],
    build: v => {
      const esc = s => String(s || "").replace(/([,;\\])/g, "\\$1");
      return [
        "BEGIN:VCARD", "VERSION:3.0",
        `N:${esc(v.last)};${esc(v.first)};;;`,
        v.org ? `ORG:${esc(v.org)}` : "",
        v.phone ? `TEL;TYPE=CELL:${esc(v.phone)}` : "",
        v.email ? `EMAIL:${esc(v.email)}` : "",
        "END:VCARD"
      ].filter(Boolean).join("\n");
    }
  },
  {
    id: "wifi",
    label: "Wi-Fi network",
    desc: "Credentials that join a network when scanned.",
    format: "qrcode",
    fields: [
      { name: "ssid", label: "Network name (SSID)", type: "text", required: true, full: true, sample: "Studio-5G" },
      { name: "security", label: "Security", type: "select", required: true,
        options: [["WPA", "WPA / WPA2 / WPA3"], ["WEP", "WEP"], ["nopass", "Open, no password"]] },
      { name: "password", label: "Password", type: "text", sample: "correct horse battery" },
      { name: "hidden", label: "Hidden network", type: "check", full: true }
    ],
    build: v => {
      const esc = s => String(s || "").replace(/([\\;,":])/g, "\\$1");
      const pw = v.security === "nopass" ? "" : `P:${esc(v.password)};`;
      return `WIFI:T:${v.security};S:${esc(v.ssid)};${pw}${v.hidden ? "H:true;" : ""};`;
    }
  },
  {
    id: "email",
    label: "Email message",
    desc: "Opens a pre-filled email when scanned.",
    format: "qrcode",
    fields: [
      { name: "to", label: "To", type: "email", required: true, full: true, sample: "hello@example.com" },
      { name: "subject", label: "Subject", type: "text", full: true, sample: "Enquiry" },
      { name: "body", label: "Message", type: "textarea", full: true, sample: "Hello, I would like to ask about…" }
    ],
    build: v => {
      const q = new URLSearchParams();
      if (v.subject) q.set("subject", v.subject);
      if (v.body) q.set("body", v.body);
      const tail = q.toString();
      return `mailto:${v.to.trim()}${tail ? "?" + tail : ""}`;
    }
  },
  {
    id: "gs1",
    label: "Product label (GS1)",
    desc: "Application identifiers in brackets. Use GS1 Data Matrix or GS1-128.",
    format: "gs1datamatrix",
    fields: [
      { name: "gtin", label: "GTIN (01)", type: "text", required: true, pattern: "^\\d{14}$",
        msg: "14 digits, including the check digit.", sample: "01234567890128" },
      { name: "batch", label: "Batch (10)", type: "text", sample: "B-2291" },
      { name: "serial", label: "Serial (21)", type: "text", sample: "000123" },
      { name: "expiry", label: "Expiry (17)", type: "date" }
    ],
    build: v => {
      let out = `(01)${v.gtin.trim()}`;
      if (v.batch) out += `(10)${v.batch.trim()}`;
      if (v.serial) out += `(21)${v.serial.trim()}`;
      if (v.expiry) out += `(17)${v.expiry.replace(/-/g, "").slice(2)}`;
      return out;
    }
  },
  {
    id: "ship",
    label: "Shipping / inventory label",
    desc: "Reference, purchase order and quantity in one code.",
    format: "code128",
    fields: [
      { name: "ref", label: "Reference", type: "text", required: true, sample: "SHIP-4471" },
      { name: "po", label: "Purchase order", type: "text", sample: "PO-88120" },
      { name: "qty", label: "Quantity", type: "number", sample: "24" }
    ],
    build: v => [v.ref.trim(), v.po && `PO:${v.po.trim()}`, v.qty && `QTY:${v.qty}`].filter(Boolean).join("|")
  }
];