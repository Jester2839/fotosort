"use strict";
// UI Fotosortu. Veškerá práce běží v Pythonu (fotosort/gui/app.py) přes window.pywebview.api.
// Vzhled a struktura: docs/NAVRH-VZHLEDU.md (moduly Knihovna · Import · Modely v horní liště).

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nf = new Intl.NumberFormat("cs-CZ");
const n = (x) => nf.format(x ?? 0);
function size(b) {
  const u = ["B", "KB", "MB", "GB", "TB"]; let i = 0;
  while (b >= 1024 && i < u.length - 1) { b /= 1024; i++; }
  return `${i < 2 ? Math.round(b) : b.toFixed(1).replace(".", ",")} ${u[i]}`;
}
const plural = (x, one, few, many) => (x === 1 ? one : x >= 2 && x <= 4 ? few : many);
const STRICT = {
  1: ["Mírná", "AI nic nevyhazuje – do _ke_smazani jdou jen technicky špatné fotky."],
  2: ["Vyvážená", "Nejslabších 20 % podle AI jde také do _ke_smazani."],
  3: ["Přísná", "Nejslabších 30 % jde do _ke_smazani, do výběru jen horních 30 %."],
};
const svg = (d, size = 18, extra = "") => `<svg aria-hidden="true" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;
const ICON = {
  logo: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="12" cy="12" r="3.5"/>'),
  back: svg('<path d="M15 18l-6-6 6-6"/>'),
  card: svg('<path d="M6 3h9l4 4v14H6z"/><path d="M10 7v3M13 7v3"/>', 22, 'stroke-width="1.8" style="color:var(--muted);flex:none"'),
  search: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', 14, 'stroke-width="2.2"'),
  more: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>',
  check: svg('<path d="M5 12l5 5L20 7"/>', 12, 'stroke-width="3"'),
};

const S = {
  init: null, screen: "library", filter: "all", query: "",
  scan: null, scanCard: "", scanError: "", cuts: new Set(), names: [], preview: null,
  opts: { sort: true, ai: true, categories: false, strictness: 2 },
  job: null, results: null, update: null, updating: false,
};
const pct0 = (x) => `${Math.round(x * 100)} %`;
const dec = (x) => (x == null ? "–" : x.toFixed(2).replace(".", ","));  // model bez .json metadat nemá AUC

// --- komunikace s Pythonem ------------------------------------------------------------------

async function call(method, ...args) {
  try {
    const r = await window.pywebview.api[method](...args);
    if (r && r.error) { toast(r.error); return null; }
    return r;
  } catch (e) { toast(`Chyba: ${e.message || e}`); return null; }
}
let toastTimer;
function toast(msg, ok = false) {
  const t = $("#toast"); t.textContent = msg; t.className = ok ? "toast ok" : "toast"; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), ok ? 3500 : 8000);
}

// Události z běžící úlohy (Api._emit).
window.fs = {
  event(e) {
    const j = S.job; if (!j) return;
    if (e.type === "stage") { j.stage = e.stage; j.folder = e.folder || j.folder; j.done = 0; j.total = 0; j.name = "";
      if (e.stage === "analyze") j.eventIndex += 1; }
    else if (e.type === "progress") { j.stage = e.stage; j.done = e.done; j.total = e.total; j.name = e.name; }
    else if (e.type === "log") { j.log.push(e); }
    else if (e.type === "done") { S.results = e; S.job = null;
      if (e.train) { S.init.model = e.model; S.init.models = e.models; go("trained"); } else { S.scan = null; go("done"); } return; }
    else if (e.type === "cancelled") { S.job = null; toast("Zrušeno. Nic se nepřesunulo; už zkopírované soubory zůstaly."); goHome(); return; }
    else if (e.type === "error") { j.error = e.msg; }
    if (S.screen === "progress") renderProgress(); else topbar();
  },
};

function go(screen) { S.screen = screen; closeMenu(); window.scrollTo(0, 0); render(); }
async function goHome() { S.init = (await call("init")) || S.init; go("library"); }

// --- horní lišta ----------------------------------------------------------------------------

const MODULE = { library: "library", done: "library", import: "import", models: "models", trained: "models" };
const STAGES = { copy: "Kopírování a ověření", analyze: "Technická kontrola", ai: "AI hodnocení", apply: "Přesun a zápis XMP",
  train: "Embeddingy fotek", fit: "Trénink a ověření" };
const jobPct = (j) => (j.total ? Math.floor((j.done / j.total) * 100) : 0);

function topbar() {
  const ai = S.init?.ai, cards = S.init?.cards || [];
  const mod = S.screen === "progress" ? { import: "import", train: "models" }[S.job?.kind] || "library" : MODULE[S.screen];
  const tab = (id, label, extra = "") => `<button data-act="mod" data-mod="${id}" ${mod === id ? 'aria-current="page"' : ""}>${label}${extra}</button>`;
  const badge = cards.length ? `<span class="badge">${S.scan && S.scanCard === cards[0].path && S.scan.days.length ? n(S.scan.photos) : "karta"}</span>` : "";
  const j = S.job;
  const job = j && S.screen !== "progress"
    ? `<button class="job" data-act="job" role="status">${esc(j.error ? "Úloha skončila chybou" : STAGES[j.stage] || "Úloha")}
        <span class="track"><span style="width:${jobPct(j)}%"></span></span><span class="num" style="color:var(--text)">${j.total ? jobPct(j) + " %" : ""}</span></button>` : "";
  $("#topbar").innerHTML = `
    <span class="brand">${ICON.logo}Fotosort</span>
    <nav class="modules" aria-label="Moduly">${tab("library", "Knihovna")}${tab("import", "Import", badge)}${tab("models", "Modely")}</nav>
    <span class="grow"></span>${job}
    ${S.update?.available ? '<button class="btn link" data-act="mod" data-mod="library">Nová verze</button>' : ""}
    <span class="status" title="${ai ? "Lokální AI připravena" : "AI není nainstalovaná – jen technická kontrola"}"><span class="dot ${ai ? "" : "off"}"></span>${ai ? "AI" : "Bez AI"}</span>`;
}

// --- knihovna -------------------------------------------------------------------------------

function eventInfo(r) {
  const m = /^(\d{4})-(\d{2})-(\d{2})_(.+)$/.exec(r.name);
  const s = r.summary;
  const state = !r.culled ? "none" : s && s.delete ? "review" : "ok";
  return {
    ...r, state,
    title: m ? m[4].replace(/_/g, " ") : r.name,
    date: m ? `${+m[3]}. ${+m[2]}. ${m[1]}` : "",
    short: r.path.split(/[\\/]/).slice(-2).join("\\"),
    status: state === "review" ? `● Zkontroluj ${n(s.delete)} vyřazených` : state === "ok" ? "Roztříděno" : "○ Neroztříděno",
  };
}

function renderLibrary() {
  topbar();
  const { cards, root, rootExists } = S.init;
  const all = S.init.recent.map(eventInfo);
  const count = (f) => all.filter((r) => f === "all" || r.state === f).length;
  const cardHtml = cards.map((c) => `<div class="notice card" role="status">${ICON.card}
      <div class="t"><b style="font-weight:400">Karta ${esc(c.label)}</b><span>Fotky se zkopírují do knihovny, karta zůstane beze změny.</span></div>
      <button class="btn primary" data-act="import" data-card="${esc(c.path)}">Importovat</button></div>`).join("");
  const tabs = [["all", "Vše"], ["review", "Ke kontrole"], ["none", "Neroztříděné"]].map(([f, label]) =>
    `<button role="tab" aria-selected="${S.filter === f}" data-act="filter" data-f="${f}">${label}${f === "all" ? "" : ` ${n(count(f))}`}</button>`).join("");
  $("#screen").innerHTML = `<main>
    ${updateHtml()}
    ${rootExists ? "" : `<div class="notice warn"><div class="t"><b style="font-weight:400">Knihovna <span class="mono">${esc(root)}</span> neexistuje</b><span>Vytvoří se při prvním importu, nebo vyber jinou.</span></div></div>`}
    <div class="toolbar">
      <h1>Knihovna</h1>
      <span class="mono" style="color:var(--hint)">${esc(root)}</span><button class="btn link" data-act="root">Změnit</button>
      <span class="grow"></span>
      <div class="tabs" role="tablist" aria-label="Zobrazit">${tabs}</div>
      <label class="search">${ICON.search}<input type="text" data-search aria-label="Hledat akci" placeholder="Hledat akci" value="${esc(S.query)}"></label>
      <button class="btn" data-act="pick-cull" title="Akce, která v seznamu není: výsledky, vrácení nebo roztřídění">Otevřít složku…</button>
    </div>
    ${cardHtml}
    <div id="lib-rows"></div>
    ${all.length ? `<div class="legend"><span><i class="b-good"></i>★★★ výběr</span><span><i class="b-unsure"></i>★ nejisté / bez hodnocení</span>
      <span><i class="b-delete"></i>ke smazání</span>
      <span style="margin-left:auto">Náhledy fotek přibudou s kontrolou výsledku. ⋯ otevře složky v Průzkumníku.</span></div>` : ""}
  </main>`;
  renderRows();
}

function renderRows() {
  const box = $("#lib-rows"); if (!box) return;
  const all = S.init.recent.map(eventInfo);
  if (!all.length) {
    box.innerHTML = `<div class="empty"><b>Knihovna je zatím prázdná</b>
      <p>Vlož SD kartu, nebo otevři složku s fotkami, kterou už máš na disku.</p>
      <button class="btn" data-act="pick-cull">Otevřít složku…</button></div>`;
    return;
  }
  const q = S.query.trim().toLowerCase();
  const rows = all.filter((r) => (S.filter === "all" || r.state === S.filter) && (!q || r.name.toLowerCase().includes(q) || r.title.toLowerCase().includes(q)));
  box.innerHTML = `<div class="table" role="table" aria-label="Akce">
    <div class="tr head" role="row"><span role="columnheader">Akce</span><span role="columnheader">Focení</span>
      <span role="columnheader">Výsledek třídění</span><span role="columnheader">Stav</span><span role="columnheader" style="text-align:right">Další krok</span></div>
    ${rows.map(rowHtml).join("") || '<p class="hint" style="padding:16px 4px">Žádná akce neodpovídá filtru.</p>'}</div>`;
}

function rowHtml(r) {
  const s = r.summary;
  let split = '<span style="color:var(--disabled)">—</span>';
  if (s && s.total) {
    const rest = s.untouched || s.unsure;
    split = `<span class="split-bar" aria-hidden="true">
        ${s.good ? `<span class="b-good" style="flex:${s.good} 1 0"></span>` : ""}
        ${rest ? `<span class="b-unsure" style="flex:${rest} 1 0"></span>` : ""}
        ${s.delete ? `<span class="b-delete" style="flex:${s.delete} 1 0"></span>` : ""}</span>
      <span class="num" style="font-size:12px;color:var(--muted)">${s.untouched
        ? `${n(s.untouched)} bez hodnocení · ${n(s.delete)} ke smazání`
        : `${n(s.good)} · ${n(s.unsure)} · ${n(s.delete)}`}</span>`;
  }
  return `<div class="tr" role="row">
    <span class="cell" role="cell"><span class="name">${esc(r.title)}</span><span class="path mono">${esc(r.short)}</span></span>
    <span class="cell" role="cell"><span>${esc(r.date)}</span><span class="num" style="color:var(--hint)">${s ? `${n(s.total)} fotek` : ""}</span></span>
    <span class="cell" role="cell" style="gap:6px">${split}</span>
    <span class="cell st-${r.state}" role="cell">${esc(r.status)}</span>
    <span class="act" role="cell">
      ${r.culled ? (r.results ? `<button class="btn" data-act="results" data-path="${esc(r.path)}">Výsledky</button>` : "")
                 : `<button class="btn" data-act="cull" data-path="${esc(r.path)}">Roztřídit</button>`}
      <button class="icon-btn" data-act="menu" data-path="${esc(r.path)}" data-culled="${r.culled ? 1 : ""}" data-delete="${s?.delete ? 1 : ""}"
        aria-label="Další akce: ${esc(r.title)}" aria-haspopup="menu">${ICON.more}</button></span></div>`;
}

function updateHtml() {
  const u = S.update;
  if (!u || !u.available) return "";
  const list = (u.changes || []).map((c) => `<li>${esc(c)}</li>`).join("");
  return `<div class="notice" role="status"><div class="t"><b style="font-weight:600">Je k dispozici nová verze Fotosortu</b>
      <span>${n(u.available)} ${plural(u.available, "změna", "změny", "změn")}. Stáhne se z GitHubu a appka se sama restartuje.</span>
      ${list ? `<ul>${list}</ul>` : ""}
      ${u.blocked ? `<span style="color:var(--warn)">${esc(u.blocked)}</span>` : ""}</div>
    <button class="btn primary" data-act="update" ${u.blocked || S.updating ? "disabled" : ""}>${S.updating ? "Aktualizuji…" : "Aktualizovat a restartovat"}</button></div>`;
}

// Nabídka „⋯“ u řádku akce. Položky jsou obyčejná tlačítka s data-act, obslouží je společný handler.
let menuFrom = null;
function openMenu(btn) {
  closeMenu();
  const p = esc(btn.dataset.path), r = btn.getBoundingClientRect();
  const m = document.createElement("div");
  m.className = "menu"; m.id = "menu"; m.setAttribute("role", "menu");
  m.innerHTML = `<button role="menuitem" data-act="open" data-path="${p}">Otevřít ve Průzkumníku</button>
    ${btn.dataset.delete ? `<button role="menuitem" data-act="open" data-path="${p}\\_ke_smazani">Otevřít _ke_smazani</button>` : ""}
    ${btn.dataset.culled ? `<button role="menuitem" data-act="undo" data-path="${p}">Vrátit třídění…</button>` : ""}`;
  document.body.append(m);
  m.style.top = `${r.bottom + window.scrollY + 4}px`;
  m.style.left = `${Math.max(8, r.right + window.scrollX - m.offsetWidth)}px`;
  menuFrom = btn; btn.setAttribute("aria-expanded", "true");
  m.querySelector("button").focus();
}
function closeMenu(refocus = false) {
  const m = $("#menu"); if (!m) return;
  m.remove(); menuFrom?.removeAttribute("aria-expanded");
  if (refocus) menuFrom?.focus();
  menuFrom = null;
}

// --- import ---------------------------------------------------------------------------------

async function startImport(card) {
  S.scan = null; S.scanCard = card; S.scanError = ""; S.preview = null; go("import");
  const r = await call("scan", card);
  if (!r) { S.scanError = "Kartu se nepodařilo přečíst. Zkontroluj, že je čtečka připojená, a zkus to znovu."; render(); return; }
  S.scan = r; S.cuts = new Set(r.cuts); S.names = [];
  render(); refreshPreview();
}

function renderImport() {
  topbar();
  const sc = S.scan, cards = S.init.cards;
  const page = (inner) => { $("#screen").innerHTML = `<main>${inner}</main>`; };
  if (!sc && !S.scanCard) {
    return page(`<div class="empty"><b>Žádná karta</b><p>Vlož SD kartu do čtečky. Poznám ji podle složky DCIM a import se nabídne sám.</p>
      ${cards.length ? `<button class="btn primary" data-act="import" data-card="${esc(cards[0].path)}">Načíst kartu ${esc(cards[0].label)}</button>` : ""}</div>`);
  }
  if (!sc) {
    return page(S.scanError
      ? `<div class="notice bad" role="alert"><div class="t"><b style="font-weight:600">Kartu se nepodařilo přečíst</b><span>${esc(S.scanError)}</span></div>
          <button class="btn" data-act="import" data-card="${esc(S.scanCard)}">Zkusit znovu</button></div>`
      : `<div class="loading"><span class="spinner"></span>Čtu data fotek z karty…</div>`);
  }
  if (!sc.days.length) {
    return page(`<div class="empty"><b>Všechno z karty už je v knihovně</b>
      <p>Na kartě je ${n(sc.total)} snímků a všechny už jsou importované. Není co dělat.</p>
      <button class="btn" data-act="mod" data-mod="library">Zpět do knihovny</button></div>`);
  }
  const peak = Math.max(...sc.days.map((d) => d.count));
  const days = sc.days.map((d, i) => `
    ${i > 0 ? `<button class="cut" data-act="cut" data-i="${i}" aria-pressed="${S.cuts.has(i)}"
        aria-label="${S.cuts.has(i) ? "Tady začíná nová akce, kliknutím zrušíš" : "Rozdělit tady na novou akci"}"
        title="${S.cuts.has(i) ? "Nová akce · kliknutím zrušíš" : "Rozdělit tady"}"><span></span></button>` : ""}
    <div class="daycol"><div class="lbl"><span>${esc(d.label)}</span><span class="num" style="color:var(--hint)">${n(d.count)}</span></div>
      <div class="vol" aria-hidden="true"><span style="height:${Math.max(4, (d.count / peak) * 100)}%"></span></div></div>`).join("");
  $("#screen").innerHTML = `<div class="split">
    <main>
      <header class="stack" style="gap:4px"><h1>Karta ${esc(sc.label)}</h1>
        <p style="font-size:13px;color:var(--muted)">${n(sc.photos)} nových fotek${sc.pairs ? ` (${n(sc.pairs)} RAW+JPG)` : ""}${sc.videos ? ` a ${n(sc.videos)} videí` : ""}
          · ${n(sc.old)} už v knihovně přeskočím · karta se nezmění</p></header>
      ${sc.guessed ? `<div class="notice warn"><div class="t"><span>${n(sc.guessed)} souborů nemá datum v metadatech – beru datum souboru, může být nepřesné.</span></div></div>` : ""}
      <section class="stack" style="gap:12px" aria-labelledby="dny">
        <div class="row" style="align-items:baseline;gap:12px"><h2 id="dny">Dny focení</h2>
          <span class="hint">Kliknutím mezi dny rozdělíš import na víc akcí. Návrh: po ${n(sc.gap)} a více dnech bez focení.</span></div>
        <div class="days">${days}</div>
      </section>
      <section aria-labelledby="akce"><h2 id="akce" style="margin-bottom:8px">${esc(eventsTitle())}</h2><div id="events"></div></section>
    </main>
    <aside class="aside" id="import-side"></aside></div>`;
  renderEvents();
  renderImportSide();
}

function eventsTitle() {
  const c = S.cuts.size + 1;
  return `${plural(c, "Vznikne", "Vzniknou", "Vznikne")} ${c} ${plural(c, "akce", "akce", "akcí")}`;
}

function renderEvents() {
  const ev = $("#events"); if (!ev) return;
  const count = S.cuts.size + 1;
  S.names.length = count;
  ev.innerHTML = Array.from({ length: count }, (_, i) => `<label class="evrow"><span data-ev-title="${i}">Akce ${i + 1}</span>
      <span class="prefixed"><span data-ev-prefix="${i}"></span>
        <input type="text" data-name="${i}" value="${esc(S.names[i] || "")}" aria-label="Název akce ${i + 1}" placeholder="název akce, např. Norsko"></span></label>`).join("");
}

function optsSummary() {
  const o = S.opts, ai = o.ai && S.init.ai, m = (S.init.models || []).find((x) => x.active);
  return [`${STRICT[o.strictness][0]} přísnost, ${ai ? "AI a oči" : "jen technická kontrola"}${o.categories ? ", klíčová slova" : ""}`,
          ai ? `Model ${m ? m.name : "LAION (obecný)"}` : ""];
}

function renderImportSide() {
  const side = $("#import-side"); if (!side || !S.scan) return;
  const p = S.preview;
  // Popisky akcí měníme na místě, aby psaní do názvu neztrácelo fokus.
  (p?.events || []).forEach((e, i) => {
    const t = document.querySelector(`[data-ev-title="${i}"]`); if (!t) return;
    t.textContent = `${e.range} · ${n(e.photos)} fotek${e.videos ? `, ${n(e.videos)} videí` : ""}`;
    document.querySelector(`[data-ev-prefix="${i}"]`).textContent = `${e.prefix}_`;
  });
  const tree = p ? p.events.map((e) => `${esc(e.path)}\\
