/*
  app.js — behaviour.

  Builds the form from the selected template, validates it, draws the barcode
  with bwip-js, and handles the downloads, batch mode and confirmation dialog.
*/
(function () {
  "use strict";

  const $ = id => document.getElementById(id);

  const el = {
    tabSingle: $("tab-single"), tabBatch: $("tab-batch"),
    template: $("template"), templateDesc: $("template-desc"),
    fieldsStep: $("fields-step"), fields: $("fields"),
    sampleBtn: $("sample-btn"), clearBtn: $("clear-btn"),
    batchStep: $("batch-step"), batchData: $("batch-data"),
    format: $("format"), formatHint: $("format-hint"),
    look: $("look"),
    scale: $("scale"), scaleOut: $("scale-out"),
    height: $("height"), heightOut: $("height-out"), heightField: $("height-field"),
    padding: $("padding"), paddingOut: $("padding-out"),
    fg: $("fg"), bgc: $("bgc"), rotate: $("rotate"),
    showtext: $("showtext"), textField: $("text-field"),
    extraOpts: $("extra-opts"),
    singleView: $("single-view"), batchView: $("batch-view"),
    canvas: $("canvas"), loading: $("loading"), status: $("status"),
    meta: $("meta"), lamp: $("lamp"), encoded: $("encoded"),
    dlPng: $("dl-png"), dlSvg: $("dl-svg"), copySvg: $("copy-svg"),
    batchDlAll: $("batch-dl-all"), batchMeta: $("batch-meta"), batchGrid: $("batch-grid"),
    confirm: $("confirm"), confirmYes: $("confirm-yes"), confirmNo: $("confirm-no")
  };

  const state = {
    mode: "single",
    template: BARCODE_TEMPLATES[0],
    format: BARCODE_FORMATS[0],
    rotate: "N",
    eclevel: "M",
    columns: 4,
    svg: "",
    ready: false,
    batch: []
  };

  let drawTimer = null;
  let pending = null;

  /* ---------- build the two dropdowns ---------- */

  BARCODE_TEMPLATES.forEach(t => el.template.add(new Option(t.label, t.id)));
  BARCODE_FORMATS.forEach(f => el.format.add(new Option(f.label, f.bcid)));

  /* ---------- template fields ---------- */

  function renderFields() {
    const t = state.template;
    el.fields.textContent = "";
    el.templateDesc.textContent = t.desc || "";

    t.fields.forEach(f => {
      const wrap = document.createElement("div");
      wrap.className = "field" + (f.full ? " full" : "");

      if (f.type === "check") {
        const lab = document.createElement("label");
        lab.className = "check";
        const box = document.createElement("input");
        box.type = "checkbox";
        box.name = f.name;
        lab.append(box, document.createTextNode(" " + f.label));
        wrap.append(lab);
      } else {
        const lab = document.createElement("label");
        lab.htmlFor = "f-" + f.name;
        lab.textContent = f.label;
        if (f.required) {
          const req = document.createElement("span");
          req.className = "req";
          req.textContent = "*";
          lab.append(req);
        }
        wrap.append(lab);

        let input;
        if (f.type === "textarea") {
          input = document.createElement("textarea");
          input.rows = 3;
        } else if (f.type === "select") {
          input = document.createElement("select");
          (f.options || []).forEach(([val, text]) => input.add(new Option(text, val)));
        } else {
          input = document.createElement("input");
          input.type = f.type === "number" ? "text" : f.type;
          if (f.type === "date") input.type = "date";
        }
        input.id = "f-" + f.name;
        input.name = f.name;
        if (f.sample) input.dataset.sample = f.sample;
        wrap.append(input);

        if (f.msg) {
          const hint = document.createElement("p");
          hint.className = "hint";
          hint.textContent = f.msg;
          wrap.append(hint);
        }
      }

      el.fields.append(wrap);
    });

    el.fields.addEventListener("input", scheduleDraw);
    el.fields.addEventListener("change", scheduleDraw);
    scheduleDraw();
  }

  function readValues() {
    const v = {};
    el.fields.querySelectorAll("[name]").forEach(n => {
      v[n.name] = n.type === "checkbox" ? n.checked : n.value;
    });
    return v;
  }

  function validate() {
    let ok = true;
    state.template.fields.forEach(f => {
      const node = el.fields.querySelector(`[name="${f.name}"]`);
      if (!node) return;
      const raw = node.type === "checkbox" ? node.checked : node.value.trim();
      let bad = f.required && !raw;
      if (!bad && f.pattern && raw) bad = !new RegExp(f.pattern).test(raw);
      node.classList.toggle("invalid", bad);
      if (bad) ok = false;
    });
    return ok;
  }

  function buildData() {
    if (!validate()) return "";
    try {
      return state.template.build(readValues());
    } catch (e) {
      return "";
    }
  }

  /* ---------- format selection and extras ---------- */

  function applyFormat(bcid) {
    const f = BARCODE_FORMATS.find(x => x.bcid === bcid) || BARCODE_FORMATS[0];
    state.format = f;
    el.formatHint.textContent = f.hint;
    el.heightField.hidden = f.twod;
    el.textField.hidden = f.twod;
    buildExtras(f.extras);
    scheduleDraw();
  }

  function buildExtras(kind) {
    el.extraOpts.textContent = "";
    el.extraOpts.hidden = !kind;
    if (!kind) return;

    if (kind === "qr") {
      el.extraOpts.append(segRow("Error correction", ["L", "M", "Q", "H"],
        () => state.eclevel, v => { state.eclevel = v; scheduleDraw(); }));
    }

    if (kind === "pdf417") {
      const lab = document.createElement("label");
      lab.textContent = "Columns";
      const num = document.createElement("input");
      num.type = "number";
      num.min = "1";
      num.max = "30";
      num.value = state.columns;
      num.addEventListener("input", () => {
        state.columns = Math.min(30, Math.max(1, Number(num.value) || 1));
        scheduleDraw();
      });
      el.extraOpts.append(lab, num);
      el.extraOpts.append(segRow("Error correction", ["0", "2", "4", "6", "8"],
        () => String(state.columnsEcc ?? 2), v => { state.columnsEcc = v; scheduleDraw(); }));
    }
  }

  function segRow(title, values, get, set) {
    const wrap = document.createElement("div");
    const lab = document.createElement("span");
    lab.className = "lbl";
    lab.textContent = title;
    const seg = document.createElement("div");
    seg.className = "seg";
    values.forEach(v => {
      const b = document.createElement("button");
      b.type = "button";
      b.textContent = v;
      b.setAttribute("aria-pressed", String(get() === v));
      b.addEventListener("click", () => {
        seg.querySelectorAll("button").forEach(o => o.setAttribute("aria-pressed", String(o === b)));
        set(v);
      });
      seg.append(b);
    });
    wrap.append(lab, seg);
    return wrap;
  }

  /* ---------- drawing ---------- */

  function scheduleDraw() {
    clearTimeout(drawTimer);
    drawTimer = setTimeout(draw, 220);
  }

  function options(text) {
    const o = {
      bcid: state.format.bcid,
      text: text,
      scale: Number(el.scale.value),
      paddingwidth: Number(el.padding.value),
      paddingheight: Number(el.padding.value),
      rotate: state.rotate,
      backgroundcolor: el.bgc.value.replace("#", "")
    };
    if (!state.format.twod) {
      o.height = Number(el.height.value);
      o.includetext = el.showtext.checked;
      o.textxalign = "center";
    }
    if (state.format.extras === "qr") o.eclevel = state.eclevel;
    if (state.format.extras === "pdf417") {
      o.columns = state.columns;
      o.eclevel = Number(state.columnsEcc ?? 2);
    }
    return o;
  }

  function draw() {
    if (state.mode !== "single") return;
    if (typeof bwipjs === "undefined") {
      el.loading.hidden = false;
      el.loading.textContent = "Barcode engine not loaded. Check js/bwip-js-min.js.";
      el.loading.classList.add("failed");
      return;
    }

    const text = buildData();
    setReady(false);

    if (!text) {
      el.canvas.hidden = true;
      el.loading.hidden = false;
      el.loading.textContent = "Fill the required fields.";
      el.status.textContent = "";
      el.meta.textContent = "";
      el.encoded.textContent = "";
      setLamp("waiting");
      return;
    }

    try {
      const o = options(text);
      bwipjs.toCanvas(el.canvas, o);
      state.svg = bwipjs.toSVG(o);
      el.canvas.hidden = false;
      el.loading.hidden = true;
      el.status.className = "status ok";
      el.status.textContent = "Drawn.";
      el.encoded.textContent = text;

      el.meta.textContent = "";
      const bits = [
        state.format.label,
        `${el.canvas.width} × ${el.canvas.height} px`,
        `${new TextEncoder().encode(text).length} bytes`
      ];
      bits.forEach(b => {
        const s = document.createElement("span");
        s.textContent = b;
        el.meta.append(s);
      });

      setReady(true);
      setLamp("ready");
    } catch (err) {
      el.canvas.hidden = true;
      el.loading.hidden = false;
      el.loading.textContent = "This data does not fit that barcode type.";
      el.loading.classList.add("failed");
      el.status.className = "status err";
      el.status.textContent = String(err && err.message || err);
      setLamp("error");
    }
  }

  function setReady(v) {
    state.ready = v;
    el.dlPng.disabled = !v;
    el.dlSvg.disabled = !v;
    el.copySvg.disabled = !v;
  }

  function setLamp(text) {
    if (el.lamp) el.lamp.textContent = text;
  }

  /* ---------- downloads ---------- */

  function filename(ext) {
    const stamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
    return `${state.format.bcid}-${stamp}.${ext}`;
  }

  function save(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  }

  function downloadPNG() {
    if (!state.ready) return;
    el.canvas.toBlob(b => b && save(b, filename("png")), "image/png");
  }

  function downloadSVG() {
    if (!state.ready) return;
    save(new Blob([state.svg], { type: "image/svg+xml" }), filename("svg"));
  }

  async function copySVG() {
    if (!state.ready) return;
    try {
      await navigator.clipboard.writeText(state.svg);
      el.status.className = "status ok";
      el.status.textContent = "SVG copied.";
    } catch (e) {
      el.status.className = "status err";
      el.status.textContent = "Clipboard blocked by the browser.";
    }
  }

  /* ---------- confirmation ---------- */

  function confirmThen(fn) {
    pending = fn;
    el.confirm.hidden = false;
    el.confirmYes.focus();
  }

  function closeConfirm() {
    el.confirm.hidden = true;
    pending = null;
  }

  el.confirmYes.addEventListener("click", () => {
    const fn = pending;
    closeConfirm();
    if (fn) fn();
  });
  el.confirmNo.addEventListener("click", closeConfirm);
  el.confirm.addEventListener("click", e => { if (e.target === el.confirm) closeConfirm(); });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && !el.confirm.hidden) closeConfirm();
  });

  /* ---------- batch ---------- */

  function renderBatch() {
    const lines = el.batchData.value.split("\n").map(l => l.trim()).filter(Boolean).slice(0, 200);
    el.batchGrid.textContent = "";
    state.batch = [];

    if (!lines.length) {
      const p = document.createElement("p");
      p.className = "empty";
      p.textContent = "Nothing to draw yet. One line per barcode.";
      el.batchGrid.append(p);
      el.batchMeta.textContent = "";
      return;
    }

    const o = options("");
    o.includetext = true;

    lines.forEach((line, i) => {
      const item = document.createElement("div");
      item.className = "batch-item";
      const thumb = document.createElement("div");
      thumb.className = "thumb";
      const c = document.createElement("canvas");
      const data = document.createElement("p");
      data.className = "data";
      data.textContent = line;

      try {
        bwipjs.toCanvas(c, Object.assign({}, o, { text: line }));
        thumb.append(c);
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "btn";
        btn.textContent = "PNG";
        btn.addEventListener("click", () => {
          c.toBlob(b => b && save(b, `${state.format.bcid}-${i + 1}.png`), "image/png");
        });
        item.append(thumb, data, btn);
        state.batch.push({ line, canvas: c });
      } catch (err) {
        thumb.textContent = "✕";
        const e = document.createElement("p");
        e.className = "err";
        e.textContent = String(err && err.message || err);
        item.append(thumb, data, e);
      }

      el.batchGrid.append(item);
    });

    el.batchMeta.textContent = `${state.batch.length} of ${lines.length} drawn`;
  }

  function downloadBatch() {
    state.batch.forEach((b, i) => {
      setTimeout(() => b.canvas.toBlob(blob => blob && save(blob, `${state.format.bcid}-${i + 1}.png`), "image/png"), i * 120);
    });
  }

  /* ---------- modes ---------- */

  function setMode(mode) {
    state.mode = mode;
    const single = mode === "single";
    el.singleView.hidden = !single;
    el.batchView.hidden = single;
    el.fieldsStep.hidden = !single;
    el.batchStep.hidden = single;
    el.tabSingle.setAttribute("aria-selected", String(single));
    el.tabBatch.setAttribute("aria-selected", String(!single));
    single ? draw() : renderBatch();
  }

  /* ---------- wiring ---------- */

  el.template.addEventListener("change", () => {
    state.template = BARCODE_TEMPLATES.find(t => t.id === el.template.value) || BARCODE_TEMPLATES[0];
    el.format.value = state.template.format;
    applyFormat(state.template.format);
    renderFields();
  });

  el.format.addEventListener("change", () => applyFormat(el.format.value));

  el.sampleBtn.addEventListener("click", () => {
    el.fields.querySelectorAll("[data-sample]").forEach(n => { n.value = n.dataset.sample; });
    scheduleDraw();
  });

  el.clearBtn.addEventListener("click", () => {
    el.fields.querySelectorAll("[name]").forEach(n => {
      if (n.type === "checkbox") n.checked = false;
      else n.value = "";
    });
    scheduleDraw();
  });

  el.scale.addEventListener("input", () => { el.scaleOut.textContent = el.scale.value + "×"; scheduleDraw(); });
  el.height.addEventListener("input", () => { el.heightOut.textContent = el.height.value + " mm"; scheduleDraw(); });
  el.padding.addEventListener("input", () => { el.paddingOut.textContent = el.padding.value + " px"; scheduleDraw(); });
  el.fg.addEventListener("input", scheduleDraw);
  el.bgc.addEventListener("input", scheduleDraw);
  el.showtext.addEventListener("change", scheduleDraw);

  el.rotate.querySelectorAll("button").forEach(b => {
    b.addEventListener("click", () => {
      state.rotate = b.dataset.v;
      el.rotate.querySelectorAll("button").forEach(o => o.setAttribute("aria-pressed", String(o === b)));
      scheduleDraw();
    });
  });

  el.tabSingle.addEventListener("click", () => setMode("single"));
  el.tabBatch.addEventListener("click", () => setMode("batch"));
  el.batchData.addEventListener("input", () => { clearTimeout(drawTimer); drawTimer = setTimeout(renderBatch, 300); });

  el.dlPng.addEventListener("click", () => confirmThen(downloadPNG));
  el.dlSvg.addEventListener("click", () => confirmThen(downloadSVG));
  el.copySvg.addEventListener("click", copySVG);
  el.batchDlAll.addEventListener("click", () => confirmThen(downloadBatch));

  /* ---------- start ---------- */

  el.scaleOut.textContent = el.scale.value + "×";
  el.heightOut.textContent = el.height.value + " mm";
  el.paddingOut.textContent = el.padding.value + " px";

  el.template.value = state.template.id;
  el.format.value = state.template.format;
  applyFormat(state.template.format);
  renderFields();
})();