// Wird in die Seite eingespritzt: Layout- und Umbruchprüfungen über alle (auch verschachtelte) Shadow-DOMs.
// Optional `rootSelector`: nur dieses Element (samt Shadow-DOM) prüfen – in echter HA nur das Panel, nicht HAs eigene Oberfläche.
window.__layoutCheck = function (rootSelector, opts = {}) {
  // opts.cjk: Chinesisch – Zeilen dürfen zwischen beliebigen Zeichen umbrechen, nur Satzzeichen-Regeln gelten
  const cjk = !!opts.cjk;
  const vw = window.innerWidth;
  const all = [];
  const walk = (root) => {
    for (const el of root.querySelectorAll("*")) {
      all.push(el);
      if (el.shadowRoot) walk(el.shadowRoot);
    }
  };
  const start = rootSelector ? window.__deepAll(rootSelector)[0] : null;
  if (start) {
    all.push(start);
    walk(start.shadowRoot || start);
  } else walk(document);
  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return false;
    const cs = getComputedStyle(el);
    if (cs.visibility === "hidden" || cs.display === "none") return false;
    if (el.classList.contains("sr") || el.closest(".sr")) return false;
    // Inhalt zugeklappter <details> (außer der summary) ist unsichtbar, hat in Chromium aber trotzdem Maße
    for (let n = el, prev = null; n; prev = n, n = n.assignedSlot || n.parentElement || (n.getRootNode() instanceof ShadowRoot ? n.getRootNode().host : null)) {
      if (n.localName === "details" && !n.open && !(prev && prev.localName === "summary")) return false;
    }
    return el.getClientRects().length > 0;
  };
  const desc = (el) => {
    const id = el.id ? `#${el.id}` : "";
    const cls = el.classList.length ? "." + [...el.classList].slice(0, 2).join(".") : "";
    const text = (el.textContent || "").trim().replace(/\s+/g, " ").slice(0, 40);
    return `${el.localName}${id}${cls} "${text}"`;
  };
  const out = { overflow: [], clipped: [], tap: [], btnLines: [], breaks: [], overlap: [] };

  // 1) nichts jenseits des Viewports, nichts abgeschnitten
  for (const el of all) {
    if (!visible(el)) continue;
    const r = el.getBoundingClientRect();
    if (el.localName === "ds-tour" || el.localName === "dialog" || el.localName === "svg" || el.localName === "path") continue;
    if (r.right > vw + 1 || r.left < -1) out.overflow.push(`${desc(el)} [${Math.round(r.left)}..${Math.round(r.right)}] > ${vw}`);
    const cs = getComputedStyle(el);
    if (!el.matches("input, select, textarea, ds-sheet") && (cs.overflowX === "hidden" || cs.overflowX === "clip") && el.scrollWidth > el.clientWidth + 1 && el.clientWidth > 0)
      out.clipped.push(`${desc(el)} scroll ${el.scrollWidth} > ${el.clientWidth}`);
  }
  const root = document.scrollingElement;
  if (root && root.scrollWidth > vw + 1) out.overflow.push(`document scrollWidth ${root.scrollWidth} > ${vw}`);

  // 2) Tippziele ≥ 48 px
  const interactive = all.filter((el) => el.matches("button, a[href], select, input:not([type=hidden]), summary, [role=button]") && visible(el));
  for (const el of interactive) {
    let target = el;
    if (el.matches("input[type=checkbox], input[type=radio]")) target = el.closest("label") || el.parentElement || el;
    const r = target.getBoundingClientRect();
    if (Math.min(r.width, r.height) < 47.5) out.tap.push(`${desc(el)} ${Math.round(r.width)}×${Math.round(r.height)}`);
  }

  // 3) Knopftexte höchstens 2 Zeilen
  const linesOf = (node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    const tops = new Set();
    for (const rect of range.getClientRects()) if (rect.width > 0 && rect.height > 4 && rect.height < 60) tops.add(Math.round(rect.top / 4));
    return tops.size;
  };
  for (const el of all) {
    if (!el.matches(".btn, .chip, nav button") || !visible(el)) continue;
    const textNodes = [...el.childNodes].filter((n) => n.nodeType === 3 && n.textContent.trim());
    let max = 0;
    for (const n of textNodes) max = Math.max(max, linesOf(n));
    for (const c of el.querySelectorAll("span, b")) if (visible(c)) for (const n of c.childNodes) if (n.nodeType === 3 && n.textContent.trim()) max = Math.max(max, linesOf(n));
    if (max > 2) out.btnLines.push(`${desc(el)} ${max} Zeilen`);
  }

  // 4) ungewöhnliche Zeilenumbrüche
  const UNIT = /^(min|h|s|Uhr|%|°|km|W|kWh)(\b|$)/;
  const textNodes = [];
  for (const el of all) {
    if (!visible(el) || el.matches("script, style, option, textarea")) continue;
    for (const n of el.childNodes) if (n.nodeType === 3 && n.textContent.trim().length >= 6) textNodes.push([el, n]);
  }
  for (const [el, node] of textNodes) {
    const range = document.createRange();
    range.selectNodeContents(node);
    const tops = new Set();
    for (const rect of range.getClientRects()) if (rect.width > 0 && rect.height > 4) tops.add(Math.round(rect.top / 4));
    if (tops.size < 2) continue;
    const text = node.textContent;
    const lines = [];
    let current = null;
    let lastTop = null;
    for (let i = 0; i < text.length; i++) {
      if (/\s/.test(text[i])) { if (current) current.text += text[i]; continue; }
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const rect = range.getClientRects()[0];
      if (!rect) continue;
      const mid = Math.round((rect.top + rect.height / 2) / 4);
      if (lastTop === null || Math.abs(mid - lastTop) > 1) {
        current = { text: "", start: i };
        lines.push(current);
        lastTop = mid;
      }
      current.text += text[i];
    }
    if (lines.length < 2) continue;
    const label = `${desc(el)}`;
    const last = lines[lines.length - 1].text.trim();
    // CJK (CLREQ): nur ein einzelnes Zeichen allein in der letzten Zeile ist ein Fehler, Satzzeichen zählen nicht mit
    const orphan = cjk ? last.replace(/[\p{P}\s]/gu, "").length <= 1 : !/\s/.test(last) && last.length <= 3;
    if (orphan && lines.length >= 2) out.breaks.push(`Restwort allein: "${last}" in ${label}`);
    for (let k = 0; k < lines.length - 1; k++) {
      const a = lines[k].text.trimEnd();
      const b = lines[k + 1].text.trimStart();
      const bStart = lines[k + 1].start;
      const glued = !/\s/.test(text[bStart - 1] || " ") && !/\s/.test(text[bStart] || " ");
      if (glued && !/[-­/._:,;]$/.test(a)) {
        const m = text.slice(0, bStart).match(/[^\s]*$/)[0] + text.slice(bStart).match(/^[^\s]*/)[0];
        if (!cjk && m.length <= 16 && /^[\p{L}]+$/u.test(m)) out.breaks.push(`Wort getrennt: "${m}" in ${label}`);
      }
      if (/\d$/.test(a) && UNIT.test(b)) out.breaks.push(`Zahl/Einheit getrennt: "${a.slice(-8)}|${b.slice(0, 8)}" in ${label}`);
      if (/\d{1,2}:$/.test(a) || /^:\d/.test(b)) out.breaks.push(`Uhrzeit getrennt: "${a.slice(-6)}|${b.slice(0, 6)}" in ${label}`);
      if (/[+−-]$/.test(a) && /^\d/.test(b)) out.breaks.push(`Vorzeichen/Zahl getrennt: "${a.slice(-6)}|${b.slice(0, 6)}" in ${label}`);
      if (/^[.,;:!?)。，、…%]/.test(b)) out.breaks.push(`Zeilenanfang mit Satzzeichen: "${b.slice(0, 8)}" in ${label}`);
      if (/^[·•–—]\s/.test(b + " ") && b.length <= 1) out.breaks.push(`Symbol am Zeilenanfang: "${b.slice(0, 8)}" in ${label}`);
    }
  }

  // 5) keine Überlappung bedienbarer Elemente – nur innerhalb desselben Kontexts (Blatt, Kopf, Leiste, scrollender Inhalt);
  //    schwebende Elemente (feste Knöpfe) liegen absichtlich über dem Inhalt, dafür hat die Seite Abstand am Ende.
  // Flacher Baum (zugewiesene Slots zuerst), damit eingeschobene Inhalte zum Dialog zählen.
  const parentOf = (n) => n.assignedSlot || n.parentElement || (n.getRootNode() instanceof ShadowRoot ? n.getRootNode().host : null);
  // Jedes Blatt ist ein eigener Kontext: gestapelte Blätter (Blatt über Blatt) überdecken sich absichtlich.
  const dialogIds = new Map();
  const dialogId = (d) => {
    if (!dialogIds.has(d)) dialogIds.set(d, dialogIds.size);
    return `dialog:${dialogIds.get(d)}`;
  };
  const contextOf = (el) => {
    // Modale Ebenen zuerst: ein <header> im Blatt gehört zum Dialog, nicht zur Kopfzeile des Panels.
    for (let n = el; n; n = parentOf(n)) {
      if (n.localName === "dialog") return dialogId(n);
      if (n.localName === "ds-tour") return "tour";
    }
    for (let n = el; n; n = parentOf(n)) {
      if (n.localName === "dialog") return "dialog";
      if (n.localName === "ds-tour") return "tour";
      // Klebt deckend am unteren Rand, der Editor scrollt absichtlich darunter durch (Erreichbarkeit: run.mjs, 2e)
      if (n.classList.contains("savebar")) return "savebar";
      if (n.localName === "main") return "main";
      if (n.localName === "header") return "header";
      if (n.localName === "nav") return "nav";
      if (getComputedStyle(n).position === "fixed") return `fixed:${n.localName}.${n.className}`;
    }
    return "doc";
  };
  // Sichtbarer Teil: Rechteck geschnitten mit allen scrollenden/abschneidenden Vorfahren (weggescrollte Teile zählen nicht).
  const clipRect = (el) => {
    const r = el.getBoundingClientRect();
    let box = { left: r.left, top: r.top, right: r.right, bottom: r.bottom };
    for (let n = parentOf(el); n && n.nodeType === 1; n = parentOf(n)) {
      const cs = getComputedStyle(n);
      if (cs.overflowY === "visible" && cs.overflowX === "visible") continue;
      const p = n.getBoundingClientRect();
      box = { left: Math.max(box.left, p.left), top: Math.max(box.top, p.top), right: Math.min(box.right, p.right), bottom: Math.min(box.bottom, p.bottom) };
    }
    return box;
  };
  const hasDialog = interactive.some((e) => contextOf(e).startsWith("dialog"));
  const scoped = interactive.filter((e) => (hasDialog ? contextOf(e).startsWith("dialog") : !contextOf(e).startsWith("fixed")));
  for (let i = 0; i < scoped.length; i++) {
    const a = scoped[i];
    const ra = clipRect(a);
    if (ra.right - ra.left <= 4 || ra.bottom - ra.top <= 4) continue; // ganz weggescrollt
    for (let j = i + 1; j < scoped.length; j++) {
      const b = scoped[j];
      if (contextOf(a) !== contextOf(b)) continue;
      if (a.contains(b) || b.contains(a)) continue;
      const lab = (x) => x.closest("label");
      if (lab(a) && lab(a) === lab(b)) continue;
      const rb = clipRect(b);
      if (rb.right - rb.left <= 4 || rb.bottom - rb.top <= 4) continue;
      const w = Math.min(ra.right, rb.right) - Math.max(ra.left, rb.left);
      const h = Math.min(ra.bottom, rb.bottom) - Math.max(ra.top, rb.top);
      if (w > 4 && h > 4) out.overlap.push(`${desc(a)} ⟂ ${desc(b)}`);
    }
  }
  out.counts = { elements: all.length, interactive: interactive.length, textNodes: textNodes.length };
  return out;
};

window.__deepAll = function (selector) {
  const out = [];
  const walk = (root) => {
    for (const el of root.querySelectorAll("*")) {
      if (el.matches(selector)) out.push(el);
      if (el.shadowRoot) walk(el.shadowRoot);
    }
  };
  walk(document);
  return out;
};

// Sichtbarer Text eines Elements samt Shadow-DOM und zugewiesener Slot-Inhalte.
window.__deepText = function (el) {
  const parts = [];
  const visit = (node) => {
    if (node.nodeType === 3) return void parts.push(node.textContent);
    if (node.nodeType !== 1 && node.nodeType !== 11) return;
    if (node.nodeType === 1 && (node.localName === "style" || node.localName === "script")) return;
    if (node.nodeType === 1 && node.localName === "slot") {
      const assigned = node.assignedNodes({ flatten: true });
      return void (assigned.length ? assigned.forEach(visit) : [...node.childNodes].forEach(visit));
    }
    if (node.nodeType === 1 && node.shadowRoot) return void [...node.shadowRoot.childNodes].forEach(visit);
    [...node.childNodes].forEach(visit);
  };
  visit(el);
  return parts.join(" ").replace(/\s+/g, " ").trim();
};