├ _vyber       → do Lightroomu
├ _upraveno${e.videos ? "\n├ video" : ""}
└ _ke_smazani  jen při třídění`).join("\n\n") : "…";
  const [line1, line2] = optsSummary();
  side.innerHTML = `
    <section class="stack" style="gap:8px"><h2>Kam</h2><pre class="tree">${tree}</pre></section>
    <section class="stack"><div class="row" style="justify-content:space-between"><h2>Třídění</h2>
        <button class="btn link" data-act="opts">Změnit</button></div>
      <span>${esc(line1)}</span>${line2 ? `<span class="hint">${esc(line2)}</span>` : ""}</section>
    <span class="grow"></span>
    ${p && !p.enough ? `<div class="notice bad" role="alert"><div class="t"><span>Na disku není dost místa: potřeba ${size(p.needed)}, volno ${size(p.free)}.</span></div></div>`
                     : `<span class="hint">${p ? `Potřeba ${size(p.needed)}, volno ${size(p.free)}` : "Počítám místo…"}</span>`}
    <button class="btn primary big" data-act="run-import" data-sort="1" ${p && p.enough ? "" : "disabled"}>Importovat a roztřídit</button>
    <button class="btn big" data-act="run-import" data-sort="" ${p && p.enough ? "" : "disabled"}>Jen importovat</button>`;
}

let previewTimer;
function refreshPreview(delay = 0) {
  clearTimeout(previewTimer);
  previewTimer = setTimeout(async () => {
    const r = await call("preview", [...S.cuts], S.names.map((x) => x || ""));
    if (r) { S.preview = r; renderImportSide(); }
  }, delay);
}

function optsHtml() {
  const o = S.opts, dis = S.init.ai ? "" : "disabled", models = S.init.models || [];
  const select = models.length ? `<label class="field">Model, který určuje pořadí fotek
      <select data-model-select ${dis}><option value="">LAION (obecný)</option>
        ${models.map((x) => `<option value="${esc(x.id)}" ${x.active ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>` : "";
  return `${select}
    <label class="check"><input type="checkbox" data-opt="ai" ${o.ai && S.init.ai ? "checked" : ""} ${dis}><span>AI hodnocení a zavřené oči<br><span class="hint">${S.init.ai ? "Bez něj jen ostrost, série a expozice" : "Není nainstalované (viz README) – proběhne jen technická kontrola"}</span></span></label>
    <label class="check"><input type="checkbox" data-opt="categories" ${o.categories ? "checked" : ""} ${dis}><span>Klíčová slova podle obsahu<br><span class="hint">Fotosort › Obsah › Lidi, Krajina, Zvířata…</span></span></label>
    <label class="field">Přísnost: <b id="strict-label" style="color:var(--text)">${STRICT[o.strictness][0]}</b>
      <input type="range" min="1" max="3" step="1" value="${o.strictness}" data-opt="strictness" ${dis} aria-describedby="strict-help">
      <span class="hint" id="strict-help">${STRICT[o.strictness][1]}</span></label>`;
}

// --- modely ---------------------------------------------------------------------------------

function renderModels() {
  topbar();
  const list = S.init.models || [], ai = S.init.ai, m = S.init.model;
  const laion = list.find((x) => x.laion_auc != null)?.laion_auc;
  const bar = (auc, on) => (auc == null ? "" : `<span class="track ${on ? "" : "dim"}"><span style="width:${Math.max(2, Math.min(100, (auc - 0.5) * 300))}%"></span></span>`);
  const meta = (x) => [x.date ? new Date(x.date).toLocaleDateString("cs-CZ") : "",
    x.photos != null ? `${n(x.photos)} fotek z ${n(x.trained_events)} akcí` : ""].filter(Boolean).join(" · ");
  const rows = list.map((x) => `<div class="mrow">
      <input type="radio" name="model" data-model="${esc(x.id)}" ${x.active ? "checked" : ""} aria-label="Použít ${esc(x.name)}">
      <span class="stack" style="gap:3px;min-width:0"><span class="row" style="gap:0;flex-wrap:nowrap">
          <input type="text" class="mname" data-rename="${esc(x.id)}" value="${esc(x.name)}" aria-label="Název modelu" title="Kliknutím přejmenuješ">
          ${x.active ? '<span class="tag st-good" style="white-space:nowrap">✓ používá se</span>' : x.better === false ? '<span class="tag st-warn" style="white-space:nowrap">méně přesný než LAION</span>' : ""}</span>
        <span class="meta">${esc(meta(x))}</span></span>
      <span class="auc"><span style="width:34px">${dec(x.auc)}</span>${bar(x.auc, x.active)}</span>
      <span style="text-align:right"><button class="btn link" style="color:var(--muted)" data-act="delete-model" data-id="${esc(x.id)}" data-name="${esc(x.name)}"
        ${x.active ? 'disabled title="Používaný model nejde smazat, nejdřív přepni na jiný"' : ""}>Smazat…</button></span></div>`).join("");
  const j = S.job;
  $("#screen").innerHTML = `<div class="split">
    <main>
      <header class="stack" style="gap:4px"><h1>Modely</h1>
        <p style="font-size:13px;color:var(--muted)">Model určuje, které fotky jdou do výběru. Tvůj model se učí z toho, co sis v minulých akcích vybral.</p></header>
      ${ai ? "" : '<div class="notice warn"><div class="t"><span>AI není nainstalovaná (viz README). Třídění poběží jen s technickou kontrolou a trénink nejde spustit.</span></div></div>'}
      <div role="radiogroup" aria-label="Model pro třídění">
        <div class="mrow head"><span></span><span>Název</span><span>Přesnost (AUC)</span><span></span></div>
        <div class="mrow"><input type="radio" name="model" data-model="" id="m-laion" ${m ? "" : "checked"}>
          <label for="m-laion" class="stack" style="gap:3px"><span style="font-weight:600">LAION ${m ? "" : '<span class="tag st-good">✓ používá se</span>'}</span>
            <span class="meta">obecný model, bez tréninku</span></label>
          <span class="auc"><span style="width:34px">${dec(laion)}</span>${bar(laion, !m)}</span><span></span></div>
        ${rows}
      </div>
      <p class="hint" style="max-width:640px">AUC je šance, že tvoje vybraná fotka dostane vyšší skóre než nevybraná. 0,50 je náhoda. Měří se na akcích, které model při tréninku neviděl.</p>
    </main>
    <aside class="aside" aria-labelledby="novy">
      <h2 id="novy" style="font-size:16px;color:var(--text)">Nový trénink</h2>
      <div class="stack" style="gap:10px;font-size:13px;color:var(--body);line-height:1.5">
        <p><span class="muted">Za vybranou fotku se bere</span> export v _upraveno, fotka v _vyber\\uzke, 5 ★ a vlajka „vybráno“ v Lightroomu.</p>
        <p><span class="muted">Za nevybranou</span> zbytek _vyber a fotky v _ke_smazani.</p>
        <p class="hint">Vlastní výběr kritérií přibude později.</p></div>
      <span class="grow"></span>
      <span class="hint">Starší modely zůstanou. Nový se zapne, jen když je přesnější než LAION.</span>
      <button class="btn primary big" data-act="train" ${ai && !j ? "" : "disabled"}>${j ? `Úloha běží${j.total ? ` · ${jobPct(j)} %` : "…"}` : list.length ? "Natrénovat nový model" : "Natrénovat"}</button>
    </aside></div>`;
}

function deleteModelDialog(id, name) {
  modal(`<div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t" aria-describedby="dlg-d">
    <h2 id="dlg-t">Smazat model „${esc(name)}“?</h2>
    <p id="dlg-d">Model se smaže natrvalo. Fotky ani ostatní modely se nezmění, a když ho budeš chtít zpátky, stačí natrénovat znovu.</p>
    <div class="row"><button class="btn" data-act="close-modal">Nechat</button>
      <button class="btn danger-solid" data-act="do-delete-model" data-id="${esc(id)}">Smazat model</button></div></div>`);
}

async function modelCall(method, ...args) {
  const r = await call(method, ...args);
  if (r) { S.init.model = r.model; S.init.models = r.models; }
  return r;
}

// --- průběh ---------------------------------------------------------------------------------

function beginJob(kind, folders) {
  S.job = { kind, stage: { import: "copy", train: "train" }[kind] || "analyze", done: 0, total: 0, name: "", log: [], error: "",
            eventIndex: 0, events: folders, folder: "" };
  go("progress");
}

function renderProgress() {
  const j = S.job; if (!j) { goHome(); return; }
  topbar();
  const order = j.kind === "train" ? ["train", "fit"]
              : j.kind === "import" && S.opts.sort ? ["copy", "analyze", "ai", "apply"]
              : j.kind === "import" ? ["copy"] : ["analyze", "ai", "apply"];
  const steps = j.kind === "train" ? order : order.filter((s) => s !== "ai" || (S.opts.ai && S.init.ai));
  const cur = steps.indexOf(j.stage), pct = jobPct(j);
  const amount = j.stage === "copy" ? `${size(j.done)} z ${size(j.total)}` : j.total ? `${n(j.done)} z ${n(j.total)}` : "";
  const multi = j.events > 1 && j.stage !== "copy" ? ` · akce ${j.eventIndex} z ${j.events}` : "";
  const title = { import: "Import a třídění", train: "Trénink osobního modelu" }[j.kind] || "Třídění";
  $("#screen").innerHTML = `<main style="max-width:920px">
    <header class="stack" style="gap:4px"><span class="hint">${esc(title)}${esc(j.folder ? ` · ${j.folder}` : "")}${esc(multi)}</span></header>
    ${j.error ? `<div class="notice bad" role="alert"><div class="t"><b style="font-weight:600">Úloha skončila chybou</b><span>${esc(j.error)}</span></div>
        <button class="btn" data-act="home">Zpět do knihovny</button></div>` : `
    <section class="stack" style="gap:12px">
      <div class="progress-head"><h1>${esc(STAGES[j.stage])}… <span class="num muted">${j.total ? pct + " %" : ""}</span></h1>
        <span class="hint num">${esc(amount)}</span></div>
      <span class="track" style="height:4px" role="progressbar" aria-label="Průběh" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><span style="width:${pct}%"></span></span>
      <span class="mono hint" style="min-height:1.5em">${esc(j.name)}</span>
    </section>`}
    <div class="row" style="align-items:flex-start;gap:48px">
      <ol class="steps" style="flex:1 1 240px">${steps.map((s, i) => `<li class="${i < cur ? "ok" : i === cur && !j.error ? "now" : ""}"><span class="s">${i < cur ? ICON.check : ""}</span>${STAGES[s]}</li>`).join("")}</ol>
      <section class="stack" style="flex:2 1 360px;gap:10px"><h2>Zprávy</h2>
        <div class="log" aria-live="polite">${j.log.length ? j.log.map((l) => `<span class="${l.level === "warn" ? "warn" : ""}">${esc(l.msg)}</span>`).join("") : "<span>Zatím nic.</span>"}</div></section>
    </div>
    ${j.error ? "" : `<div class="row"><button class="btn danger" data-act="cancel">Zrušit</button>
      <span class="hint">${j.kind === "train" ? "Zrušení nic nezmění. Už spočítané embeddingy zůstanou v cache." : "Zrušení nic nepřesune. Při importu zůstanou už zkopírované soubory a příště se přeskočí."}
        Mezitím můžeš procházet knihovnu, průběh je vidět nahoře.</span></div>`}
  </main>`;
}

// --- výsledky -------------------------------------------------------------------------------

function renderDone() {
  topbar();
  const r = S.results;
  const sections = r.results.map((x) => {
    if (!x.sorted) return `<section class="result"><div class="row" style="justify-content:space-between"><h2 style="font-size:16px">${esc(x.name)}</h2><span class="st-none">○ Neroztříděno</span></div>
      <div class="row"><button class="btn" data-act="open" data-path="${esc(x.folder)}">Otevřít složku</button>
      <button class="btn primary" data-act="cull" data-path="${esc(x.folder)}">Roztřídit teď</button></div></section>`;
    if (!x.total) return `<section class="result"><h2 style="font-size:16px">${esc(x.name)}</h2><p class="hint">Ve složce nejsou žádné fotky.</p></section>`;
    const reasons = Object.entries(x.reasons).map(([k, v]) => `${esc(k)} ${n(v)}`).join(" · ") || "nic";
    return `<section class="result">
      <div class="row" style="justify-content:space-between;align-items:baseline"><h2 style="font-size:16px">${esc(x.name)}</h2>
        <span class="hint num">${n(x.total)} snímků · ${n(x.series)} sérií</span></div>
      <div class="nums">
        ${x.used_ai ? `<div><span class="k">Výběr ★★★</span><span class="v">${n(x.good)}</span><span class="h">v _vyber</span></div>
        <div><span class="k">Nejisté ★</span><span class="v">${n(x.unsure)}</span><span class="h">v _vyber</span></div>`
        : `<div style="grid-column:span 2"><span class="k">Bez AI</span><span class="v">${n(x.untouched)}</span><span class="h">v _vyber bez hodnocení</span></div>`}
        <div><span class="k st-bad">Ke smazání</span><span class="v">${n(x.delete)}</span><span class="h">${reasons}</span></div>
      </div>
      ${x.foreign ? `<div class="notice warn"><div class="t"><span>${n(x.foreign)} fotek už mělo vlastní XMP (třeba z Lightroomu) – nechal jsem je bez hodnocení.</span></div></div>` : ""}
      <div class="row">
        <button class="btn" data-act="open" data-path="${esc(x.keep)}">Otevřít _vyber</button>
        ${x.delete ? `<button class="btn" data-act="open" data-path="${esc(x.folder)}\\_ke_smazani">Otevřít _ke_smazani</button>
          <button class="btn danger" data-act="trash" data-path="${esc(x.folder)}" data-count="${x.delete}">Smazat vyřazené…</button>` : ""}
        <button class="btn link" data-act="undo" data-path="${esc(x.folder)}">Vrátit třídění</button>
      </div></section>`;
  }).join("");
  const single = r.results.length === 1;
  $("#screen").innerHTML = `<div class="subbar"><button class="icon-btn" data-act="home" aria-label="Zpět do knihovny">${ICON.back}</button>
      <h1>${single ? esc(r.results[0].name) : r.copied != null ? "Import hotový" : "Výsledek třídění"}</h1>
      <span class="hint">${r.copied != null ? `Zkopírováno ${n(r.copied)} souborů, přeskočeno ${n(r.skipped)}` : "Výsledek třídění"}</span>
      <span class="grow"></span>
      ${S.init.lightroom ? '<button class="btn" data-act="lightroom">Otevřít Lightroom</button>' : ""}</div>
    <div class="split" style="min-height:calc(100vh - 100px)">
      <main style="gap:24px">${sections}</main>
      <aside class="aside"><h2>Další krok v Lightroomu Classic</h2>
        <ol class="howto">
          <li>Import › <b>Přidat</b> složku <b>_vyber</b> dané akce</li>
          <li>Filtr podle hvězdiček: ★★★ = výběr, ★ = nejisté</li>
          <li>Klíčová slova Fotosort › … se hodí do chytrých kolekcí</li>
        </ol>
        ${S.init.lightroom ? "" : '<span class="hint">Lightroom jsem nenašel (cesta je v config.py).</span>'}
      </aside></div>`;
}

function renderTrained() {
  topbar();
  const r = S.results.train;
  const head = r.error ? ["Nenatrénováno", r.error, "bad"]
    : r.active ? [`Model „${r.name}“ je uložený a zapnutý`, "Na akcích, které při tréninku neviděl, vybírá líp než LAION. Další třídění ho použije.", "good"]
    : [`Model „${r.name}“ je uložený, ale nezapnul jsem ho`, "Proti LAION nebyl znatelně lepší, takže třídění jede dál podle dosavadního modelu. V Modelech ho můžeš zapnout ručně. Víc dat (akcí, kde zůstaly i neupravené fotky) obvykle pomůže.", "warn"];
  const metrics = r.auc == null ? "" : `<section class="stack" style="gap:12px"><h2>Ověření na akcích, které model neviděl</h2>
    <div class="nums">
      <div><span class="k">Ukazatel</span><span class="h">AUC: šance, že tvoje vybraná fotka dostane vyšší skóre než nevybraná (0,5 = náhoda)</span>
        <span class="h">Kolik tvých vybraných by appka dala do horních ${pct0(r.share)}</span></div>
      <div><span class="k">LAION</span><span class="v">${dec(r.laion_auc)}</span><span class="h">${pct0(r.laion_recall)} tvých vybraných</span></div>
      <div><span class="k ${r.active ? "st-good" : ""}">Tvůj model</span><span class="v">${dec(r.auc)}</span><span class="h">${pct0(r.recall)} tvých vybraných</span></div>
    </div>
    <p class="hint">${n(r.photos)} fotek z ${n(r.trained_events)} akcí, z toho ${n(r.positives)} vybraných.</p></section>`;
  const missed = r.exports - r.matched;
  $("#screen").innerHTML = `<div class="subbar"><button class="icon-btn" data-act="mod" data-mod="models" aria-label="Zpět na modely">${ICON.back}</button>
      <h1>Trénink osobního modelu</h1><span class="hint">${n(r.usable)} z ${n(r.events)} akcí šlo použít</span></div>
    <main style="max-width:920px;gap:28px">
    <div class="notice ${head[2] === "good" ? "" : head[2]}" role="status"><div class="t"><b style="font-weight:600">${esc(head[0])}</b><span>${esc(head[1])}</span></div></div>
    ${metrics}
    <section class="stack" style="gap:14px"><h2>Data</h2>
      <div class="stats">
        <div><span>Akce celkem</span><b>${n(r.events)}</b></div>
        <div><span>Použitelné</span><b>${n(r.usable)}</b></div>
        <div><span>Exporty v _upraveno</span><b>${n(r.exports)}</b></div>
        <div><span>Spárované s originálem</span><b>${n(r.matched)}</b></div>
        <div><span>Nevybrané z _ke_smazani</span><b>${n(r.rejected || 0)}</b></div>
        <div><span>5 ★ / vlajky v katalogu LR</span><b>${r.catalog ? n(r.catalog_picks) : "–"}</b></div>
      </div>
      <p class="hint">Použitelná je akce, kde zůstaly vybrané i nevybrané fotky. U akcí, kde jsi neupravené fotky smazal, není z čeho se učit, co nechceš.</p>
      ${missed > 0 ? `<div class="notice warn"><div class="t"><span>${n(missed)} exportů jsem nespároval s originálem – buď originál už neexistuje, nebo export nemá v názvu DSC číslo ani čas v EXIFu. Např.: <span class="mono">${(r.missed_examples || []).map(esc).join(", ")}</span></span></div></div>` : ""}
    </section>
    <div class="row"><button class="btn" data-act="mod" data-mod="models">Zpět na modely</button></div></main>`;
}

// --- dialogy --------------------------------------------------------------------------------

function modal(html) {
  $("#modal").innerHTML = html ? `<div class="backdrop" data-act="close-modal-bg">${html}</div>` : "";
  $("#modal").querySelector("button.primary, button.danger-solid, button")?.focus();
}

function closeModal() {
  modal("");
  if (S.screen === "import") renderImportSide();  // shrnutí voleb třídění
}

function cullDialog(folder) {
  S.pendingCull = folder;
  modal(`<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t">
    <h2 id="dlg-t">Roztřídit složku</h2><p class="mono" style="overflow-wrap:anywhere">${esc(folder)}</p>
    <div class="notice warn"><div class="t"><span>Fotky se přesunou do _vyber a _ke_smazani. Jestli už je akce v Lightroomu, bude je tam hledat – nejdřív ji z katalogu odeber.</span></div></div>
    ${optsHtml()}
    <div class="row"><button class="btn" data-act="close-modal">Zrušit</button><button class="btn primary" data-act="run-cull">Roztřídit</button></div></div>`);
}

function optsDialog() {
  modal(`<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t">
    <h2 id="dlg-t">Třídění po importu</h2>
    <p>Platí pro „Importovat a roztřídit“. Vyřazené jdou do _ke_smazani, v _vyber zůstane výběr ★★★ a nejisté ★ (XMP).</p>
    ${optsHtml()}
    <div class="row"><button class="btn primary" data-act="close-modal">Hotovo</button></div></div>`);
}

function trashDialog(folder, count) {
  modal(`<div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t" aria-describedby="dlg-d">
    <h2 id="dlg-t">Přesunout ${n(count)} vyřazených fotek do Koše?</h2>
    <p id="dlg-d">Celá složka _ke_smazani (RAW i JPG) půjde do Koše Windows. Dokud Koš nevysypeš, jdou obnovit. Vrátit třídění pak už nepůjde.</p>
    <div class="row"><button class="btn" data-act="close-modal">Nechat</button>
      <button class="btn danger-solid" data-act="do-trash" data-path="${esc(folder)}">Přesunout do Koše</button></div></div>`);
}

function culledDialog(st) {
  modal(`<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t" aria-describedby="dlg-d">
    <h2 id="dlg-t">„${esc(st.name)}“ už je roztříděná</h2><p class="mono" style="overflow-wrap:anywhere">${esc(st.path)}</p>
    <p id="dlg-d">Můžeš si prohlédnout výsledek${st.results ? "" : " (u třídění starší verzí se neuložil)"}, nebo třídění vrátit: fotky z _ke_smazani se vrátí zpátky a hvězdičky a klíčová slova od Fotosortu zmizí z XMP.</p>
    <div class="row"><button class="btn" data-act="close-modal">Zavřít</button>
      ${st.results ? `<button class="btn" data-act="results" data-path="${esc(st.path)}">Výsledky</button>` : ""}
      <button class="btn primary" data-act="do-undo" data-path="${esc(st.path)}">Vrátit třídění</button></div></div>`);
}

function undoDialog(folder) {
  modal(`<div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t" aria-describedby="dlg-d">
    <h2 id="dlg-t">Vrátit třídění?</h2><p class="mono" style="overflow-wrap:anywhere">${esc(folder)}</p>
    <p id="dlg-d">Fotky z _ke_smazani se vrátí zpátky a hvězdičky a klíčová slova od Fotosortu se z XMP odstraní. Složka bude jako před tříděním a půjde roztřídit znovu.</p>
    <div class="row"><button class="btn" data-act="close-modal">Nechat</button>
      <button class="btn primary" data-act="do-undo" data-path="${esc(folder)}">Vrátit třídění</button></div></div>`);
}

// --- akce -----------------------------------------------------------------------------------

async function act(name, el) {
  switch (name) {
    case "home": goHome(); break;
    case "mod": {
      const m = el.dataset.mod;
      if (m === "library") goHome();
      else if (m === "models") go("models");
      else if (!S.scan && !S.scanCard && S.init.cards.length) startImport(S.init.cards[0].path);
      else go("import");
      break;
    }
    case "job": go("progress"); break;
    case "filter": S.filter = el.dataset.f; renderLibrary(); break;
    case "menu": openMenu(el); break;
    case "import": if (el.dataset.card) startImport(el.dataset.card); break;
    case "root": { const r = await call("choose_root"); if (r) { S.init.root = r.root; S.init.recent = r.recent; render(); } break; }
    case "open": call("open_path", el.dataset.path); break;
    case "lightroom": call("open_lightroom"); break;
    case "pick-cull": {
      const f = await call("choose_folder"); if (!f) break;
      const st = await call("folder_state", f);
      if (st) st.culled ? culledDialog(st) : cullDialog(st.path);
      break;
    }
    case "cull": cullDialog(el.dataset.path); break;
    case "opts": optsDialog(); break;
    case "cut": { const i = +el.dataset.i; S.cuts.has(i) ? S.cuts.delete(i) : S.cuts.add(i); renderImport(); refreshPreview();
      document.querySelector(`[data-act="cut"][data-i="${i}"]`)?.focus(); break; }
    case "run-import": {
      S.opts.sort = !!el.dataset.sort;
      const r = await call("start_import", [...S.cuts], S.names.map((x) => x || ""), { ...S.opts, ai: S.opts.ai && S.init.ai });
      if (r) { S.scanCard = ""; beginJob("import", S.cuts.size + 1); } break;
    }
    case "run-cull": {
      const r = await call("start_cull", S.pendingCull, { ...S.opts, ai: S.opts.ai && S.init.ai });
      if (r) { modal(""); beginJob("cull", 1); } break;
    }
    case "cancel": el.disabled = true; el.textContent = "Ruším…"; call("cancel"); break;
    case "results": {
      const r = await call("results", el.dataset.path);
      if (r) { modal(""); S.results = r; go("done"); } break;
    }
    case "undo": undoDialog(el.dataset.path); break;
    case "do-undo": {
      const path = el.dataset.path, r = await call("undo", path); modal("");
      if (r) { toast(`Vráceno: ${n(r.restored)} souborů a XMP. Složka je jako před tříděním.`, true);
        if (S.results?.results) S.results.results = S.results.results.map((x) => x.folder === path ? { folder: x.folder, name: x.name, sorted: false } : x);
        S.init = (await call("init")) || S.init;
        render(); }
      break;
    }
    case "trash": trashDialog(el.dataset.path, +el.dataset.count); break;
    case "do-trash": {
      const r = await call("trash", el.dataset.path); modal("");
      if (r) { toast("Vyřazené fotky jsou v Koši.", true);
        S.results.results = S.results.results.map((x) => x.folder === el.dataset.path ? { ...x, delete: 0, reasons: {} } : x); render(); }
      break;
    }
    case "train": { const r = await call("start_train"); if (r) beginJob("train", 1); break; }
    case "delete-model": deleteModelDialog(el.dataset.id, el.dataset.name); break;
    case "do-delete-model": {
      const r = await modelCall("delete_model", el.dataset.id); modal("");
      if (r) { toast("Model smazán.", true); render(); }
      break;
    }
    case "update": {
      S.updating = true; render();
      const r = await call("apply_update");
      if (r) toast("Aktualizováno, restartuji…", true); else { S.updating = false; render(); }
      break;
    }
    case "close-modal": closeModal(); break;
  }
}

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (!el || el.dataset.act !== "menu") closeMenu();
  if (!el || el.disabled) return;
  if (el.dataset.act === "close-modal-bg" && e.target !== el) return;  // klik do dialogu, ne na pozadí
  act(el.dataset.act === "close-modal-bg" ? "close-modal" : el.dataset.act, el);
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  if ($("#menu")) closeMenu(true);
  else if ($("#modal").innerHTML) closeModal();
});
document.addEventListener("input", (e) => {
  const t = e.target;
  if (t.dataset.name != null) { S.names[+t.dataset.name] = t.value; refreshPreview(300); }
  if (t.dataset.search != null) { S.query = t.value; renderRows(); }
  if (t.dataset.opt === "strictness") {
    S.opts.strictness = +t.value; $("#strict-label").textContent = STRICT[t.value][0]; $("#strict-help").textContent = STRICT[t.value][1];
  }
});
document.addEventListener("change", async (e) => {
  const t = e.target;
  if (t.dataset.model != null) {
    const r = await modelCall("set_model", t.dataset.model || null);
    if (r) toast(r.model ? `Třídění použije model „${r.model.name}“.` : "Třídění použije LAION.", true);
    render(); return;
  }
  if (t.dataset.modelSelect != null) {
    const r = await modelCall("set_model", t.value || null);
    if (r) toast(r.model ? `Třídění použije model „${r.model.name}“.` : "Třídění použije LAION.", true);
    return;
  }
  if (t.dataset.rename != null) { if (await modelCall("rename_model", t.dataset.rename, t.value)) render(); return; }
  if (t.type !== "checkbox" || !t.dataset.opt) return;
  S.opts[t.dataset.opt] = t.checked;
});

function render() {
  ({ library: renderLibrary, import: renderImport, models: renderModels, progress: renderProgress, done: renderDone, trained: renderTrained })[S.screen]();
}

// Karta se může připojit kdykoli – v knihovně a v prázdném importu se každé 3 s podíváme.
setInterval(async () => {
  if (!S.init || !(S.screen === "library" || (S.screen === "import" && !S.scanCard))) return;
  const cards = await window.pywebview.api.cards();
  if (JSON.stringify(cards) !== JSON.stringify(S.init.cards)) { S.init.cards = cards; render(); }
}, 3000);

window.addEventListener("pywebviewready", async () => {
  S.init = await call("init");
  if (!S.init) return;
  S.opts.strictness = S.init.strictness;
  S.opts.ai = S.init.ai;
  render();
  S.update = await window.pywebview.api.check_update().catch(() => null);  // git fetch trvá, start nečeká
  if (S.screen === "library") render(); else topbar();
});
