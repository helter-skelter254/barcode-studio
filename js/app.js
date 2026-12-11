/*
  app.js — makes the page work.

  Rough flow:
    1. Fill the Template and Barcode type menus.
    2. Draw the input fields for the chosen template.
    3. Whenever you type or change a setting, call update():
         - the template's build() turns your inputs into barcode text
         - bwipjs.toCanvas() draws that text as a barcode
    4. The download buttons save the drawn barcode as PNG or SVG.

  Everything is wrapped in (function () { ... })(); so the variables here
  don't clash with variables from other scripts.
*/

(function () {
  "use strict";

  const FORMATS = window.BARCODE_FORMATS;
  const FORMAT_BY_ID = window.BARCODE_BY_ID;
  const TEMPLATES = window.BARCODE_TEMPLATES;
  const TEMPLATE_BY_ID = window.TEMPLATE_BY_ID;

  // ---------------------------------------------------------------------
  // 1. Find the page elements we need (by their id in index.html)
  // ---------------------------------------------------------------------
  const $ = function (id) { return document.getElementById(id); };
  const el = {
    template: $("template"), templateDesc: $("template-desc"),
    templateStep: $("template-step"), fieldsStep: $("fields-step"), batchStep: $("batch-step"),
    fields: $("fields"), sampleBtn: $("sample-btn"), clearBtn: $("clear-btn"),
    batch: $("batch-data"),
    format: $("format"), formatHint: $("format-hint"),
    scale: $("scale"), height: $("height"), padding: $("padding"),
    scaleOut: $("scale-out"), heightOut: $("height-out"), paddingOut: $("padding-out"),
    fg: $("fg"), bgc: $("bgc"), rotate: $("rotate"), showtext: $("showtext"),
    heightField: $("height-field"), textField: $("text-field"), extra: $("extra-opts"),
    canvas: $("canvas"), loading: $("loading"), status: $("status"), meta: $("meta"), encoded: $("encoded"),
    dlPng: $("dl-png"), dlSvg: $("dl-svg"), copySvg: $("copy-svg"),
    singleView: $("single-view"), batchView: $("batch-view"),
    batchGrid: $("batch-grid"), batchMeta: $("batch-meta"), batchDlAll: $("batch-dl-all"),
    tabSingle: $("tab-single"), tabBatch: $("tab-batch")
  };

  // ---------------------------------------------------------------------
  // 2. State: everything you've chosen, kept in one object
  // ---------------------------------------------------------------------
  const state = {
    mode: "single",     // "single" or "batch"
    template: "text",
    rotate: "N",        // N = normal, R = right, I = inverted, L = left
    qrEc: "M",          // QR error correction level
    pdfCols: 0,         // PDF417 columns (0 = automatic)
    pdfEc: 2,           // PDF417 error level
    values: {}          // what you typed, per template: values.vcard.first = "Layla"
  };

  // Settings are saved in the browser (localStorage) so they survive a reload.
  // try/catch is used because some browsers block storage in private mode.
  const STORE_KEY = "barcode-studio-v2";
  function saveSettings() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({
        state: state, format: el.format.value, batch: el.batch.value,
        scale: el.scale.value, height: el.height.value, padding: el.padding.value,
        fg: el.fg.value, bg: el.bgc.value, showtext: el.showtext.checked
      }));
    } catch (e) { /* storage not available; nothing to do */ }
  }
  function loadSettings() {
    try {
      const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
      if (!saved) return null;
      Object.assign(state, saved.state);
      if (!TEMPLATE_BY_ID[state.template]) state.template = "text";
      el.batch.value = saved.batch || "";
      el.scale.value = saved.scale; el.height.value = saved.height; el.padding.value = saved.padding;
      el.fg.value = saved.fg; el.bgc.value = saved.bg; el.showtext.checked = !!saved.showtext;
      return saved;
    } catch (e) { return null; }
  }

  // ---------------------------------------------------------------------
  // 3. Menus: templates and barcode types
  // ---------------------------------------------------------------------
  TEMPLATES.forEach(function (t) {
    const option = document.createElement("option");
    option.value = t.id;
    option.textContent = t.name;
    el.template.appendChild(option);
  });

  // Rebuilds the Barcode type menu. In single mode a template can limit
  // which types are offered (a Wi-Fi code only works as a QR code, for example).
  function fillFormatMenu() {
    const tpl = TEMPLATE_BY_ID[state.template];
    const allowed = (state.mode === "single" && tpl.formats) ? tpl.formats : null;
    const previous = el.format.value;
    el.format.innerHTML = "";

    FORMATS.forEach(function (group) {
      const items = group.items.filter(function (f) { return !allowed || allowed.indexOf(f.id) !== -1; });
      if (!items.length) return;
      const optgroup = document.createElement("optgroup");
      optgroup.label = group.group;
      items.forEach(function (f) {
        const option = document.createElement("option");
        option.value = f.id;
        option.textContent = f.name;
        optgroup.appendChild(option);
      });
      el.format.appendChild(optgroup);
    });

    // Keep the previous choice if it's still allowed, otherwise use the template's first choice.
    const stillThere = Array.prototype.some.call(el.format.options, function (o) { return o.value === previous; });
    el.format.value = stillThere ? previous : (allowed ? allowed[0] : "code128");
    applyFormatUI();
  }

  // Shows or hides settings that only apply to some barcode types.
  function applyFormatUI() {
    const fmt = FORMAT_BY_ID[el.format.value];
    el.formatHint.textContent = fmt.hint;
    el.heightField.hidden = fmt.dim !== 1;              // bar height is only for 1D codes
    el.textField.hidden = fmt.dim !== 1 || !!fmt.noText; // so is the text under the bars
    renderExtraOptions(fmt);
  }

  // ---------------------------------------------------------------------
  // 4. The data-entry form for the chosen template
  // ---------------------------------------------------------------------
  function sampleValues(tpl) {
    const values = {};
    tpl.fields.forEach(function (f) { values[f.id] = f.sample; });
    // For free text, use the example that fits the chosen barcode type.
    if (tpl.id === "text" && FORMAT_BY_ID[el.format.value]) values.text = FORMAT_BY_ID[el.format.value].sample;
    return values;
  }

  function renderFields() {
    const tpl = TEMPLATE_BY_ID[state.template];
    el.templateDesc.textContent = tpl.description;
    el.fields.innerHTML = "";
    const values = state.values[tpl.id] || {};

    tpl.fields.forEach(function (f) {
      const inputId = "f-" + tpl.id + "-" + f.id;
      const value = values[f.id];
      let wrapper;

      if (f.type === "checkbox") {
        wrapper = document.createElement("label");
        wrapper.className = "check full";
        const box = document.createElement("input");
        box.type = "checkbox";
        box.id = inputId;
        box.checked = !!value;
        box.addEventListener("change", function () { setValue(f.id, box.checked); });
        wrapper.append(box, " " + f.label);
      } else {
        wrapper = document.createElement("div");
        wrapper.className = "field" + (f.type === "textarea" ? " full" : "");
        const label = document.createElement("label");
        label.htmlFor = inputId;
        label.textContent = f.label;
        if (f.required) {
          const star = document.createElement("span");
          star.className = "req"; star.textContent = "*"; star.title = "Required";
          label.appendChild(star);
        }

        let input;
        if (f.type === "textarea") {
          input = document.createElement("textarea");
          input.rows = 3;
          input.spellcheck = false;
        } else if (f.type === "select") {
          input = document.createElement("select");
          f.options.forEach(function (pair) {
            const option = document.createElement("option");
            option.value = pair[0]; option.textContent = pair[1];
            input.appendChild(option);
          });
        } else {
          input = document.createElement("input");
          input.type = f.type;
        }
        input.id = inputId;
        if (f.maxLength) input.maxLength = f.maxLength;
        input.value = value == null ? (f.type === "select" ? f.options[0][0] : "") : value;
        input.addEventListener("input", function () { setValue(f.id, input.value); });
        input.addEventListener("change", function () { setValue(f.id, input.value); });

        wrapper.append(label, input);
        if (f.hint) {
          const hint = document.createElement("p");
          hint.className = "hint"; hint.textContent = f.hint;
          wrapper.appendChild(hint);
        }
      }
      el.fields.appendChild(wrapper);
    });
  }

  function setValue(fieldId, value) {
    state.values[state.template] = state.values[state.template] || {};
    state.values[state.template][fieldId] = value;
    update();
  }

  function chooseTemplate(id) {
    state.template = id;
    el.template.value = id;
    fillFormatMenu();
    // The first time you open a template, fill it with the example so the preview isn't empty.
    if (!state.values[id]) state.values[id] = sampleValues(TEMPLATE_BY_ID[id]);
    renderFields();
    update();
  }

  // ---------------------------------------------------------------------
  // 5. Extra settings for QR Code and PDF417
  // ---------------------------------------------------------------------
  function renderExtraOptions(fmt) {
    el.extra.innerHTML = "";
    el.extra.hidden = !fmt.opts;

    if (fmt.opts === "qr") {
      el.extra.innerHTML =
        '<span class="lbl" id="ec-lbl">QR error correction</span>' +
        '<div class="seg" id="qr-ec" role="group" aria-labelledby="ec-lbl">' +
        ["L", "M", "Q", "H"].map(function (v) {
          return '<button type="button" data-v="' + v + '" aria-pressed="' + (v === state.qrEc) + '">' + v + "</button>";
        }).join("") +
        '</div><p class="hint">How much of the code can be damaged and still scan: L 7%, M 15%, Q 25%, H 30%.</p>';
      wireToggleGroup($("qr-ec"), function (v) { state.qrEc = v; update(); });
    }

    if (fmt.opts === "pdf417") {
      el.extra.innerHTML =
        '<div class="row">' +
        '<div class="field"><label for="pdf-cols">PDF417 columns</label>' +
        '<input type="number" id="pdf-cols" min="0" max="30" value="' + state.pdfCols + '"><p class="hint">0 = automatic</p></div>' +
        '<div class="field"><label for="pdf-ec">Error level</label>' +
        '<input type="number" id="pdf-ec" min="0" max="8" value="' + state.pdfEc + '"><p class="hint">0 to 8</p></div>' +
        "</div>";
      $("pdf-cols").addEventListener("input", function (e) { state.pdfCols = clampInt(e.target.value, 0, 30); update(); });
      $("pdf-ec").addEventListener("input", function (e) { state.pdfEc = clampInt(e.target.value, 0, 8); update(); });
    }
  }

  function clampInt(v, lo, hi) {
    v = parseInt(v, 10);
    return isNaN(v) ? lo : Math.max(lo, Math.min(hi, v));
  }

  // Makes a row of buttons behave like "pick one" (used for rotation and QR level).
  function wireToggleGroup(group, onPick) {
    group.addEventListener("click", function (e) {
      const btn = e.target.closest("button[data-v]");
      if (!btn) return;
      group.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", String(b === btn)); });
      onPick(btn.dataset.v);
    });
  }
  wireToggleGroup(el.rotate, function (v) { state.rotate = v; update(); });

  // ---------------------------------------------------------------------
  // 6. Turning settings into bwip-js options
  //    (full option list: https://github.com/metafloor/bwip-js#browser-usage)
  // ---------------------------------------------------------------------
  function barcodeOptions(text) {
    const fmt = FORMAT_BY_ID[el.format.value];
    const opts = {
      bcid: fmt.id,                 // which barcode type
      text: text,                   // the data to encode
      scale: Number(el.scale.value),
      rotate: state.rotate,
      paddingwidth: Number(el.padding.value),
      paddingheight: Number(el.padding.value),
      barcolor: el.fg.value.slice(1),          // "#000000" -> "000000"
      backgroundcolor: el.bgc.value.slice(1)
    };
    if (fmt.dim === 1) {
      opts.height = Number(el.height.value);   // in millimetres
      if (el.showtext.checked && !fmt.noText) {
        opts.includetext = true;
        opts.textxalign = "center";
      }
    }
    if (fmt.opts === "qr") opts.eclevel = state.qrEc;
    if (fmt.opts === "pdf417") {
      if (state.pdfCols > 0) opts.columns = state.pdfCols;
      opts.eclevel = state.pdfEc;
    }
    return opts;
  }

  // bwip-js errors look like "bwipp.ean13badLength: ..." — this keeps the readable part.
  function friendlyError(err) {
    let msg = String(err && err.message ? err.message : err);
    msg = msg.replace(/^bwipp\.\w+#?\d*:\s*/i, "").replace(/^Error:\s*/i, "");
    return msg.charAt(0).toUpperCase() + msg.slice(1);
  }

  // ---------------------------------------------------------------------
  // 7. Drawing a single barcode
  // ---------------------------------------------------------------------
  let current = null; // the last barcode drawn successfully, used by the download buttons

  function renderSingle() {
    const tpl = TEMPLATE_BY_ID[state.template];
    const fmt = FORMAT_BY_ID[el.format.value];
    el.status.className = "status";
    el.status.textContent = "";

    let text;
    try {
      text = tpl.build(state.values[tpl.id] || {});
    } catch (err) {
      return showProblem(err.message);
    }
    el.encoded.textContent = text;

    try {
      const opts = barcodeOptions(text);
      bwipjs.toCanvas(el.canvas, opts);   // <- the library draws the barcode here
      el.canvas.hidden = false;
      current = { opts: opts, fmt: fmt, text: text };
      setDownloadButtons(true);
      el.meta.innerHTML =
        "<span><b>" + fmt.name + '</b><span class="tag">' + fmt.dim + "D</span></span>" +
        "<span>" + el.canvas.width + " × " + el.canvas.height + " px</span>" +
        "<span>" + new Blob([text]).size + " bytes of data</span>";
    } catch (err) {
      showProblem(friendlyError(err) + ". Check the data against the hint under Barcode type.");
    }
  }

  function showProblem(message) {
    current = null;
    setDownloadButtons(false);
    el.canvas.hidden = true;
    el.meta.innerHTML = "";
    el.status.className = "status err";
    el.status.textContent = message;
  }

  function setDownloadButtons(on) {
    [el.dlPng, el.dlSvg, el.copySvg].forEach(function (b) { b.disabled = !on; });
  }

  // ---------------------------------------------------------------------
  // 8. Saving files
  // ---------------------------------------------------------------------
  // Makes a safe file name from the data, e.g. "SKU-10021" -> "SKU-10021"
  function safeName(s) {
    return (s || "barcode").replace(/[^A-Za-z0-9._-]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40) || "barcode";
  }

  // Browsers save a file when you "click" a link that has a download name.
  function triggerDownload(href, filename) {
    const a = document.createElement("a");
    a.href = href;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
  }

  function downloadCanvas(canvas, baseName) {
    canvas.toBlob(function (blob) {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      triggerDownload(url, baseName + ".png");
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
    }, "image/png");
  }

  function downloadText(text, filename, type) {
    const url = URL.createObjectURL(new Blob([text], { type: type }));
    triggerDownload(url, filename);
    setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
  }

  function currentFileName() {
    return state.template + "_" + current.fmt.id + "_" + safeName(current.text.split("\n")[0]);
  }

  el.dlPng.addEventListener("click", function () {
    if (current) downloadCanvas(el.canvas, currentFileName());
  });

  el.dlSvg.addEventListener("click", function () {
    if (!current) return;
    // SVG is a vector format: it stays sharp at any size, which printers prefer.
    downloadText(bwipjs.toSVG(current.opts), currentFileName() + ".svg", "image/svg+xml");
  });

  el.copySvg.addEventListener("click", function () {
    if (!current) return;
    const svg = bwipjs.toSVG(current.opts);
    const done = function () { el.status.className = "status ok"; el.status.textContent = "SVG code copied."; };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(svg).then(done, function () { oldStyleCopy(svg, done); });
    } else {
      oldStyleCopy(svg, done);
    }
  });

  // Fallback for browsers that don't allow navigator.clipboard (e.g. some file:// pages).
  function oldStyleCopy(text, done) {
    const ta = document.createElement("textarea");
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand("copy"); done(); } catch (e) { /* ignore */ }
    ta.remove();
  }

  // ---------------------------------------------------------------------
  // 9. Batch mode: one barcode per line
  // ---------------------------------------------------------------------
  let batchItems = [];

  function renderBatch() {
    const fmt = FORMAT_BY_ID[el.format.value];
    const lines = el.batch.value.split(/\r?\n/)
      .map(function (s) { return s.trim(); })
      .filter(Boolean)
      .slice(0, 200);

    el.batchGrid.innerHTML = "";
    batchItems = [];

    if (!lines.length) {
      el.batchGrid.innerHTML = '<div class="empty">Add one value per line on the left to make a barcode for each.</div>';
      el.batchMeta.textContent = "";
      el.batchDlAll.disabled = true;
      return;
    }

    let made = 0;
    lines.forEach(function (line, i) {
      const card = document.createElement("div");
      card.className = "batch-item";
      const thumb = document.createElement("div");
      thumb.className = "thumb";
      const label = document.createElement("div");
      label.className = "data";
      label.textContent = line;
      card.append(thumb, label);

      try {
        const canvas = document.createElement("canvas");
        bwipjs.toCanvas(canvas, barcodeOptions(line));
        thumb.appendChild(canvas);
        const baseName = String(i + 1).padStart(3, "0") + "_" + fmt.id + "_" + safeName(line);
        const button = document.createElement("button");
        button.type = "button";
        button.className = "btn";
        button.textContent = "Download PNG";
        button.addEventListener("click", function () { downloadCanvas(canvas, baseName); });
        card.appendChild(button);
        batchItems.push({ canvas: canvas, baseName: baseName });
        made++;
      } catch (err) {
        const problem = document.createElement("div");
        problem.className = "err";
        problem.textContent = friendlyError(err);
        thumb.appendChild(problem);
      }
      el.batchGrid.appendChild(card);
    });

    el.batchMeta.textContent = made + " of " + lines.length + " made · " + fmt.name;
    el.batchDlAll.disabled = made === 0;
  }

  el.batchDlAll.addEventListener("click", async function () {
    // A short pause between files stops the browser from blocking them.
    for (const item of batchItems) {
      downloadCanvas(item.canvas, item.baseName);
      await new Promise(function (r) { setTimeout(r, 250); });
    }
  });

  // ---------------------------------------------------------------------
  // 10. Switching modes and reacting to changes
  // ---------------------------------------------------------------------
  function setMode(mode) {
    state.mode = mode;
    const batch = mode === "batch";
    el.tabSingle.setAttribute("aria-selected", String(!batch));
    el.tabBatch.setAttribute("aria-selected", String(batch));
    el.singleView.hidden = batch;
    el.batchView.hidden = !batch;
    el.templateStep.hidden = batch;
    el.fieldsStep.hidden = batch;
    el.batchStep.hidden = !batch;
    fillFormatMenu();
    update();
  }

  // update() is called on every change. The short timer waits until you
  // pause typing for a moment, so the barcode isn't redrawn on every key.
  let timer = null;
  function update() {
    el.scaleOut.textContent = el.scale.value + "×";
    el.heightOut.textContent = el.height.value + " mm";
    el.paddingOut.textContent = el.padding.value + " px";
    if (typeof bwipjs === "undefined") return;
    clearTimeout(timer);
    timer = setTimeout(function () {
      if (state.mode === "batch") renderBatch(); else renderSingle();
      saveSettings();
    }, 80);
  }

  el.template.addEventListener("change", function () { chooseTemplate(el.template.value); });

  el.format.addEventListener("change", function () {
    applyFormatUI();
    // In free-text mode, swap in an example that suits the new type
    // if the box still holds another type's example.
    if (state.template === "text") {
      const v = state.values.text || {};
      const isExample = !v.text || FORMATS.some(function (g) {
        return g.items.some(function (f) { return f.sample === v.text; });
      });
      if (isExample) { state.values.text = sampleValues(TEMPLATE_BY_ID.text); renderFields(); }
    }
    update();
  });

  el.sampleBtn.addEventListener("click", function () {
    state.values[state.template] = sampleValues(TEMPLATE_BY_ID[state.template]);
    renderFields();
    update();
  });

  el.clearBtn.addEventListener("click", function () {
    state.values[state.template] = {};
    renderFields();
    update();
  });

  ["batch", "scale", "height", "padding", "fg", "bgc"].forEach(function (k) {
    el[k].addEventListener("input", update);
  });
  el.showtext.addEventListener("change", update);
  el.tabSingle.addEventListener("click", function () { setMode("single"); });
  el.tabBatch.addEventListener("click", function () { setMode("batch"); });
  $("settings").addEventListener("submit", function (e) { e.preventDefault(); });

  // ---------------------------------------------------------------------
  // 11. Start-up
  // ---------------------------------------------------------------------
  const saved = loadSettings();
  if (!saved) el.batch.value = "SKU-10021\nSKU-10022\nSKU-10023\nSKU-10024";

  el.rotate.querySelectorAll("button").forEach(function (b) {
    b.setAttribute("aria-pressed", String(b.dataset.v === state.rotate));
  });

  if (typeof bwipjs === "undefined") {
    el.loading.textContent = "Couldn't load the barcode engine. Check your internet connection, " +
      "or put bwip-js-min.js in the js folder (see the README).";
    el.loading.classList.add("failed");
    return;
  }
  el.loading.remove();

  el.template.value = state.template;
  fillFormatMenu();
  if (saved && FORMAT_BY_ID[saved.format]) {
    el.format.value = saved.format;
    if (el.format.value !== saved.format) fillFormatMenu(); // saved type not allowed any more
    applyFormatUI();
  }
  if (!state.values[state.template]) state.values[state.template] = sampleValues(TEMPLATE_BY_ID[state.template]);
  renderFields();
  setMode(state.mode);
})();
