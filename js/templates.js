/*
  templates.js — the data-entry forms.

  A template is a small form (name, phone, password...) plus a "build"
  function that turns what you typed into the exact text a scanner expects.
  For example, the Wi-Fi template turns
      network = "Cafe Guest", password = "latte2026"
  into
      WIFI:T:WPA;S:Cafe Guest;P:latte2026;;
  which phone cameras recognise as "join this network".

  Each template has:
    id           a short internal name
    name         what you see in the Template menu
    description  one line shown under the menu
    formats      which barcode types make sense for it (first one is the default)
    fields       the form inputs to draw (see "Field options" below)
    build        a function that receives your typed values and returns the
                 barcode text. If something is wrong it throws an Error with
                 a message that is shown to you.

  Field options:
    id, label        internal name and visible label
    type             "text", "tel", "email", "url", "date", "textarea", "select", "checkbox"
    sample           example value used by the "Fill with example" button
    required         true if the form can't be built without it
    hint             small help text under the field
    options          for "select": a list of [value, label] pairs
    maxLength        maximum number of characters allowed
*/

(function () {
  "use strict";

  // ---- Small helper functions used by the templates ----------------------

  // Removes spaces at both ends; treats missing values as "".
  function clean(value) {
    return (value == null ? "" : String(value)).trim();
  }

  // Throws a friendly error if a required value is empty.
  function need(value, label) {
    if (!clean(value)) throw new Error(label + " is required.");
    return clean(value);
  }

  // vCard text must have \ , ; and line breaks "escaped" with a backslash,
  // otherwise a phone would read a comma in a company name as a separator.
  function vcardEscape(value) {
    return clean(value)
      .replace(/\\/g, "\\\\")
      .replace(/\n/g, "\\n")
      .replace(/,/g, "\\,")
      .replace(/;/g, "\\;");
  }

  // The Wi-Fi QR format uses ; , : and " as separators, so those characters
  // inside a network name or password need a backslash in front of them.
  function wifiEscape(value) {
    return String(value).replace(/([\\;,:"])/g, "\\$1");
  }

  // GS1 check digit: the last digit of every GTIN product number is
  // calculated from the others so scanners can catch typing mistakes.
  // Starting from the right, digits are multiplied by 3, 1, 3, 1...
  // and the check digit is whatever brings the total up to a multiple of 10.
  function gs1CheckDigit(digitsWithoutCheck) {
    let sum = 0;
    const reversed = digitsWithoutCheck.split("").reverse();
    reversed.forEach(function (d, i) {
      sum += Number(d) * (i % 2 === 0 ? 3 : 1);
    });
    return String((10 - (sum % 10)) % 10);
  }

  // Turns a date from the date picker (2027-12-31) into GS1 form (271231).
  function gs1Date(isoDate) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean(isoDate));
    if (!m) throw new Error("Expiry date must be a full date.");
    return m[1].slice(2) + m[2] + m[3];
  }

  // Default expiry date for the example: one year from today.
  function nextYear() {
    const d = new Date();
    d.setFullYear(d.getFullYear() + 1);
    return d.toISOString().slice(0, 10);
  }

  // ---- The templates -----------------------------------------------------

  window.BARCODE_TEMPLATES = [
    {
      id: "text",
      name: "Free text",
      description: "Type anything. What you type is exactly what goes into the barcode.",
      formats: null, // null means "every format"
      fields: [
        { id: "text", label: "Data", type: "textarea", sample: "ABC-12345-xyz", required: true }
      ],
      build: function (v) {
        return need(v.text, "Data");
      }
    },

    {
      id: "url",
      name: "Website link",
      description: "A QR code that opens a web page when scanned with a phone camera.",
      formats: ["qrcode", "datamatrix", "azteccode", "pdf417"],
      fields: [
        { id: "url", label: "Web address", type: "url", sample: "https://example.com/menu", required: true, hint: "https:// is added if you leave it out." }
      ],
      build: function (v) {
        let url = need(v.url, "Web address");
        if (!/^[a-z][a-z0-9+.-]*:/i.test(url)) url = "https://" + url;
        return url;
      }
    },

    {
      id: "vcard",
      name: "Contact card (vCard)",
      description: "Scanning it offers to save the contact on the phone.",
      formats: ["qrcode", "datamatrix", "azteccode", "pdf417"],
      fields: [
        { id: "first", label: "First name", type: "text", sample: "Layla", required: true },
        { id: "last", label: "Last name", type: "text", sample: "Haddad" },
        { id: "phone", label: "Phone", type: "tel", sample: "+971 4 555 0123" },
        { id: "email", label: "Email", type: "email", sample: "layla@example.com" },
        { id: "org", label: "Company", type: "text", sample: "Haddad Trading" },
        { id: "title", label: "Job title", type: "text", sample: "Operations Manager" },
        { id: "website", label: "Website", type: "url", sample: "https://example.com" }
      ],
      build: function (v) {
        const first = need(v.first, "First name");
        const last = clean(v.last);
        // vCard 3.0 is the version almost every phone understands.
        const lines = [
          "BEGIN:VCARD",
          "VERSION:3.0",
          "N:" + vcardEscape(last) + ";" + vcardEscape(first) + ";;;",
          "FN:" + vcardEscape((first + " " + last).trim())
        ];
        if (clean(v.org)) lines.push("ORG:" + vcardEscape(v.org));
        if (clean(v.title)) lines.push("TITLE:" + vcardEscape(v.title));
        if (clean(v.phone)) lines.push("TEL;TYPE=CELL:" + clean(v.phone));
        if (clean(v.email)) lines.push("EMAIL:" + clean(v.email));
        if (clean(v.website)) lines.push("URL:" + clean(v.website));
        lines.push("END:VCARD");
        return lines.join("\n");
      }
    },

    {
      id: "wifi",
      name: "Wi-Fi network",
      description: "Scanning it joins the Wi-Fi network without typing the password.",
      formats: ["qrcode"],
      fields: [
        { id: "ssid", label: "Network name", type: "text", sample: "Cafe Guest", required: true },
        { id: "security", label: "Security", type: "select", sample: "WPA",
          options: [["WPA", "WPA / WPA2 / WPA3"], ["WEP", "WEP (old)"], ["nopass", "No password"]] },
        { id: "password", label: "Password", type: "text", sample: "latte2026", hint: "Leave empty if Security is No password." },
        { id: "hidden", label: "This network is hidden", type: "checkbox", sample: false }
      ],
      build: function (v) {
        const ssid = need(v.ssid, "Network name");
        const security = v.security || "WPA";
        let out = "WIFI:T:" + security + ";S:" + wifiEscape(ssid) + ";";
        if (security !== "nopass") {
          out += "P:" + wifiEscape(need(v.password, "Password")) + ";";
        }
        if (v.hidden) out += "H:true;";
        return out + ";";
      }
    },

    {
      id: "email",
      name: "Email message",
      description: "Scanning it opens a new email with the address and subject filled in.",
      formats: ["qrcode", "datamatrix", "azteccode"],
      fields: [
        { id: "to", label: "To", type: "email", sample: "orders@example.com", required: true },
        { id: "subject", label: "Subject", type: "text", sample: "Reorder request" },
        { id: "body", label: "Message", type: "textarea", sample: "Please send 2 more boxes of item SKU-10021." }
      ],
      build: function (v) {
        const to = need(v.to, "To");
        // encodeURIComponent makes spaces and symbols safe inside a link.
        const parts = [];
        if (clean(v.subject)) parts.push("subject=" + encodeURIComponent(clean(v.subject)));
        if (clean(v.body)) parts.push("body=" + encodeURIComponent(clean(v.body)));
        return "mailto:" + to + (parts.length ? "?" + parts.join("&") : "");
      }
    },

    {
      id: "gs1",
      name: "Product label (GS1)",
      description: "The product-number format shops and warehouses scan on packaging.",
      formats: ["gs1-128", "gs1datamatrix", "gs1qrcode"],
      fields: [
        { id: "gtin", label: "Product number (GTIN)", type: "text", sample: "09521234543213", required: true,
          hint: "8, 12, 13 or 14 digits, including the check digit." },
        { id: "expiry", label: "Expiry date", type: "date", sample: nextYear() },
        { id: "batch", label: "Batch / lot number", type: "text", sample: "ABC123", maxLength: 20 },
        { id: "serial", label: "Serial number", type: "text", sample: "", maxLength: 20 }
      ],
      build: function (v) {
        const gtin = need(v.gtin, "Product number").replace(/\s+/g, "");
        if (!/^\d+$/.test(gtin)) throw new Error("Product number must be digits only.");
        if ([8, 12, 13, 14].indexOf(gtin.length) === -1) {
          throw new Error("Product number must be 8, 12, 13 or 14 digits long.");
        }
        // Every GTIN is stored as 14 digits, padded with zeros on the left.
        const gtin14 = gtin.padStart(14, "0");
        const expected = gs1CheckDigit(gtin14.slice(0, 13));
        if (gtin14[13] !== expected) {
          throw new Error("Product number check digit is wrong. The last digit should be " + expected + ".");
        }
        // The numbers in brackets are GS1 "application identifiers":
        // (01) product number, (17) expiry YYMMDD, (10) batch, (21) serial.
        let out = "(01)" + gtin14;
        if (clean(v.expiry)) out += "(17)" + gs1Date(v.expiry);
        if (clean(v.batch)) out += "(10)" + clean(v.batch);
        if (clean(v.serial)) out += "(21)" + clean(v.serial);
        return out;
      }
    },

    {
      id: "shipping",
      name: "Shipping / inventory label",
      description: "Order and stock details in one scannable label.",
      formats: ["pdf417", "qrcode", "datamatrix", "code128"],
      fields: [
        { id: "order", label: "Order number", type: "text", sample: "88213", required: true },
        { id: "sku", label: "Item code (SKU)", type: "text", sample: "SKU-10021" },
        { id: "qty", label: "Quantity", type: "text", sample: "3" },
        { id: "location", label: "Location", type: "text", sample: "Dock 4, Bay B" },
        { id: "note", label: "Note", type: "text", sample: "Fragile" }
      ],
      build: function (v) {
        // A simple KEY:value|KEY:value layout. Your own scanning app or
        // spreadsheet can split it on "|" to get the fields back.
        const parts = ["ORDER:" + need(v.order, "Order number")];
        if (clean(v.sku)) parts.push("SKU:" + clean(v.sku));
        if (clean(v.qty)) {
          if (!/^\d+$/.test(clean(v.qty))) throw new Error("Quantity must be a whole number.");
          parts.push("QTY:" + clean(v.qty));
        }
        if (clean(v.location)) parts.push("LOC:" + clean(v.location));
        if (clean(v.note)) parts.push("NOTE:" + clean(v.note));
        return parts.join("|");
      }
    }
  ];

  // Lookup table, same idea as BARCODE_BY_ID in formats.js.
  window.TEMPLATE_BY_ID = {};
  window.BARCODE_TEMPLATES.forEach(function (t) { window.TEMPLATE_BY_ID[t.id] = t; });
})();
