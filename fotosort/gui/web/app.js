"use strict";
// UI Fotosortu (Design systém v4). Veškerá práce běží v Pythonu (fotosort/gui/app.py) přes window.pywebview.api.

const $ = (sel) => document.querySelector(sel);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const nf = new Intl.NumberFormat("cs-CZ");
const n = (x) => nf.format(x ?? 0);
const dec = (x) => (x == null ? "–" : x.toFixed(2).replace(".", ","));
const pct0 = (x) => `${Math.round(x * 100)} %`;
const rngPct = (v, min, max) => `${Math.max(0, Math.min(100, ((v - min) / (max - min)) * 100))}%`;
const plural = (x, one, few, many) => (x === 1 ? one : x >= 2 && x <= 4 ? few : many);
function size(b) {
  const u = ["B", "KB", "MB", "GB", "TB"]; let i = 0;
  while (b >= 1024 && i < u.length - 1) { b /= 1024; i++; }
  return `${i < 2 ? Math.round(b) : b.toFixed(1).replace(".", ",")} ${u[i]}`;
}

const STRICT = {
  1: ["Mírná", "AI nic nevyřazuje – do _ke_smazani jdou jen technicky špatné fotky."],
  2: ["Vyvážená", "Nejslabších 20 % podle AI jde do _ke_smazani. Nic se nemaže, jen přesouvá."],
  3: ["Přísná", "Nejslabších 30 % jde do _ke_smazani, do výběru ★★★ jen horních 30 %."],
};
const MONTHS = ["Leden", "Únor", "Březen", "Duben", "Květen", "Červen", "Červenec", "Srpen", "Září", "Říjen", "Listopad", "Prosinec"];

const svg = (d, s = 16, extra = "") =>
  `<svg aria-hidden="true" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;

const ICON = {
  logo: '<img src="logo-small.svg" width="22" height="22" alt="">',
  back: svg('<path d="M15 18l-6-6 6-6"/>', 16),
  chevLeft: svg('<path d="M14 17l-5-5 5-5"/>', 13),
  chevRight: svg('<path d="M10 17l5-5-5-5"/>', 13),
  card: svg('<path d="M6 3h9l4 4v14H6z"/><path d="M10 7v3M13 7v3"/>', 18, 'style="color:var(--acc);flex:none"'),
  search: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', 14),
  more: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="19" cy="12" r="1.6"/></svg>',
  check: svg('<path d="M5 12l5 5L20 7"/>', 12, 'stroke-width="2.5"'),
  folder: svg('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>', 15),
  grid: svg('<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>', 15),
  list: svg('<path d="M4 6h16M4 12h16M4 18h16"/>', 15),
  chip: svg('<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M9 1v4M15 1v4M9 19v4M15 19v4M1 9h4M1 15h4M19 9h4M19 15h4"/>', 15),
  gear: svg('<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>', 16),
  minus: svg('<path d="M5 12h14"/>', 12),
  plus: svg('<path d="M12 5v14M5 12h14"/>', 12),
  done: svg('<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>', 15),
  info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>', 15),
  alert: svg('<circle cx="12" cy="12" r="9"/><path d="M12 8v4M12 16h.01"/>', 16),
  scissors: svg('<circle cx="6" cy="6" r="2.4"/><circle cx="6" cy="18" r="2.4"/><path d="M20 4L8.1 15.9M14.5 14.5L20 20M8.1 8.1L12 12"/>', 14),
  photo: svg('<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10.5" r="1.5"/><path d="M21 15l-5-5L5 19"/>', 24),
  help: svg('<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 0 1 4.8.8c0 1.6-2.3 2-2.3 3.2M12 16.5h.01"/>', 14),
  trash: svg('<path d="M3 6h18M8 6V4h8v2M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>', 14),
  layers: svg('<path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/>', 14),
  blur: svg('<circle cx="12" cy="12" r="8" stroke-dasharray="2.5 2.5"/><circle cx="12" cy="12" r="3"/>', 14),
  eyeOff: svg('<path d="M17.94 17.94A10.9 10.9 0 0 1 12 20c-7 0-11-8-11-8a18.4 18.4 0 0 1 5.06-5.94M9.9 4.24A9.1 9.1 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19M1 1l22 22"/>', 14),
  sparkles: svg('<path d="M12 3l1.7 4.6L18.5 9.3l-4.8 1.7L12 15.6l-1.7-4.6L5.5 9.3l4.8-1.7z"/>', 14),
  sun: svg('<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41"/>', 14),
  undo: svg('<path d="M3 7v6h6"/><path d="M21 17a9 9 0 0 0-9-9 9 9 0 0 0-6 2.3L3 13"/>', 14),
  star: svg('<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>', 14),
  tag: svg('<path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><circle cx="7" cy="7" r="1.2"/>', 15),
  sliders: svg('<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M2 14h4M10 8h4M18 16h4"/>', 15),
  refresh: svg('<path d="M21 12a9 9 0 1 1-2.64-6.36L21 8"/><path d="M21 3v5h-5"/>', 15),
};

const GROUP_ICONS = {
  rejected: ICON.trash,
  serie: ICON.layers,
  neostre: ICON.blur,
  zavrene_oci: ICON.eyeOff,
  slabe: ICON.sparkles,
  expozice: ICON.sun,
  chyba: ICON.alert,
  rucne: ICON.trash,
  restored: ICON.undo,
  good: ICON.star,
  unsure: ICON.star,
  kept: ICON.photo,
};

const S = {
  init: null,
  screen: "library",
  theme: localStorage.getItem("fotosort.theme") === "light" ? "light" : "dark",
  filter: "all",
  query: "",
  libView: localStorage.getItem("fotosort.libView") === "list" ? "list" : "grid",
  libLimit: +localStorage.getItem("fotosort.libLimit") || 0,
  libLast: +localStorage.getItem("fotosort.libLast") || 30,
  libCard: +localStorage.getItem("fotosort.libCard") || 235,
  libSort: localStorage.getItem("fotosort.libSort") || "desc",
  libGroup: localStorage.getItem("fotosort.libGroup") || "year",
  libSel: new Set(),
  libAnchor: "",
  lastDone: null,
  activeTimeline: "",
  scan: null,
  scanCard: "",
  scanError: "",
  cuts: new Set(),
  names: [],
  preview: null,
  opts: { sort: true, ai: true, categories: false, strictness: 2 },
  job: null,
  results: null,
  update: null,
  updating: false,
  train: null,
  settingsNav: "library",
  finishChoice: "keep",
};

function applyTheme() {
  document.documentElement.dataset.theme = S.theme;
}
applyTheme();

// --- komunikace s Pythonem ------------------------------------------------------------------

async function call(method, ...args) {
  try {
    const r = await window.pywebview.api[method](...args);
    if (r && r.error) { toast(r.error); return null; }
    return r;
  } catch (e) { toast(`Chyba: ${e.message || e}`); return null; }
}

let toastTimer;
function toast(msg, ok = false, action = null) {
  const t = $("#toast");
  t.className = ok ? "toast ok" : "toast";
  t.hidden = false;
  t.innerHTML = `<span class="t-ic" aria-hidden="true">${ok ? "✓" : "!"}</span><span>${esc(msg)}</span>${action ? `<button class="btn sm" data-act="${action.act}">${esc(action.label)}</button>` : ""}`;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.hidden = true), action ? 6000 : ok ? 3500 : 8000);
}

window.fs = {
  event(e) {
    const j = S.job; if (!j) return;
    if (e.type === "stage") {
      j.stage = e.stage; j.folder = e.folder || j.folder; j.done = 0; j.total = 0; j.name = "";
      if (e.stage === "analyze") j.eventIndex += 1;
    } else if (e.type === "progress") {
      j.stage = e.stage; j.done = e.done; j.total = e.total; j.name = e.name;
    } else if (e.type === "log") {
      j.log.push(e);
    } else if (e.type === "done") {
      S.results = e; S.job = null;
      if (e.similar) { if (e.similar.error) { toast(e.similar.error); goHome(); } else openSimilar(e.similar); return; }
      if (e.train) { S.init.model = e.model; S.init.models = e.models; go("trained"); }
      else { S.scan = null; go("done"); }
      return;
    } else if (e.type === "cancelled") {
      S.job = null;
      toast("Zrušeno. Nic se nepřesunulo; už zkopírované soubory zůstaly.");
      goHome();
      return;
    } else if (e.type === "error") {
      j.error = e.msg;
    }
    if (S.screen === "progress") renderProgress(); else topbar();
  },
};

const REDUCE = matchMedia("(prefers-reduced-motion: reduce)");
const EASE = "cubic-bezier(0.22, 1, 0.36, 1)";
function go(screen) {
  const changed = screen !== S.screen;
  S.screen = screen; closeMenu(); render();
  // Nová obrazovka jemně najede, aby se obsah neprostřihl natvrdo.
  if (changed) $("#screen").animate(REDUCE.matches ? { opacity: [0, 1] } : { opacity: [0, 1], transform: ["translateY(6px)", "none"] }, { duration: 180, easing: EASE });
}
async function goHome() { S.init = (await call("init")) || S.init; S.libSel.clear(); go("library"); }

// --- horní lišta (48 px) --------------------------------------------------------------------

const MODULE = { library: "library", done: "library", review: "library", import: "import", models: "models", trained: "models" };
const STAGES = {
  copy: "Kopírování a ověření",
  analyze: "Technická kontrola",
  ai: "AI hodnocení",
  apply: "Přesun a zápis XMP",
  train: "Embeddingy fotek",
  fit: "Trénink a ověření",
};
const jobPct = (j) => (j.total ? Math.floor((j.done / j.total) * 100) : 0);

function topbar() {
  if (S.screen === "setup") {
    $("#topbar").innerHTML = `<span class="brand">${ICON.logo}Fotosort<span class="hint" style="font-weight:400">· první spuštění</span></span>
      <span class="grow"></span>${S.setup.step < 3 ? '<button class="btn ghost sm" data-act="setup-skip">Přeskočit, nastavím později</button>' : ""}`;
    return;
  }
  const ai = S.init?.ai, cards = S.init?.cards || [];
  const mod = S.screen === "progress" ? { import: "import", train: "models" }[S.job?.kind] || "library" : MODULE[S.screen];
  const tab = (id, label, extra = "") => `<button data-act="mod" data-mod="${id}" ${mod === id ? 'aria-current="page"' : ""}>${label}${extra}</button>`;
  const badge = cards.length ? `<span class="badge">${S.scan && S.scanCard === cards[0].path && S.scan.days.length ? n(S.scan.photos) : "karta"}</span>` : "";
  const j = S.job;
  const job = j && S.screen !== "progress"
    ? `<button class="job" data-act="job" role="status"><span class="dot-acc"></span><span>${esc(j.error ? "Úloha skončila chybou" : STAGES[j.stage] || "Úloha")}</span>
        <span class="track"><span style="width:${jobPct(j)}%"></span></span><span class="num" style="color:var(--t1);font-weight:500">${j.total ? jobPct(j) + " %" : ""}</span></button>` : "";
  const dev = S.aiInfo?.device;
  $("#topbar").innerHTML = `
    <button class="brand" data-act="mod" data-mod="library">${ICON.logo}Fotosort</button>
    <nav class="modules" aria-label="Moduly">${tab("library", "Knihovna")}${tab("import", "Import", badge)}${tab("models", "Modely")}</nav>
    <span class="grow"></span>${job}
    ${S.update?.available ? '<button class="btn sm" data-act="mod" data-mod="library">Nová verze</button>' : ""}
    <button class="status-chip" data-act="settings-ai" title="${ai ? `Lokální AI připravena${dev === "gpu" ? ` · ${S.aiInfo.name}` : dev === "cpu" ? (S.aiInfo.problem ? " · běží na procesoru, i když máš NVIDIA: viz Nastavení → AI a výkon" : " · bez NVIDIA karty poběží pomaleji") : ""}` : "AI není nainstalovaná – jen technická kontrola"}">
      <span class="dot ${ai ? "" : "off"}"></span><span>${ai ? `AI${dev ? ` · ${dev.toUpperCase()}` : ""}` : "Bez AI"}</span></button>
    <button class="icon-btn" data-act="settings" aria-label="Nastavení" title="Nastavení" ${S.screen === "settings" ? 'aria-current="page"' : ""}>${ICON.gear}</button>`;
}

// --- knihovna -------------------------------------------------------------------------------

function eventInfo(r) {
  const x = /^(?:(\d{4})-(\d{2})-(\d{2})|(\d{2})(\d{2})(\d{2})(?:-\d{2,6})?)(?:_(.+))?$/.exec(r.name);
  const m = x && [x[0], x[1] || `20${x[4]}`, x[2] || x[5], x[3] || x[6], x[7] || ""];
  const s = r.summary;
  const state = r.edited || r.manual ? "ok" : !r.culled ? "none" : s && s.delete && !s.reviewed ? "review" : "ok";
  const mNum = m ? +m[2] : 0;
  return {
    ...r,
    state,
    title: m && m[4] ? m[4].replace(/_/g, " ") : r.name,
    date: m ? `${+m[3]}. ${+m[2]}. ${m[1]}` : "",
    shot: m ? `${m[1]}-${m[2]}-${m[3]}` : "",
    year: m ? m[1] : r.path.split(/[\\/]/).slice(-2)[0],
    month: m ? m[2] : "",
    short: r.path.split(/[\\/]/).slice(-2).join("\\"),
    status: state === "review" ? `Zkontroluj ${n(s.delete)} vyřazených`
      : state === "ok" ? (r.edited ? "Upraveno v Lightroomu" : s?.reviewed ? "Zkontrolováno" : r.manual ? "Označeno jako hotové" : "Hotovo")
      : "Neroztříděno",
  };
}

function sortEvents(list) {
  const edit = (a, b) => b.modified - a.modified;
  if (S.libSort === "edit") return list.sort(edit);
  const dir = S.libSort === "asc" ? 1 : -1;
  return list.sort((a, b) => (!a.shot || !b.shot ? !a.shot - !b.shot || edit(a, b) : dir * a.shot.localeCompare(b.shot) || edit(a, b)));
}

function renderLibrary() {
  topbar();
  const { cards, root, rootExists } = S.init;
  const all = S.init.recent.map(eventInfo);
  const count = (f) => all.filter((r) => f === "all" || r.state === f).length;
  const totalPhotos = all.reduce((acc, r) => acc + (r.summary?.total || 0), 0);
  const grid = S.libView === "grid";

  const cardHtml = cards.map((c) => `<div class="notice" role="status">${ICON.card}
      <div class="t"><b>Karta ${esc(c.label)} je připravená</b><span>Fotky se zkopírují do knihovny, karta zůstane beze změny.</span></div>
      <button class="btn primary" data-act="import" data-card="${esc(c.path)}">Importovat</button></div>`).join("");

  const tabs = [["all", "Vše"], ["review", "Ke kontrole"], ["none", "Neroztříděné"]].map(([f, label]) =>
    `<button role="tab" aria-selected="${S.filter === f}" data-act="filter" data-f="${f}">${label} <span class="num ${f === "review" && count(f) ? "cnt-acc" : ""}">${n(count(f))}</span></button>`).join("");

  $("#screen").innerHTML = `<div class="page-shell" id="lib-root" style="--card:${S.libCard}px">
    <div class="page-body">
      <main class="lib-scroll" id="lib-scroll">
        ${updateHtml()}
        ${rootExists ? "" : `<div class="notice warn">${ICON.alert}<div class="t"><b>Složka knihovny neexistuje</b><span>${esc(root)} – vytvoří se při prvním importu, nebo vyber jinou v Nastavení.</span></div><button class="btn sm" data-act="root">Vybrat…</button></div>`}
        <div class="lib-head">
          <div class="lib-head-l">
            <h1>Knihovna</h1>
            <span class="cnt num">${n(all.length)} ${plural(all.length, "akce", "akce", "akcí")}${totalPhotos ? ` · ${n(totalPhotos)} fotek` : ""}</span>
          </div>
          <button class="btn" data-act="pick-cull" title="Akce, která v seznamu není: výsledky, vrácení nebo roztřídění">Otevřít složku…</button>
        </div>
        ${cardHtml}
        <div class="toolbar">
          <div class="tabs" role="tablist" aria-label="Zobrazit">${tabs}</div>
          <span class="grow"></span>
          <div class="limit" role="group" aria-label="Kolik akcí zobrazit">
            <span class="tabs"><button data-act="lib-limit" data-n="0" aria-pressed="${!S.libLimit}">Vše</button>
              <button data-act="lib-limit" data-n="${S.libLimit || S.libLast}" aria-pressed="${!!S.libLimit}">Posledních</button></span>
            <span class="stepper" title="Šipky ↑↓ nebo kolečko myši mění počet o 1">
              <button class="icon-btn" data-act="lib-step" data-d="-1" aria-label="O akci méně">${ICON.minus}</button>
              <input type="number" min="1" max="9999" step="1" inputmode="numeric" data-lib-limit value="${S.libLimit || S.libLast}" aria-label="Počet akcí">
              <button class="icon-btn" data-act="lib-step" data-d="1" aria-label="O akci více">${ICON.plus}</button></span>
          </div>
          <label class="search">${ICON.search}<input id="lib-search" type="text" data-search aria-label="Hledat akci" placeholder="Hledat akci" value="${esc(S.query)}"><kbd class="kbd-hint">Ctrl F</kbd></label>
          <select class="sort" data-lib-sort aria-label="Řadit akce">
            ${[["desc", "Nejnovější focení"], ["asc", "Nejstarší focení"], ["edit", "Poslední úprava"]].map(([v, l]) =>
              `<option value="${v}" ${S.libSort === v ? "selected" : ""}>${l}</option>`).join("")}</select>
          <select class="sort" data-lib-group aria-label="Seskupit akce" title="Seskupení karet (jen při řazení podle data focení)">
            ${[["year", "Po rocích"], ["month", "Po měsících"]].map(([v, l]) =>
              `<option value="${v}" ${S.libGroup === v ? "selected" : ""}>${l}</option>`).join("")}</select>
          <div class="tabs" role="group" aria-label="Zobrazení">
            <button data-act="lib-view" data-view="grid" aria-pressed="${grid}" title="Karty s mozaikou" style="padding:0 7px">${ICON.grid}</button>
            <button data-act="lib-view" data-view="list" aria-pressed="${!grid}" title="Seznam" style="padding:0 7px">${ICON.list}</button></div>
        </div>
        <div id="lib-rows"></div>
      </main>
      <aside class="lib-timeline" id="lib-timeline" aria-label="Časová osa" data-panel="timeline" data-off="1"></aside>
    </div>
    ${all.length ? `<footer class="keys" id="lib-foot"></footer>` : ""}
  </div>`;
  renderRows();
}

function renderRows() {
  const box = $("#lib-rows");
  if (!box) return;
  const all = S.init.recent.map(eventInfo);
  if (!all.length) {
    timelineOff(true);
    box.innerHTML = `<div class="empty">${ICON.photo}<b>Knihovna je zatím prázdná</b>
      <p>Vlož SD kartu, import se nabídne sám. Nebo otevři složku s fotkami, kterou už máš na disku.</p>
      <button class="btn" data-act="pick-cull" style="margin-top:6px">Otevřít složku…</button></div>`;
    return;
  }
  const q = S.query.trim().toLowerCase();
  const found = sortEvents(all.filter((r) => (S.filter === "all" || r.state === S.filter) && (!q || r.name.toLowerCase().includes(q) || r.title.toLowerCase().includes(q))));
  const rows = S.libLimit && !q ? found.slice(0, S.libLimit) : found;
  const more = found.length > rows.length ? `<div class="more"><span class="hint num">Zobrazeno ${n(rows.length)} z ${n(found.length)} akcí</span>
    <button class="btn sm" data-act="lib-limit" data-n="0">Zobrazit všechny</button></div>` : "";

  const grp = $("[data-lib-group]"); if (grp) grp.disabled = S.libView !== "grid" || S.libSort === "edit";
  if (S.libView === "grid") {
    const cnt = (k) => `${n(k)} ${plural(k, "akce", "akce", "akcí")}`;
    const groups = S.libSort === "edit" ? [["", rows]] : [...Map.groupBy(rows, (r) => r.year)];
    const grid = (list) => S.libGroup === "month"
      ? [...Map.groupBy(list, (r) => r.month)].map(([m, ms]) => `<h3 class="month" data-month-h="${esc(`${list[0].year}-${m}`)}">${MONTHS[+m - 1] || "Bez data"} <span>· ${cnt(ms.length)}</span></h3><div class="ev-grid">${ms.map(cardTile).join("")}</div>`).join("")
      : `<div class="ev-grid">${list.map(cardTile).join("")}</div>`;
    box.innerHTML = `${groups.map(([y, list]) => y
      ? `<section class="yr" id="yr-${esc(y)}"><h2 class="year">${esc(y)} <span>· ${cnt(list.length)}</span></h2>${grid(list)}</section>`
      : `<div class="ev-grid">${list.map(cardTile).join("")}</div>`).join("")}
      ${rows.length ? "" : '<p class="hint" style="padding:16px 4px">Žádná akce neodpovídá filtru.</p>'}${more}`;
    renderTimeline(rows);
    coverObserve();
    renderSel();
    return;
  }

  timelineOff(true);
  box.innerHTML = `<div class="table" role="table" aria-label="Akce">
    <div class="tr head" role="row">
      <span role="columnheader"><input type="checkbox" data-act="lib-sel-toggle" aria-label="Vybrat všechny"></span>
      <span role="columnheader">Akce</span>
      <span role="columnheader">Focení</span>
      <span role="columnheader" class="head-legend">Výsledek <span><i class="b-good"></i>výběr</span><span><i class="b-unsure"></i>nejisté</span><span><i class="b-delete"></i>vyřazené</span></span>
      <span role="columnheader">Stav</span>
      <span role="columnheader" style="text-align:right">Další krok</span>
    </div>
    ${rows.map(rowHtml).join("") || '<p class="hint" style="padding:16px">Žádná akce neodpovídá filtru.</p>'}</div>${more}`;
  renderSel();
}

// Časová osa je postranní panel jako ostatní; data-off ji schová i s táhlem (seznam, řazení podle úprav).
function timelineOff(off) {
  const tl = $("#lib-timeline");
  if (!tl) return;
  tl.dataset.off = off ? 1 : "";
  if (tl._handle) panelState(tl);
}

const tlMarks = (k) => $("#lib-timeline")?.querySelectorAll("[data-tl]").forEach((b) => {
  b.classList.toggle("on", b.classList.contains("yr-btn") ? k.startsWith(`${b.dataset.tl}-`) || k === b.dataset.tl : k === b.dataset.tl);
});

let tlLock = 0;
function renderTimeline(rows) {
  const tl = $("#lib-timeline"), sc = $("#lib-scroll");
  if (!tl || !sc) return;
  const show = S.libView === "grid" && S.libSort !== "edit" && rows.length >= 5;
  timelineOff(!show);
  if (!show) return;
  const byY = new Map();
  for (const r of rows) {
    if (!r.year) continue;
    if (!byY.has(r.year)) byY.set(r.year, { n: 0, ms: new Set() });
    const y = byY.get(r.year); y.n++;
    if (r.month) y.ms.add(r.month);
  }
  const firstKey = rows[0]?.year ? `${rows[0].year}-${rows[0].month}` : "";
  if (!S.activeTimeline || !rows.some((r) => `${r.year}-${r.month}` === S.activeTimeline)) S.activeTimeline = firstKey;
  // Jen měsíce, ve kterých nějaká akce je – prázdné měsíce se nevykreslí.
  tl.innerHTML = `<h2>Časová osa</h2>${[...byY.entries()].map(([y, { n: cnt, ms }]) => `<div class="tl-year">
    <button class="yr-btn" data-act="tl-jump" data-tl="${esc(y)}"><span class="tl-lbl">${esc(y)}</span><span class="num">${n(cnt)}</span></button>
    ${[...ms].map((m) => { const name = MONTHS[+m - 1]; return name ? `<button class="tl-month" data-act="tl-jump" data-tl="${esc(`${y}-${m}`)}" title="${name} ${esc(y)}" aria-label="${name} ${esc(y)}"><i></i><span class="tl-lbl">${name}</span></button>` : ""; }).join("")}</div>`).join("")}`;
  tlMarks(S.activeTimeline);

  if (!sc.dataset.tlBound) {
    sc.dataset.tlBound = 1;
    sc.addEventListener("scroll", () => {
      const rail = $("#lib-timeline");
      if (!rail || rail.hidden || Date.now() < tlLock) return; // po kliknutí na osu nech vybraný měsíc, dokud dojíždí scroll
      const topY = sc.getBoundingClientRect().top + 90;
      const cards = sc.querySelectorAll("[data-month]");
      let active = "";
      for (const el of cards) { if (el.getBoundingClientRect().top <= topY) active = el.dataset.month; }
      if (!active && cards[0]) active = cards[0].dataset.month;
      if (!active || active === S.activeTimeline) return;
      S.activeTimeline = active;
      tlMarks(active);
    }, { passive: true });
  }
}

const pickHtml = (r) => `<input type="checkbox" class="pick" data-act="lib-pick" data-pick data-path="${esc(r.path)}" aria-label="Vybrat: ${esc(r.title)}">`;
const doneBtn = (r) => r.state !== "ok" || r.manual
  ? `<button class="icon-btn sm done-btn" data-act="lib-done-one" data-path="${esc(r.path)}" aria-pressed="${!!r.manual}"
      title="${r.manual ? "Označeno jako hotové · kliknutím vrátíš" : "Označit jako hotové"}"
      aria-label="${r.manual ? "Zrušit označení hotové" : "Označit jako hotové"}: ${esc(r.title)}">${ICON.done}</button>` : "";

function renderSel() {
  const sel = S.libSel;
  document.querySelectorAll("[data-pick]").forEach((x) => { x.checked = sel.has(x.dataset.path); x.closest(".ev, .tr")?.classList.toggle("picked", x.checked); });
  $("#lib-scroll")?.classList.toggle("selecting", sel.size > 0);
  const foot = $("#lib-foot"); if (!foot) return;
  const k = sel.size, recs = S.init.recent.filter((r) => sel.has(r.path));
  if (foot.classList.contains("bulk") !== k > 0) foot.animate({ opacity: [0, 1] }, { duration: 160, easing: EASE });
  foot.className = k ? "keys bulk" : "keys";
  if (k) {
    foot.innerHTML = `<b class="num" style="font-weight:600">${n(k)} ${plural(k, "vybraná akce", "vybrané akce", "vybraných akcí")}</b>
      <span class="grow"></span>
      <button class="btn ghost sm" data-act="lib-sel-none">Zrušit výběr <kbd style="margin-left:4px">Esc</kbd></button>
      ${recs.some((r) => r.manual) ? '<button class="btn sm" data-act="lib-done" data-done="">Zrušit označení</button>' : ""}
      <button class="btn primary sm" data-act="lib-done" data-done="1" ${recs.some((r) => !r.manual) ? "" : "disabled"}>Označit jako hotové</button>`;
  } else {
    foot.innerHTML = `<span>Klik na kroužek vybere akci · Shift rozsah · Ctrl A vše</span>
      <span class="grow"></span>
      ${S.libView === "grid" ? `<label class="row nowrap" style="gap:8px">Velikost
        <input type="range" min="180" max="360" step="5" value="${S.libCard}" style="width:110px;--pct:${rngPct(S.libCard, 180, 360)}" data-lib-card aria-label="Velikost karet akcí"></label>` : ""}
      <button class="icon-btn sm" data-act="shortcuts" title="Klávesové zkratky (?)" aria-label="Klávesové zkratky">${ICON.help}</button>`;
  }
}

function libPick(path, range) {
  const sel = S.libSel, on = !sel.has(path);
  const shown = [...document.querySelectorAll("[data-pick]")].map((x) => x.dataset.path);
  const [a, b] = [shown.indexOf(S.libAnchor), shown.indexOf(path)].sort((x, y) => x - y);
  for (const p of range && a >= 0 ? shown.slice(a, b + 1) : [path]) on ? sel.add(p) : sel.delete(p);
  S.libAnchor = path; renderSel();
}

async function setDone(paths, done) {
  const r = await call("set_done", paths, done); if (!r) return;
  for (const ev of S.init.recent) if (ev.path in r.done) ev.manual = r.done[ev.path];
  S.lastDone = { paths, done }; S.libSel.clear();
  renderLibrary();
  const k = paths.length, what = `${n(k)} ${plural(k, "akce", "akce", "akcí")}`;
  toast(done ? `Označeno jako hotové: ${what}` : `Zrušeno označení: ${what}`, true, { act: "lib-done-undo", label: "Zpět" });
}

function rowHtml(r) {
  const s = r.summary;
  let split = '<span style="color:var(--t3)">–</span>';
  if (s && s.total) {
    const rest = s.untouched || s.unsure;
    split = `<span class="split-bar" aria-hidden="true">
        ${s.good ? `<span class="b-good" style="flex:${s.good} 1 0"></span>` : ""}
        ${rest ? `<span class="b-unsure" style="flex:${rest} 1 0"></span>` : ""}
        ${s.delete ? `<span class="b-delete" style="flex:${s.delete} 1 0"></span>` : ""}</span>
      <span class="num" style="font-size:12px;color:var(--t3)">${s.untouched
        ? `${n(s.untouched)} bez hodnocení · ${n(s.delete)} ke smazání`
        : `${n(s.good)} · ${n(s.unsure)} · ${n(s.delete)}`}</span>`;
  }
  const stHtml = r.state === "review" ? `<span class="ev-status st-review"><span class="sdot"></span>${esc(r.status)}</span>`
    : r.state === "none" ? `<span class="st-none">○ ${esc(r.status)}</span>` : `<span class="st-ok">✓ ${esc(r.status)}</span>`;
  return `<div class="tr ${r.state === "ok" ? "done" : ""}" role="row">
    <span role="cell">${pickHtml(r)}</span>
    <span class="cell" role="cell"><span class="name">${esc(r.title)}</span><span class="path">${esc(r.short)}</span></span>
    <span class="cell" role="cell"><span>${esc(r.date)}</span><span class="num" style="color:var(--t3)">${s ? `${n(s.total)} fotek` : ""}</span></span>
    <span class="cell" role="cell" style="gap:5px">${split}</span>
    <span class="cell" role="cell">${stHtml}</span>
    <span class="act" role="cell">
      ${r.culled ? `<button class="btn sm" data-act="review" data-path="${esc(r.path)}">Zkontrolovat</button>`
                 : `<button class="btn sm" data-act="cull" data-path="${esc(r.path)}">Roztřídit</button>`}
      ${doneBtn(r)}<button class="icon-btn sm" data-act="menu" data-path="${esc(r.path)}" data-culled="${r.culled ? 1 : ""}" data-delete="${s?.delete ? 1 : ""}" data-summary="${r.results ? 1 : ""}"
        aria-label="Další akce: ${esc(r.title)}" aria-haspopup="menu">${ICON.more}</button></span></div>`;
}

function cardTile(r) {
  const s = r.summary, next = r.culled ? "Zkontrolovat →" : "Roztřídit →";
  const meta = [r.date, s ? `${n(s.total)} fotek` : ""].filter(Boolean).join(" · ");
  const flag = r.state === "review" ? "Ke kontrole" : "";
  const stHtml = r.state === "review" ? `<span class="ev-status st-review"><span class="sdot"></span>${esc(r.status)}</span>`
    : r.state === "none" ? `<span class="ev-status st-none">○ ${esc(r.status)}</span>` : `<span class="ev-status st-ok">✓ ${esc(r.status)}</span>`;
  return `<div class="ev ${r.state === "ok" ? "done" : ""}" data-month="${esc(`${r.year}-${r.month}`)}">${pickHtml(r)}
    <button class="mosaic" data-act="${r.culled ? "review" : "cull"}" data-path="${esc(r.path)}" data-cover="${esc(r.path)}"
      aria-label="${r.culled ? "Zkontrolovat" : "Roztřídit"}: ${esc(r.title)}">${coverImgs(r.path)}${flag ? `<span class="flag st-review" aria-hidden="true">${flag}</span>` : ""}<span class="next" aria-hidden="true">${next}</span></button>
    <div class="ev-meta">
      <span class="ev-title"><span class="name" title="${esc(r.short)}">${esc(r.title)}</span>
        ${doneBtn(r)}<button class="icon-btn sm" data-act="menu" data-path="${esc(r.path)}" data-culled="${r.culled ? 1 : ""}" data-delete="${s?.delete ? 1 : ""}" data-summary="${r.results ? 1 : ""}"
          aria-label="Další akce: ${esc(r.title)}" aria-haspopup="menu">${ICON.more}</button></span>
      <span class="hint num">${esc(meta)}</span>
      ${stHtml}</div></div>`;
}

const covers = new Map();
const coverWanted = new Set(); let coverLoading = 0, coverObs = null;
const coverImgs = (path, fresh) => (covers.get(path) || []).map((src) => `<img alt="" src="${src}"${fresh ? ' class="in"' : ""}>`).join("");

function coverObserve() {
  coverObs?.disconnect(); coverWanted.clear();
  coverObs = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const p = e.target.dataset.cover;
      if (e.isIntersecting && !covers.has(p)) coverWanted.add(p); else coverWanted.delete(p);
    }
    coverPump();
  }, { root: $("#lib-scroll"), rootMargin: "400px 0px" });
  document.querySelectorAll("[data-cover]").forEach((t) => { if (!covers.has(t.dataset.cover)) coverObs.observe(t); });
}

async function coverPump() {
  while (coverLoading < 2 && coverWanted.size) {
    const path = coverWanted.values().next().value; coverWanted.delete(path); coverLoading++;
    (async () => {
      const ids = (await window.pywebview.api.covers(path).catch(() => null)) || [];
      const res = await Promise.all(ids.map((id) => window.pywebview.api.thumb(path, id, 480).catch(() => ({}))));
      covers.set(path, res.map((r) => r.src).filter(Boolean));
      const m = document.querySelector(`[data-cover="${CSS.escape(path)}"]`);
      if (m) m.insertAdjacentHTML("afterbegin", coverImgs(path, true));
    })().finally(() => { coverLoading--; coverPump(); });
  }
}

function setLimit(v) {
  const x = Math.floor(+v);
  S.libLimit = Number.isFinite(x) && x > 0 ? Math.min(x, 9999) : 0;
  if (S.libLimit) S.libLast = S.libLimit;
  localStorage.setItem("fotosort.libLimit", S.libLimit);
  localStorage.setItem("fotosort.libLast", S.libLast);
  const [all, last] = document.querySelectorAll('.limit [data-act="lib-limit"]');
  if (all) { all.setAttribute("aria-pressed", !S.libLimit); last.setAttribute("aria-pressed", !!S.libLimit); last.dataset.n = S.libLast; }
  const inp = $("[data-lib-limit]"); if (inp && document.activeElement !== inp) inp.value = S.libLast;
  renderRows();
}

function updateHtml() {
  const u = S.update;
  if (!u || !u.available) return "";
  const list = (u.changes || []).map((c) => `<li>${esc(c)}</li>`).join("");
  return `<div class="notice" role="status"><div class="t"><b>Je k dispozici nová verze Fotosortu</b>
      <span>${u.version ? `Verze ${esc(u.version)} (máš ${esc(S.init.version)})` : `${n(u.available)} ${plural(u.available, "změna", "změny", "změn")}`}. Stáhne se z GitHubu a appka se sama restartuje.</span>
      ${list ? `<ul>${list}</ul>` : ""}
      ${u.blocked ? `<span class="st-warn">${esc(u.blocked)}</span>` : ""}</div>
    <button class="btn primary" data-act="update" ${u.blocked || S.updating ? "disabled" : ""}>${S.updating ? "Aktualizuji…" : "Aktualizovat a restartovat"}</button></div>`;
}

// Kontrola na pozadí: start nečeká (git fetch / GitHub API trvá), chyba sítě se ukáže jen v Nastavení.
async function checkUpdate() {
  S.update = { checking: true }; refreshUpdate();
  S.update = await window.pywebview.api.check_update()
    .catch((e) => ({ available: 0, reason: `Aktualizace nejde zkontrolovat: ${e.message || e}` }));
  refreshUpdate();
}

function refreshUpdate() { if (S.screen === "library" || S.screen === "settings") render(); else topbar(); }

function uninstallDialog() {
  modal(`<div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t" aria-describedby="dlg-d">
    <h2 id="dlg-t">Odinstalovat Fotosort?</h2>
    <p id="dlg-d">Aplikace se zavře a odinstaluje. Knihovna fotek ani fotky v ní se nezmění.</p>
    ${toggle('id="un-data"', false, "", "Smazat i nastavení a AI modely", `Včetně tvých natrénovaných modelů (${esc(S.init.dataDir)}). Když je necháš, nová instalace je převezme.`)}
    <div class="dlg-foot"><button class="btn ghost" data-act="close-modal">Nechat</button>
      <button class="btn danger-solid" data-act="do-uninstall">Odinstalovat</button></div></div>`);
}

// Přepínač s popiskem: na klik reaguje jen pilulka, popisek je obyčejný text (aria-labelledby).
let swN = 0;
const toggle = (attrs, on, dis, title, sub) => { const id = `sw${++swN}`;
  return `<div class="sw-row"><span id="${id}"><span class="sw-title">${title}</span>${sub ? `<span class="sw-sub">${sub}</span>` : ""}</span>
    <input type="checkbox" class="switch" role="switch" aria-labelledby="${id}" ${attrs} ${on ? "checked" : ""} ${dis || ""}></div>`; };

let menuFrom = null;
function openMenu(btn) {
  closeMenu();
  const p = esc(btn.dataset.path), r = btn.getBoundingClientRect();
  const m = document.createElement("div");
  m.className = "menu"; m.id = "menu"; m.setAttribute("role", "menu");
  m.innerHTML = `<button role="menuitem" data-act="open" data-path="${p}">Otevřít v Průzkumníku</button>
    ${S.init?.lightroom ? '<button role="menuitem" data-act="lightroom">Otevřít v Lightroomu</button>' : ""}
    ${btn.dataset.delete ? `<button role="menuitem" data-act="open" data-path="${p}\\_ke_smazani">Otevřít _ke_smazani</button>` : ""}
    ${btn.dataset.summary && S.screen !== "done" ? `<button role="menuitem" data-act="results" data-path="${p}">Souhrn třídění</button>` : ""}
    <button role="menuitem" data-act="similar" data-path="${p}">Podobné záběry v 5 ★…</button>
    ${btn.dataset.culled ? `<div class="msep"></div><button role="menuitem" class="danger-item" data-act="undo" data-path="${p}">Vrátit třídění…</button>` : ""}`;
  $("#modal").append(m);
  const top = Math.min(window.innerHeight - m.offsetHeight - 10, r.bottom + 6);
  const left = Math.max(8, r.right - m.offsetWidth);
  m.style.top = `${top}px`; m.style.left = `${left}px`;
  menuFrom = btn; btn.setAttribute("aria-expanded", "true");
  m.querySelector("button")?.focus();
}
function closeMenu(refocus = false) {
  const m = $("#menu"); if (!m) return;
  m.remove(); menuFrom?.removeAttribute("aria-expanded");
  if (refocus) menuFrom?.focus();
  menuFrom = null;
}

// --- import (chronologické karty akcí se dny a vodorovnou oranžovou čárou) ------------------

async function startImport(card) {
  S.scan = null; S.scanCard = card; S.scanError = ""; S.preview = null; go("import");
  const r = await call("scan", card);
  if (!r) { S.scanError = "Kartu se nepodařilo přečíst. Zkontroluj, že je čtečka připojená, a zkus to znovu."; render(); return; }
  S.scan = r; S.cuts = new Set(r.cuts); S.names = []; dayCache.clear();
  render(); refreshPreview();
}

function importDayGroups(sc) {
  const out = [];
  let cur = [];
  sc.days.forEach((d, i) => {
    if (i > 0 && S.cuts.has(i)) { out.push(cur); cur = []; }
    cur.push({ ...d, index: i });
  });
  if (cur.length) out.push(cur);
  return out;
}

function renderImport() {
  topbar();
  const sc = S.scan, cards = S.init.cards;
  const page = (inner) => { $("#screen").innerHTML = `<div class="page-shell"><main class="scroll-main"><div class="center-wrap">${inner}</div></main></div>`; };
  if (!sc && !S.scanCard) {
    return page(`<div class="empty">${ICON.card}<b>Žádná karta není vložená</b><p>Vlož SD kartu do čtečky. Poznám ji podle složky DCIM a import se nabídne sám.</p>
      ${cards.length ? `<button class="btn primary" data-act="import" data-card="${esc(cards[0].path)}" style="margin-top:6px">Načíst kartu ${esc(cards[0].label)}</button>` : ""}</div>`);
  }
  if (!sc) {
    return page(S.scanError
      ? `<div class="notice bad" role="alert">${ICON.alert}<div class="t"><b>Kartu se nepodařilo přečíst</b><span>${esc(S.scanError)}</span></div>
          <button class="btn" data-act="import" data-card="${esc(S.scanCard)}">Zkusit znovu</button></div>`
      : `<div class="stack" style="gap:16px"><div class="loading"><span class="spinner"></span><span>Čtu data fotek z karty…</span></div>
          <div class="skel-grid">${Array.from({ length: 6 }, () => '<div class="skel-card"><div class="skel-box"></div><div class="skel-line"></div><div class="skel-line short"></div></div>').join("")}</div></div>`);
  }
  if (!sc.days.length) {
    return page(`<div class="empty">${ICON.photo}<b>Všechno z karty už je v knihovně</b>
      <p>Na kartě je ${n(sc.total)} snímků a všechny už jsou importované.</p>
      <button class="btn" data-act="mod" data-mod="library" style="margin-top:6px">Zpět do knihovny</button></div>`);
  }

  $("#screen").innerHTML = `<div class="page-shell"><div class="page-body">
    <main class="scroll-main"><div class="center-wrap">
      <div class="row" style="align-items:baseline;gap:12px">
        <h1>Karta ${esc(sc.label)}</h1>
        <span class="hint num">${n(sc.photos)} nových fotek${sc.pairs ? ` (${n(sc.pairs)} párů RAW + JPG)` : ""}${sc.videos ? ` a ${n(sc.videos)} videí` : ""} · ${n(sc.old)} už v knihovně přeskočím</span>
      </div>
      <div class="stack" style="gap:12px">
        <div class="row" style="align-items:baseline;gap:10px">
          <b id="imp-ev-count">${esc(eventsTitle())}</b>
          <span class="hint">Předěl jsem dal po ≥ ${n(sc.gap)} ${plural(sc.gap, "dni", "dnech", "dnech")} bez focení. Kliknutím na nůžky mezi dny ho přesuneš nebo přidáš.</span>
        </div>
        <div id="events" class="stack" style="gap:12px"></div>
      </div>
      ${sc.guessed ? `<div class="notice warn">${ICON.alert}<div class="t"><span>${n(sc.guessed)} souborů nemá datum ve fotce – beru datum souboru, může být nepřesné.</span></div></div>` : ""}
    </div></main>
    <aside class="aside" id="import-side" data-panel="side"></aside>
  </div></div>`;
  renderEvents();
  renderImportSide();
  dayThumbs();
}

function eventsTitle() {
  const c = S.cuts.size + 1;
  return `${plural(c, "Vznikne", "Vzniknou", "Vznikne")} ${c} ${plural(c, "akce", "akce", "akcí")}`;
}

function renderEvents() {
  const evBox = $("#events"), sc = S.scan;
  if (!evBox || !sc) return;
  const groups = importDayGroups(sc);
  S.names.length = groups.length;

  evBox.innerHTML = groups.map((days, i) => {
    const val = S.names[i] || "";
    const bad = /[\\/:*?"<>|]/.exec(val)?.[0];
    const lastDay = days[days.length - 1];
    const cutAfter = lastDay.index + 1 < sc.days.length ? lastDay.index + 1 : null;
    const gap = lastDay.gap_after || 0;
    const daysHtml = days.map((d, j) => `
      ${j > 0 ? `<button class="inner-cut" data-act="cut" data-i="${d.index}" title="Rozdělit tady na novou akci" aria-label="Rozdělit tady na novou akci">
          <span class="dash"></span>${ICON.scissors}<span class="dash"></span></button>` : ""}
      <div class="daycol"><div class="lbl"><b>${esc(d.label)}</b><span class="num">${n(d.count)}</span></div>
        <div class="strip" data-day="${d.index}">${dayImgs(d.index)}</div></div>`).join("");

    const divider = cutAfter != null ? `
      <button class="event-divider" data-act="cut" data-i="${cutAfter}" title="Kliknutím spojíš akce zpět do jedné">
        <span class="hline"></span>
        <span class="pill">${ICON.scissors}<span>Nová akce${gap ? ` · ${n(gap)} ${plural(gap, "den", "dny", "dnů")} pauza` : " · rozděleno"} · kliknutím spojíš</span></span>
        <span class="hline"></span>
      </button>` : "";

    return `<div class="imp-card">
        <div class="imp-card-head">
          <div class="stack" style="gap:2px"><span class="ev-title-lbl" data-ev-title="${i}">Akce ${i + 1}</span>
            <span class="hint num" data-ev-meta="${i}">${n(days.length)} ${plural(days.length, "den", "dny", "dnů")}</span></div>
          <div class="stack" style="gap:4px;min-width:0">
            <input type="text" class="${bad ? "invalid" : ""}" style="height:36px" data-name="${i}" value="${esc(val)}"
              aria-label="Název akce ${i + 1}" placeholder="Název akce, např. Norsko">
            <span class="${bad ? "field-err" : "hint"}" data-ev-path="${i}">${bad ? `Znak ${esc(bad)} v názvu složky nejde.` : "Počítám cílovou složku…"}</span>
          </div>
        </div>
        <div class="imp-days">${daysHtml}</div>
      </div>${divider}`;
  }).join("");
}

function renderImportSide() {
  const side = $("#import-side"); if (!side || !S.scan) return;
  const p = S.preview, sc = S.scan;
  const groups = importDayGroups(sc);
  (p?.events || []).forEach((e, i) => {
    const t = document.querySelector(`[data-ev-title="${i}"]`); if (t) t.textContent = `Akce ${i + 1} · ${e.range}`;
    const m = document.querySelector(`[data-ev-meta="${i}"]`);
    if (m) m.textContent = `${n(e.photos)} fotek${e.videos ? ` · ${n(e.videos)} ${plural(e.videos, "video", "videa", "videí")}` : ""} · ${size(e.bytes)}`;
    const bad = /[\\/:*?"<>|]/.exec(S.names[i] || "")?.[0];
    const lp = document.querySelector(`[data-ev-path="${i}"]`);
    if (lp && !bad) lp.textContent = S.names[i]?.trim() ? `Složka: ${e.path}` : `Bez názvu: ${e.path}`;
  });
  const baseDir = p?.events[0]?.path.split(/[\\/]/).slice(0, -1).join("\\") || S.init.root;
  const hasInvalid = S.names.slice(0, groups.length).some((x) => /[\\/:*?"<>|]/.test(x || ""));
  const sortOn = S.opts.sort;

  side.innerHTML = `
    <h2>Po importu</h2>
    <section class="stack" style="gap:6px">
      <span class="hint">Kam</span>
      <div class="row nowrap" style="justify-content:space-between"><span style="font-size:13px;font-weight:500;overflow:hidden;text-overflow:ellipsis">${esc(baseDir)}</span>
        <button class="btn ghost sm" style="height:24px;padding:0 6px" data-act="root">Změnit</button></div>
      <span class="hint">V každé akci vznikne _vyber (do Lightroomu), _upraveno a _ke_smazani.</span>
    </section>
    <section class="stack" style="gap:14px;padding-top:16px;border-top:1px solid var(--line)">
      <span class="hint">Třídění</span>
      ${toggle('data-opt="sort"', sortOn, "", "Roztřídit hned po importu", "Jinak jen zkopíruju a třídit můžeš později.")}
      <div class="imp-sort-opts ${sortOn ? "" : "dim"}">${optsHtml()}</div>
    </section>
    <span class="grow"></span>
    <div class="stack" style="gap:12px;padding-top:16px;border-top:1px solid var(--line)">
      ${p && !p.enough ? `<div class="notice bad" role="alert"><div class="t"><span>Na disku není dost místa: potřeba ${size(p.needed)}, volno ${size(p.free)}.</span></div></div>`
        : `<div class="stack" style="gap:6px"><div class="row nowrap" style="justify-content:space-between;font-size:12px;color:var(--t3)">
            <span class="num">${p ? `Zabere ${size(p.needed)}` : "Počítám…"}</span>
            <span class="num">${p ? `volné ${size(p.free)}` : ""}</span></div>
          <span class="track"><span style="width:${p ? Math.max(2, Math.min(100, (p.needed / p.free) * 100)) : 0}%;background:var(--t2)"></span></span></div>`}
      <button class="btn primary big" style="width:100%" data-act="run-import" ${p && p.enough && !hasInvalid ? "" : "disabled"}>
        ${sortOn ? `Importovat a roztřídit ${n(sc.photos)} fotek` : `Importovat ${n(sc.photos)} fotek`}</button>
    </div>`;
  panels();
}

const dayCache = new Map();
const dayImgs = (i, fresh) => (dayCache.get(i) || ["", "", ""]).map((src) => (src ? `<img alt="" src="${src}"${fresh ? ' class="in"' : ""}>` : "<i></i>")).join("");
async function dayThumbs() {
  const sc = S.scan;
  for (let i = 0; i < sc.days.length; i++) {
    if (dayCache.has(i)) continue;
    const r = (await window.pywebview.api.day_thumbs(i).catch(() => null)) || [];
    if (S.scan !== sc) return;
    dayCache.set(i, r);
    const box = document.querySelector(`[data-day="${i}"]`); if (box) box.innerHTML = dayImgs(i, true);
  }
}

let previewTimer;
function refreshPreview(delay = 0) {
  clearTimeout(previewTimer);
  previewTimer = setTimeout(async () => {
    const r = await call("preview", [...S.cuts], Array.from(S.names, (x) => x || ""));
    if (r) { S.preview = r; renderImportSide(); }
  }, delay);
}


function optsHtml() {
  const o = S.opts, dis = S.init.ai ? "" : "disabled", models = S.init.models || [];
  const select = models.length ? `<label class="field">Model
      <select data-model-select ${dis}><option value="">LAION · obecný model</option>
        ${models.map((x) => `<option value="${esc(x.id)}" ${x.active ? "selected" : ""}>${esc(x.name)}${x.auc != null ? ` · AUC ${dec(x.auc)}` : ""}</option>`).join("")}</select></label>` : "";
  return `${select}
    ${toggle('data-opt="ai"', o.ai && S.init.ai, dis, "AI hodnocení a zavřené oči", S.init.ai ? "Bez něj jen ostrost, série a expozice." : "Není nainstalované – proběhne jen technická kontrola.")}
    ${toggle('data-opt="categories"', o.categories, dis, "Klíčová slova podle obsahu", "Lidé, krajina, zvířata… do XMP.")}
    <div class="field">Přísnost
      <div class="tabs" role="radiogroup" aria-label="Přísnost" style="display:flex">${[1, 2, 3].map((v) =>
        `<button role="radio" style="flex:1;justify-content:center" aria-checked="${o.strictness === v}" aria-selected="${o.strictness === v}" data-act="strict" data-v="${v}" ${dis}>${STRICT[v][0]}</button>`).join("")}</div>
      <span class="hint">${STRICT[o.strictness][1]}</span></div>`;
}

// --- modely ---------------------------------------------------------------------------------

function renderModels() {
  topbar();
  const list = S.init.models || [], ai = S.init.ai, m = S.init.model;
  const laion = list.find((x) => x.laion_auc != null)?.laion_auc;
  const bar = (auc, on) => (auc == null ? "" : `<span class="track ${on ? "" : "dim"}"><span style="width:${Math.max(4, Math.min(100, (auc - 0.5) * 300))}%"></span></span>`);
  const meta = (x) => [x.date ? new Date(x.date).toLocaleDateString("cs-CZ") : "",
    x.photos != null ? `${n(x.photos)} fotek z ${n(x.trained_events)} akcí` : "", x.criteria_text || ""].filter(Boolean).join(" · ");
  const rows = list.map((x) => `<div class="mrow">
      <input type="radio" name="model" data-model="${esc(x.id)}" ${x.active ? "checked" : ""} aria-label="Použít ${esc(x.name)}">
      <span class="stack" style="gap:2px;min-width:0"><span class="row nowrap" style="gap:6px">
          <input type="text" class="mname" data-rename="${esc(x.id)}" value="${esc(x.name)}" aria-label="Název modelu" title="Kliknutím přejmenuješ">
          ${x.active ? '<span class="mtag">Používá se</span>' : x.better === false ? '<span class="mtag warn">Méně přesný než LAION</span>' : ""}</span>
        <span class="meta">${esc(meta(x))}</span></span>
      <span class="auc"><span style="width:34px">${dec(x.auc)}</span>${bar(x.auc, x.active)}</span>
      <span style="text-align:right"><button class="btn ghost sm" data-act="delete-model" data-id="${esc(x.id)}" data-name="${esc(x.name)}"
        ${x.active ? 'disabled title="Používaný model nejde smazat, nejdřív přepni na jiný"' : ""}>Smazat…</button></span></div>`).join("");
  const j = S.job;
  $("#screen").innerHTML = `<div class="page-shell"><div class="page-body">
    <main class="scroll-main"><div class="center-wrap narrow">
      <div class="row" style="align-items:baseline;gap:12px"><h1>Modely</h1>
        <span class="hint">Model určuje, které fotky jdou do výběru.</span></div>
      ${ai ? "" : `<div class="notice warn">${ICON.alert}<div class="t"><span>AI není nainstalovaná (viz README). Třídění poběží jen s technickou kontrolou a trénink nejde spustit.</span></div></div>`}
      <div class="mcard" role="radiogroup" aria-label="Model pro třídění">
        <div class="mrow head"><span></span><span>Model</span><span>Přesnost (AUC)</span><span></span></div>
        ${rows}
        <div class="mrow"><input type="radio" name="model" data-model="" id="m-laion" ${m ? "" : "checked"}>
          <label for="m-laion" class="stack" style="gap:2px;cursor:pointer"><span class="row nowrap" style="gap:6px"><b style="font-weight:600">LAION</b>${m ? "" : '<span class="mtag">Používá se</span>'}</span>
            <span class="meta">Obecný model bez tréninku</span></label>
          <span class="auc"><span style="width:34px">${dec(laion)}</span>${bar(laion, !m)}</span><span></span></div>
      </div>
      <p class="hint">AUC je šance, že tvoje vybraná fotka dostane vyšší skóre než nevybraná. 0,50 je náhoda, 1,00 dokonalý model. Měří se na akcích, které model při tréninku neviděl.</p>
    </div></main>
    <aside class="aside" aria-labelledby="novy" data-panel="side">
      <h2 id="novy">Nový trénink</h2>
      ${trainForm(ai && !j)}
      <span class="grow"></span>
      <div class="stack" style="gap:8px;padding-top:14px;border-top:1px solid var(--line)">
        <button class="btn primary big" style="width:100%" data-act="train" ${ai && !j && hasPositive(S.train.crit) ? "" : "disabled"}>${j ? `Úloha běží${j.total ? ` · ${jobPct(j)} %` : "…"}` : list.length ? "Natrénovat nový model" : "Natrénovat"}</button>
        <span class="hint" style="text-align:center">Starší modely zůstanou. Nový se zapne, jen když bude přesnější než LAION.</span>
      </div>
    </aside>
  </div></div>`;
}

const POSITIVE = ["exports", "narrow", "min_rating", "flag", "restored"];
const hasPositive = (c) => POSITIVE.some((k) => c[k]);

function trainForm(on) {
  if (!S.train) S.train = { crit: { ...S.init.criteria, ...(S.init.models?.[0]?.criteria || {}) }, name: "" };
  const c = S.train.crit, years = S.init.years || [], dis = on ? "" : "disabled";
  const [from, to] = c.years || [years[0], years[years.length - 1]];
  const sw = (k, label, hint) => toggle(`data-crit="${k}"`, c[k], dis, label, hint);
  const yearSel = (k, val) => `<select data-crit="${k}" ${dis} aria-label="${k === "from" ? "Od roku" : "Do roku"}" style="flex:1">
    ${years.map((y) => `<option ${y === val ? "selected" : ""}>${y}</option>`).join("")}</select>`;
  return `<div class="stack" style="gap:16px">
    <label class="field">Název modelu
      <input type="text" data-train-name value="${esc(S.train.name)}" placeholder="Model ${(S.init.models || []).length + 1} · dnešní datum" maxlength="60" ${dis}></label>
    <fieldset class="crit"><legend>Vybraná fotka je (stačí jedno)</legend>
      ${sw("exports", "Export v _upraveno", "Fotky, které jsi upravil.")}
      ${sw("narrow", "Ve složce _vyber\\uzke", "Tvůj užší výběr.")}
      <div class="sw-row" style="cursor:default">
        <span><span class="row nowrap" style="gap:8px"><span class="sw-title">Hodnocení</span>
          <select data-crit="min_rating" ${dis || (c.min_rating ? "" : "disabled")} aria-label="Kolik hvězdiček" style="width:auto;height:26px;font-size:12px">
            <option value="4" ${c.min_rating === 4 ? "selected" : ""}>aspoň 4 ★</option>
            <option value="5" ${c.min_rating !== 4 ? "selected" : ""}>5 ★</option></select></span>
          <span class="sw-sub">Z katalogu Lightroomu.</span></span>
        <input type="checkbox" class="switch" role="switch" aria-label="Hodnocení" data-crit="stars" ${c.min_rating ? "checked" : ""} ${dis}>
      </div>
      ${sw("flag", "Vlajka „vybráno“", "Z katalogu Lightroomu.")}
      ${sw("restored", "Vrácená při kontrole", "AI ji vyřadila a tys ji vrátil.")}
      ${hasPositive(c) ? "" : '<span class="field-err">Zapni aspoň jedno, jinak se model nemá z čeho učit.</span>'}
    </fieldset>
    <fieldset class="crit" style="padding-top:14px;border-top:1px solid var(--line)"><legend>Nevybraná fotka je zbytek _vyber</legend>
      ${sw("rejected", "A k tomu fotky v _ke_smazani", "Co vyřadilo třídění nebo ty při kontrole.")}
    </fieldset>
    ${years.length > 1 ? `<fieldset class="crit" style="padding-top:14px;border-top:1px solid var(--line)"><legend>Akce z let</legend>
      <div class="row nowrap" style="gap:8px">${yearSel("from", from)}<span class="hint">až</span>${yearSel("to", to)}</div>
      <span class="hint">Když se tvůj vkus změnil, nech jen poslední roky.</span></fieldset>` : ""}
  </div>`;
}

function setCrit(t) {
  const c = S.train.crit, k = t.dataset.crit, years = S.init.years || [];
  if (k === "stars") c.min_rating = t.checked ? 5 : 0;
  else if (k === "min_rating") c.min_rating = +t.value;
  else if (k === "from" || k === "to") {
    const [a, b] = c.years || [years[0], years[years.length - 1]];
    const y = k === "from" ? [+t.value, b] : [a, +t.value];
    y.sort((p, q) => p - q);
    c.years = y[0] <= years[0] && y[1] >= years[years.length - 1] ? null : y;
  } else c[k] = t.checked;
  render();
  $(`[data-crit="${k}"]`)?.focus();
}

function deleteModelDialog(id, name) {
  modal(`<div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t" aria-describedby="dlg-d">
    <h2 id="dlg-t">Smazat model „${esc(name)}“?</h2>
    <p id="dlg-d">Model se smaže natrvalo. Fotky ani ostatní modely se nezmění, a když ho budeš chtít zpátky, stačí natrénovat znovu.</p>
    <div class="dlg-foot"><button class="btn ghost" data-act="close-modal">Nechat</button>
      <button class="btn danger-solid" data-act="do-delete-model" data-id="${esc(id)}">Smazat model</button></div></div>`);
}

async function modelCall(method, ...args) {
  const r = await call(method, ...args);
  if (r) { S.init.model = r.model; S.init.models = r.models; }
  return r;
}

// --- průběh a výsledky ----------------------------------------------------------------------

function beginJob(kind, folders) {
  S.job = {
    kind, stage: { import: "copy", train: "train" }[kind] || "analyze", done: 0, total: 0, name: "",
    log: [], error: "", eventIndex: 0, events: folders, folder: "",
  };
  go("progress");
}

function renderProgress() {
  const j = S.job; if (!j) { goHome(); return; }
  topbar();
  const order = j.kind === "train" ? ["train", "fit"] : j.kind === "similar" ? ["analyze", "ai"]
              : j.kind === "import" && S.opts.sort ? ["copy", "analyze", "ai", "apply"]
              : j.kind === "import" ? ["copy"] : ["analyze", "ai", "apply"];
  const steps = j.kind === "train" || j.kind === "similar" ? order : order.filter((s) => s !== "ai" || (S.opts.ai && S.init.ai));
  const cur = steps.indexOf(j.stage), pct = jobPct(j);
  const amount = j.stage === "copy" ? `${size(j.done)} z ${size(j.total)}` : j.total ? `${n(j.done)} z ${n(j.total)}` : "";
  const multi = j.events > 1 && j.stage !== "copy" ? ` · akce ${j.eventIndex} z ${j.events}` : "";
  const title = { import: "Import a třídění", train: "Trénink osobního modelu", similar: "Podobné záběry v 5 ★" }[j.kind] || "Třídění";
  $("#screen").innerHTML = `<div class="page-shell"><main class="scroll-main"><div class="center-wrap narrow">
    <div class="stack" style="gap:4px"><span class="hint">${esc(title)}${esc(j.folder ? ` · ${j.folder}` : "")}${esc(multi)}</span></div>
    ${j.error ? `<div class="notice bad" role="alert">${ICON.alert}<div class="t"><b>Úloha skončila chybou</b><span>${esc(j.error)}</span></div>
        <button class="btn" data-act="home">Zpět do knihovny</button></div>` : `
    <section class="stack" style="gap:10px">
      <div class="progress-head"><h1>${esc(STAGES[j.stage])}… <span class="num" style="color:var(--acc)">${j.total ? pct + " %" : ""}</span></h1>
        <span class="hint num">${esc(amount)}</span></div>
      <span class="track" role="progressbar" aria-label="Průběh" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><span style="width:${pct}%"></span></span>
      <span class="hint num" style="min-height:1.4em">${esc(j.name)}</span>
    </section>`}
    <div class="row" style="align-items:flex-start;gap:36px">
      <ol class="steps" style="flex:1 1 220px">${steps.map((s, i) => `<li class="${i < cur ? "ok" : i === cur && !j.error ? "now" : ""}"><span class="s">${i < cur ? ICON.check : ""}</span>${STAGES[s]}</li>`).join("")}</ol>
      <section class="stack" style="flex:2 1 320px;gap:8px;padding:14px 16px;border-radius:8px;background:var(--s1);border:1px solid var(--line)">
        <h2>Zprávy</h2>
        <div class="log" aria-live="polite">${j.log.length ? j.log.map((l) => `<span class="${l.level === "warn" ? "warn" : ""}">${esc(l.msg)}</span>`).join("") : "<span>Zatím nic.</span>"}</div></section>
    </div>
    ${j.error ? "" : `<div class="row" style="padding-top:14px;border-top:1px solid var(--line)"><button class="btn" data-act="mod" data-mod="library">Minimalizovat do lišty</button>
      <button class="btn danger" data-act="cancel">Zrušit</button>
      <span class="hint">${j.kind === "train" || j.kind === "similar" ? "Zrušení nic nezmění. Už spočítané embeddingy zůstanou v cache." : "Nic se nepřesune; zkopírované soubory zůstanou."}</span></div>`}
  </div></main></div>`;
}

function renderDone() {
  topbar();
  const r = S.results;
  const sections = r.results.map((x) => {
    if (!x.sorted) return `<section class="result"><div class="row" style="justify-content:space-between"><h2>${esc(x.name)}</h2><span class="st-none">○ Neroztříděno</span></div>
      <div class="row"><button class="btn" data-act="open" data-path="${esc(x.folder)}">Otevřít složku</button>
      <button class="btn primary" data-act="cull" data-path="${esc(x.folder)}">Roztřídit teď</button></div></section>`;
    if (!x.total) return `<section class="result"><h2>${esc(x.name)}</h2><p class="hint">Ve složce nejsou žádné fotky.</p></section>`;
    const reasons = Object.entries(x.reasons).map(([k, v]) => `${esc(k)} ${n(v)}`).join(" · ") || "nic";
    return `<section class="result">
      <div class="row" style="justify-content:space-between;align-items:baseline"><h2>${esc(x.name)}</h2>
        <span class="hint num">${n(x.total)} snímků · ${n(x.series)} sérií</span></div>
      <div class="nums">
        ${x.used_ai ? `<div><span class="k">Výběr ★★★</span><span class="v">${n(x.good)}</span><span class="h">v _vyber</span></div>
        <div><span class="k">Nejisté ★</span><span class="v">${n(x.unsure)}</span><span class="h">v _vyber</span></div>`
        : `<div><span class="k">Bez AI</span><span class="v">${n(x.untouched)}</span><span class="h">v _vyber bez hodnocení</span></div>`}
        <div><span class="k st-review">Vyřazené ke kontrole</span><span class="v">${n(x.delete)}</span><span class="h">${reasons}</span></div>
      </div>
      ${x.foreign ? `<div class="notice warn">${ICON.alert}<div class="t"><span>${n(x.foreign)} fotek už mělo vlastní XMP (třeba z Lightroomu) – nechal jsem je bez hodnocení.</span></div></div>` : ""}
      <div class="row">
        <button class="btn ${x.delete ? "primary" : ""}" data-act="review" data-path="${esc(x.folder)}">Zkontrolovat${x.delete ? " vyřazené" : ""}</button>
        <button class="btn" data-act="open" data-path="${esc(x.keep)}">Otevřít _vyber</button>
        ${x.delete ? `<button class="btn danger" data-act="trash" data-path="${esc(x.folder)}" data-count="${x.delete}">Smazat vyřazené…</button>` : ""}
        <button class="btn ghost" data-act="undo" data-path="${esc(x.folder)}">Vrátit třídění</button>
      </div></section>`;
  }).join("");
  const single = r.results.length === 1;
  $("#screen").innerHTML = `<div class="page-shell">
    <div class="subbar"><button class="icon-btn" data-act="home" aria-label="Zpět do knihovny">${ICON.back}</button>
      <h1>${single ? esc(r.results[0].name) : r.copied != null ? "Import hotový" : "Výsledek třídění"}</h1>
      <span class="hint num">${r.copied != null ? `Zkopírováno ${n(r.copied)} souborů, přeskočeno ${n(r.skipped)}` : "Výsledek třídění"}</span>
      <span class="grow"></span>
      ${S.init.lightroom ? '<button class="btn" data-act="lightroom">Otevřít v Lightroomu</button>' : ""}</div>
    <div class="page-body">
      <main class="scroll-main"><div class="center-wrap narrow">${sections}</div></main>
      <aside class="aside" data-panel="side"><h2>Další krok v Lightroomu Classic</h2>
        <ol class="howto">
          <li>Import › <b>Přidat</b> složku <b>_vyber</b> dané akce</li>
          <li>Filtr podle hvězdiček: ★★★ = výběr, ★ = nejisté</li>
          <li>Klíčová slova Fotosort › … se hodí do chytrých kolekcí</li>
        </ol>
        ${S.init.lightroom ? "" : '<span class="hint">Lightroom Classic jsem nenašel ve výchozí složce instalace.</span>'}
      </aside>
    </div></div>`;
}

function renderTrained() {
  topbar();
  const r = S.results.train;
  const head = r.error ? ["Nenatrénováno", r.error, "bad"]
    : r.active ? [`Model „${r.name}“ je uložený a zapnutý`, "Na akcích, které při tréninku neviděl, vybírá líp než LAION. Další třídění ho použije.", "good"]
    : [`Model „${r.name}“ je uložený, ale nezapnul jsem ho`, "Proti LAION nebyl znatelně lepší, takže třídění jede dál podle dosavadního modelu. V Modelech ho můžeš zapnout ručně.", "warn"];
  const metrics = r.auc == null ? "" : `<section class="stack" style="gap:12px"><h2>Ověření na akcích, které model neviděl</h2>
    <div class="nums">
      <div><span class="k">LAION</span><span class="v">${dec(r.laion_auc)}</span><span class="h">${pct0(r.laion_recall)} tvých vybraných v horních ${pct0(r.share)}</span></div>
      ${r.old_auc == null ? "" : `<div><span class="k">Dřívější postup</span><span class="v">${dec(r.old_auc)}</span><span class="h">${pct0(r.old_recall)} tvých vybraných</span></div>`}
      <div><span class="k ${r.active ? "st-good" : ""}">Tvůj model</span><span class="v">${dec(r.auc)}</span><span class="h">${pct0(r.recall)} tvých vybraných</span></div>
    </div>
    <p class="hint">${n(r.photos)} fotek z ${n(r.trained_events)} akcí, z toho ${n(r.positives)} vybraných.${r.wins != null ? ` Tvůj model řadí líp než LAION v ${n(r.wins)} z ${n(r.trained_events)} akcí.` : ""}</p></section>`;
  const missed = r.exports - r.matched;
  $("#screen").innerHTML = `<div class="page-shell">
    <div class="subbar"><button class="icon-btn" data-act="mod" data-mod="models" aria-label="Zpět na modely">${ICON.back}</button>
      <h1>Trénink osobního modelu</h1><span class="hint num">${n(r.usable)} z ${n(r.events)} akcí šlo použít</span></div>
    <main class="scroll-main"><div class="center-wrap narrow">
      <div class="notice ${head[2] === "good" ? "" : head[2]}" role="status"><div class="t"><b>${esc(head[0])}</b><span>${esc(head[1])}</span></div></div>
      ${metrics}
      <section class="stack" style="gap:14px"><h2>Data</h2>
        <div class="stats">
          <div><span>Akce celkem</span><b>${n(r.events)}</b></div>
          <div><span>Použitelné</span><b>${n(r.usable)}</b></div>
          <div><span>Exporty v _upraveno</span><b>${n(r.exports)}</b></div>
          <div><span>Spárované s originálem</span><b>${n(r.matched)}</b></div>
          <div><span>Nevybrané z _ke_smazani</span><b>${r.criteria?.rejected === false ? "–" : n(r.rejected || 0)}</b></div>
          <div><span>★ / vlajky v katalogu LR</span><b>${r.catalog ? n(r.catalog_picks) : "–"}</b></div>
        </div>
        ${r.criteria ? `<p class="hint">Vybraná fotka: ${esc(r.criteria_text)}.</p>` : ""}
        ${missed > 0 ? `<div class="notice warn"><div class="t"><span>${n(missed)} exportů jsem nespároval s originálem – např.: ${(r.missed_examples || []).map(esc).join(", ")}</span></div></div>` : ""}
      </section>
      <div class="row"><button class="btn" data-act="mod" data-mod="models">Zpět na modely</button></div>
    </div></main></div>`;
}

// --- kontrola akce & podobné záběry v 5★ ----------------------------------------------------

const GROUPS = {
  serie: "Série", neostre: "Neostré", zavrene_oci: "Zavřené oči", slabe: "Slabé podle AI",
  expozice: "Přepálené JPG", chyba: "Nejde načíst", rucne: "Vyřazené při kontrole",
  restored: "Vrácené", good: "Výběr ★★★", unsure: "Nejisté ★", kept: "Bez hodnocení",
};
const REJECTED = ["serie", "neostre", "zavrene_oci", "slabe", "expozice", "chyba", "rucne"];
const BGS = {
  black: ["Černé", "#000000"],
  dark: ["Tmavé", "#202020"],
  gray: ["Šedé 18 %", "#777777"],
  white: ["Bílé", "#ffffff"],
};
const RV_PREFS = JSON.parse(localStorage.getItem("fotosort.review") || "{}");
const isSim = () => !!S.rv?.sim;
const isRejected = (p) => (isSim() ? !p.keep : REJECTED.includes(p.group));
const inGroup = (p, g) => (isSim() ? g === "all" || p.group === g
  : g === "rejected" ? isRejected(p) : g === "serie" ? p.group === g || p.was === g || p.series_keeper : p.group === g);
const why = (p) => (isSim() ? `${p.group} · ${p.keep ? "nechat" : "zvaž vyřazení"}`
  : p.group === "restored" ? `vráceno · ${(GROUPS[p.was] || "").toLowerCase()}`
  : !isRejected(p) && p.series_keeper ? "★ ponechaná" : (GROUPS[p.group] || "").toLowerCase());
const score = (p) => +(/skóre ([\d.]+)/.exec(p.note || "")?.[1] ?? -1);
const seriesKey = (p) => (p.keeper || p.name).toUpperCase();
const SEEN = JSON.parse(localStorage.getItem("fotosort.seen") || "{}");
const hm = (t) => (t ? t.slice(11, 16) : "");

function rvCaches(folder) {
  if (S.rv?.folder !== folder) { thumbs.clear(); bigs.clear(); fulls.clear(); }
}

async function openReview(folder) {
  rvCaches(folder);
  const bg = BGS[RV_PREFS.bg] ? RV_PREFS.bg : "dark";
  S.rv = {
    folder, name: "", photos: null, group: "rejected", sel: new Set(), anchor: null, focus: null,
    size: RV_PREFS.size || 180, bg, loupe: false, compare: false, compareZoom: false, history: [], failed: "",
  };
  go("review");
  const r = await call("review", folder);
  if (!r) { S.rv.failed = "Složku akce se nepodařilo načíst."; render(); return; }
  Object.assign(S.rv, { folder: r.folder, name: r.name, photos: r.photos, reviewed: r.reviewed, hasSummary: r.summary });
  if (!r.photos.some(isRejected)) S.rv.group = r.photos.some((p) => p.group === "restored") ? "restored" : "good";
  if (!rvList().length) S.rv.group = (r.photos[0] || {}).group || "rejected";
  rvSelect(rvList()[0]?.name);
  render();
}

function openSimilar(r) {
  rvCaches(r.folder);
  const bg = BGS[RV_PREFS.bg] ? RV_PREFS.bg : "dark";
  S.rv = {
    sim: true, folder: r.folder, name: r.name, photos: r.photos, group: "all", sel: new Set(), anchor: null, focus: null,
    size: RV_PREFS.size || 180, bg, loupe: false, compare: false, compareZoom: false, history: [], failed: "",
    total: r.total, groups: r.groups, written: false,
  };
  rvSelect(rvList()[0]?.name);
  go("review");
}

async function writeSimilar() {
  const v = S.rv, r = await call("write_similar", v.folder, v.photos.map((p) => [p.id, p.group, p.keep]));
  if (!r) return;
  v.written = true; rvRerender();
  if (r.failed.length) toast(`${n(r.failed.length)} fotek se nepodařilo zapsat: ${r.failed.slice(0, 3).join(", ")}`);
  else toast(`Zapsáno do XMP u ${n(r.written)} fotek. V Lightroomu dej Read Metadata from Files.`, true);
}

function rvList() {
  const v = S.rv, list = v.photos.filter((p) => inGroup(p, v.group));
  if (!isSim() && v.group === "serie") {
    const first = new Map();
    for (const p of list) if (!first.has(seriesKey(p))) first.set(seriesKey(p), first.size);
    return list.sort((a, b) => first.get(seriesKey(a)) - first.get(seriesKey(b)));
  }
  return v.sort === "score" ? list.sort((a, b) => score(b) - score(a)) : list;
}
const rvPhoto = (id) => S.rv.photos.find((p) => p.name === id);

function rvSelect(id, mode = "") {
  const v = S.rv, list = rvList();
  if (!id) { v.sel.clear(); v.focus = v.anchor = null; return; }
  if (mode === "range" && v.anchor) {
    const a = list.findIndex((p) => p.name === v.anchor), b = list.findIndex((p) => p.name === id);
    v.sel = new Set(list.slice(Math.min(a, b), Math.max(a, b) + 1).map((p) => p.name));
  } else if (mode === "toggle") {
    if (v.sel.has(id) && v.sel.size > 1) v.sel.delete(id); else v.sel.add(id);
    v.anchor = id;
  } else { v.sel = new Set([id]); v.anchor = id; }
  v.focus = id;
  const p = rvPhoto(id), seen = (SEEN[v.folder] ||= []);
  if (!v.sim && p && isRejected(p) && !seen.includes(p.name)) {
    seen.push(p.name);
    localStorage.setItem("fotosort.seen", JSON.stringify(SEEN));
    rvProgress();
    const tilePh = document.querySelector(`#rv-grid .tile[data-id="${CSS.escape(p.name)}"] .ph`);
    if (tilePh && !tilePh.querySelector(".seen-mark")) tilePh.insertAdjacentHTML("beforeend", `<span class="seen-mark" title="Prohlédnuto">${ICON.check}</span>`);
  }
}

function renderReview() {
  topbar();
  const v = S.rv;
  const info = v.name ? eventInfo({ name: v.name, path: v.folder }) : { title: "Kontrola akce", date: "" };
  const rejected = v.photos ? v.photos.filter(isRejected).length : 0;
  const head = v.sim
    ? `<div class="subbar"><button class="icon-btn" data-act="home" aria-label="Zpět do knihovny">${ICON.back}</button>
        <h1>${esc(info.title)}</h1><span class="hint num">Podobné záběry · ${n(v.total)} fotek s 5 ★ · ${n(v.groups)} ${plural(v.groups, "skupina", "skupiny", "skupin")} · ${n(rejected)} navrženo vyřadit</span>
        <span class="grow"></span>
        ${S.init.lightroom ? '<button class="btn" data-act="lightroom">Otevřít v Lightroomu</button>' : ""}
        <button class="btn ${v.written ? "" : "primary"}" data-act="sim-write">${v.written ? `${ICON.check} Zapsáno do XMP` : "Zapsat do XMP"}</button></div>`
    : `<div class="subbar"><button class="icon-btn" data-act="home" aria-label="Zpět do knihovny">${ICON.back}</button>
        <h1>${esc(info.title)}</h1><span class="hint num">${v.photos ? [info.date, `${n(v.photos.length)} fotek`].filter(Boolean).join(" · ") : ""}</span>
        <span class="grow"></span>
        <span id="rv-progress" class="rv-progress"></span>
        ${S.init.lightroom ? '<button class="btn" data-act="lightroom">Otevřít v Lightroomu</button>' : ""}
        ${v.hasSummary || rejected ? `<button class="btn primary" data-act="rv-finish">Dokončit kontrolu…</button>` : ""}
        <button class="btn square" data-act="menu" data-path="${esc(v.folder)}" data-culled="1" data-delete="${rejected ? 1 : ""}" data-summary="${v.hasSummary ? 1 : ""}"
          aria-label="Další akce" aria-haspopup="menu" title="Další možnosti">${ICON.more}</button></div>`;

  if (!v.photos) {
    $("#screen").innerHTML = `<div class="rv">${head}<main class="scroll-main"><div class="center-wrap narrow">${v.failed
      ? `<div class="notice bad" role="alert">${ICON.alert}<div class="t"><b>Fotky se nepodařilo načíst</b><span>${esc(v.failed)} Nic se nezměnilo.</span></div>
          <button class="btn" data-act="review" data-path="${esc(v.folder)}">Zkusit znovu</button></div>`
      : '<div class="loading"><span class="spinner"></span>Načítám fotky akce…</div>'}</div></main></div>`;
    return;
  }

  $("#screen").innerHTML = `<div class="rv" id="rv-root" data-photo-tone="${v.bg}" style="--thumb:${v.size}px;--photo-bg:${BGS[v.bg][1]}">${head}
    <div class="rv-body">
      <nav class="groups" aria-label="Skupiny" id="rv-groups" data-panel="groups"></nav>
      <section class="grid-wrap" id="rv-scroll" aria-label="Fotky"><div class="rv-head" id="rv-head"></div><div class="grid" id="rv-grid" role="listbox" aria-multiselectable="true"></div></section>
      <aside class="inspector" id="rv-inspector" aria-label="Vybraná fotka" data-panel="inspector"></aside>
    </div>
    <footer class="keys">
      <span><kbd>←</kbd><kbd>→</kbd> procházet</span><span><kbd>Mezerník</kbd> lupa 1:1</span>
      ${v.sim ? "<span><kbd>R</kbd> nechat</span><span><kbd>X</kbd> zvaž vyřazení</span>" : "<span><kbd>R</kbd> vrátit</span><span><kbd>X</kbd> vyřadit</span><span><kbd>C</kbd> porovnat</span>"}
      <span><kbd>Ctrl Z</kbd> zpět</span>
      <span class="grow"></span>
      <span>Pozadí</span><span class="tabs" role="radiogroup" aria-label="Pozadí náhledů">${Object.entries(BGS).map(([k, [l]]) =>
        `<button role="radio" aria-checked="${v.bg === k}" aria-selected="${v.bg === k}" data-act="rv-bg" data-bg="${k}">${l}</button>`).join("")}</span>
      <label class="row nowrap" style="gap:8px">Velikost <input type="range" min="120" max="320" step="5" value="${v.size}" data-rv-size aria-label="Velikost náhledů" style="width:105px;--pct:${rngPct(v.size, 120, 320)}"></label>
      <button class="icon-btn sm" data-act="shortcuts" title="Klávesové zkratky (?)" aria-label="Klávesové zkratky">${ICON.help}</button>
    </footer></div>`;
  rvGroups(); rvGrid(); rvInspector();
}

function rvProgress() {
  const box = $("#rv-progress"), v = S.rv; if (!box || !v.photos) return;
  const rej = v.photos.filter(isRejected), seen = new Set(SEEN[v.folder] || []), k = rej.filter((p) => seen.has(p.name)).length;
  box.innerHTML = rej.length ? `<span class="num">Prohlédnuto <b>${n(k)} z ${n(rej.length)}</b> vyřazených</span>
    <span class="track" style="width:96px"><span style="width:${(k / rej.length) * 100}%"></span></span>` : "";
}

function rvGroups() {
  if (isSim()) { simGroups(); return; }
  const v = S.rv, c = (g) => v.photos.filter((p) => inGroup(p, g) && (!REJECTED.includes(g) || isRejected(p))).length;
  const item = (g, label, sub = false) => {
    const k = c(g);
    if (sub && !k) return "";
    return `<button class="${sub ? "sub" : ""}" data-act="rv-group" data-g="${g}" ${v.group === g ? 'aria-current="true"' : ""}>
      <span class="g-ic">${GROUP_ICONS[g] || ""}</span><span class="g-lbl">${esc(label)}</span>
      <span class="num ${g === "rejected" && k ? "has" : ""}">${n(k)}</span></button>`;
  };
  const kept = ["good", "unsure", "kept"].filter((g) => c(g));
  rvProgress();
  $("#rv-groups").innerHTML = `<h2>Vyřazené</h2>${item("rejected", "Vše vyřazené")}${REJECTED.map((g) => item(g, GROUPS[g], true)).join("")}
    <div class="gsep"></div>${item("restored", "Vrácené")}
    ${kept.length ? `<h2>Ve výběru</h2>${kept.map((g) => item(g, GROUPS[g])).join("")}` : ""}`;
}

function simGroups() {
  const v = S.rv, ids = [...new Set(v.photos.map((p) => p.group))];
  const item = (g, label) => `<button data-act="rv-group" data-g="${g}" ${v.group === g ? 'aria-current="true"' : ""}>
      <span class="g-ic">${ICON.layers}</span><span class="g-lbl">${esc(label)}</span>
      <span class="num">${n(v.photos.filter((p) => inGroup(p, g)).length)}</span></button>`;
  $("#rv-groups").innerHTML = `<h2>Skupiny 5 ★</h2>${v.photos.length ? item("all", "Všechny skupiny") : ""}${ids.map((g) => item(g, `Skupina ${g}`)).join("")}
    <p class="hint" style="padding:14px 10px 0">Po zápisu v Lightroomu označ fotky akce › Metadata › <b>Read Metadata from Files</b> a filtruj klíčové slovo Navrženo vyřadit.</p>`;
}

function rvGrid() {
  const v = S.rv, list = rvList(), grid = $("#rv-grid");
  const seen = new Set(SEEN[v.folder] || []);
  const label = isSim() ? (v.group === "all" ? "Všechny skupiny" : `Skupina ${v.group}`)
    : { rejected: "Vše vyřazené", restored: "Vrácené" }[v.group] || GROUPS[v.group] || "";
  const nser = new Set(list.map(seriesKey)).size;
  const sub = !isSim() && v.group === "serie" ? `${n(list.length)} fotek v ${n(nser)} ${plural(nser, "sérii", "sériích", "sériích")}`
    : `${n(list.length)} ${plural(list.length, "fotka", "fotky", "fotek")}`;
  $("#rv-head").innerHTML = `<b>${esc(label)}</b><span class="hint num">${sub}</span><span class="grow"></span>
    ${isSim() || v.group === "serie" ? "" : `<span class="hint">Řadit</span><span class="tabs" role="radiogroup" aria-label="Řadit">${[["time", "Čas"], ["score", "Skóre AI"]].map(([k, l]) =>
      `<button role="radio" aria-checked="${(v.sort || "time") === k}" aria-selected="${(v.sort || "time") === k}" data-act="rv-sort" data-sort="${k}">${l}</button>`).join("")}</span>`}`;

  if (!list.length) {
    grid.removeAttribute("role");
    grid.innerHTML = isSim()
      ? `<div class="empty" style="grid-column:1/-1"><b>Žádné podobné záběry</b><p>Všech ${n(v.total)} fotek s 5 ★ je dost odlišných.</p></div>`
      : `<div class="empty" style="grid-column:1/-1"><b>${v.group === "restored" ? "Zatím nic nevráceno" : "Tady nic není"}</b>
          <p>${v.group === "restored" ? "Fotky, které vrátíš klávesou R, se objeví tady i v _vyber." : "V téhle skupině nejsou žádné fotky."}</p></div>`;
    return;
  }

  grid.setAttribute("role", "listbox");
  const tile = (p) => {
    const isSeen = !isSim() && isRejected(p) && seen.has(p.name);
    return `<button class="tile" role="option" data-act="rv-pick" data-id="${esc(p.name)}" aria-selected="${v.sel.has(p.name)}"
        aria-label="${esc(p.name)}, ${esc(why(p))}" tabindex="${p.name === v.focus ? 0 : -1}">
      <span class="ph">${thumbs.has(p.name) ? `<img alt="" src="${thumbs.get(p.name)}">` : ""}${isSeen ? `<span class="seen-mark" title="Prohlédnuto">${ICON.check}</span>` : ""}</span>
      <span class="cap"><span class="fname num">${esc(p.name)}</span><span class="${isRejected(p) ? "" : "kept"}">${esc(why(p))}</span></span></button>`;
  };
  if (!isSim() && v.group === "serie") {
    const series = [...Map.groupBy(list, seriesKey).values()];
    grid.className = "series-list";
    grid.innerHTML = series.map((ss, i) => `<div class="series" role="group" aria-label="Série ${i + 1}">
      <div class="series-h"><b>Série ${i + 1}</b><span class="num">${[hm(ss[0].taken), hm(ss.at(-1).taken)].filter(Boolean).filter((x, j, a) => a.indexOf(x) === j).join("–")}${ss[0].taken ? " · " : ""}${n(ss.length)} ${plural(ss.length, "snímek", "snímky", "snímků")}</span></div>
      <div class="grid">${ss.map(tile).join("")}</div></div>`).join("");
  } else { grid.className = "grid"; grid.innerHTML = list.map(tile).join(""); }
  rvObserve();
}

function rvInspector() {
  const v = S.rv, box = $("#rv-inspector"); if (!box) return;
  const sel = [...v.sel].map(rvPhoto).filter(Boolean);
  if (!sel.length) { box.innerHTML = '<div class="inspector-body"><p class="hint">Vyber fotku vlevo v mřížce.</p></div>'; return; }
  const back = sel.filter(isRejected).length, out = sel.length - back;
  if (isSim()) { simInspector(box, sel, back, out); return; }

  if (sel.length > 1) {
    box.innerHTML = `<div class="inspector-body">
        <div class="stack" style="gap:2px"><h2>Vybráno ${n(sel.length)} ${plural(sel.length, "fotka", "fotky", "fotek")}</h2>
          <span class="hint">${back ? `${n(back)} vyřazené` : ""}${back && out ? " · " : ""}${out ? `${n(out)} ve výběru` : ""}</span></div>
        <div class="multi-grid">${sel.slice(0, 6).map((x) => `<div class="stack" style="gap:4px">
          <span class="ph">${bigSrc(x) ? `<img alt="" src="${bigSrc(x)}">` : ""}</span>
          <span class="hint num" style="font-size:11.5px;overflow:hidden;text-overflow:ellipsis">${esc(x.name)}</span></div>`).join("")}</div>
        ${sel.length === 2 ? `<button class="btn" style="width:100%" data-act="rv-compare">Porovnat 2 vybrané vedle sebe <kbd style="margin-left:4px">C</kbd></button>`
          : '<span class="hint">Pro porovnání vedle sebe vyber přesně 2 fotky (Ctrl+klik).</span>'}
      </div>
      <div class="inspector-foot">
        ${back ? `<button class="btn primary big" style="width:100%" data-act="rv-restore">Vrátit ${n(back)} do výběru <kbd class="on-light">R</kbd></button>` : ""}
        ${out ? `<button class="btn big" style="width:100%" data-act="rv-reject">Vyřadit ${n(out)} <kbd>X</kbd></button>` : ""}
      </div>`;
    return;
  }

  const p = sel[0], list = rvList(), posIdx = list.findIndex((x) => x.name === p.name) + 1;
  const label = p.group === "restored" ? `Vráceno do výběru · původně ${GROUPS[p.was] || ""}` : why(p);
  const keeper = p.keeper && rvPhoto(p.keeper);
  const series = keeper ? `<button class="pair" data-act="rv-compare" aria-label="Porovnat s ponechanou ${esc(keeper.name)}">
        <span class="ph">${bigSrc(keeper) ? `<img alt="" src="${bigSrc(keeper)}">` : ""}</span>
        <span class="stack" style="gap:2px;min-width:0"><span class="num" style="font-weight:500;overflow:hidden;text-overflow:ellipsis">${esc(keeper.name)} · ponechaná</span>
          <span class="hint" style="font-size:12px">Porovnat vedle sebe</span></span><kbd>C</kbd></button>`
    : p.series_keeper && !isRejected(p) ? '<span class="hint">Tenhle snímek série zůstal ve výběru.</span>' : "";
  const reason = isRejected(p) ? `Vyřazeno · ${why(p)}` : label;
  const explain = keeper ? `Ve výběru zůstal snímek ${keeper.name}${p.note ? ` (${p.note.replace(/, ponechán \S+/, "")})` : ""}.` : p.note;

  box.innerHTML = `<div class="inspector-body">
      <div class="ph big" id="rv-big" data-act="rv-loupe-open" title="Otevřít lupu 1:1 (Mezerník)">${bigSrc(p) ? `<img alt="${esc(p.name)}" src="${bigSrc(p)}">` : ""}</div>
      <div class="stack" style="gap:4px">
        <div class="row nowrap" style="justify-content:space-between;align-items:baseline"><b class="num" style="font-size:14px">${esc(p.name)}</b>
          ${posIdx ? `<span class="hint num">${n(posIdx)} z ${n(list.length)}</span>` : ""}</div>
        <span class="${isRejected(p) ? "st-bad" : p.group === "restored" ? "st-good" : ""}" style="font-weight:500">${esc(isRejected(p) ? reason : label)}</span>
        ${explain ? `<span class="muted" style="font-size:13px;line-height:1.45">${esc(explain)}</span>` : ""}
      </div>
      ${series}
      <dl class="kv" id="rv-exif"><dt>Pořízeno</dt><dd class="num">${p.taken ? new Date(p.taken).toLocaleString("cs-CZ") : "–"}</dd>
        <dt>Soubory</dt><dd class="num">${p.files.map(esc).join(", ")}</dd></dl>
    </div>
    <div class="inspector-foot">
      ${isRejected(p) ? `<button class="btn primary big" style="width:100%" data-act="rv-restore">Vrátit do výběru <kbd class="on-light">R</kbd></button>
          <span class="subnote">Dostane ★ a klíčové slovo Vráceno.</span>`
        : `<button class="btn big" style="width:100%" data-act="rv-reject">${p.group === "restored" ? "Zpět do vyřazených" : "Vyřadit"} <kbd>X</kbd></button>
          <span class="subnote">Přesune se do _ke_smazani, nic se nemaže.</span>`}
    </div>`;
  loadBig(p);
  window.pywebview.api.exif(v.folder, p.id).then((x) => {
    const dl = $("#rv-exif"); if (!dl || S.rv.focus !== p.name || !x) return;
    const expo = [x.shutter, x.aperture, x.iso && `ISO ${x.iso}`].filter(Boolean).join(" · ");
    const lens = [x.lens, x.focal].filter(Boolean).join(" · ");
    dl.querySelector("dt:last-of-type").insertAdjacentHTML("beforebegin",
      `${expo ? `<dt>Expozice</dt><dd class="num">${esc(expo)}</dd>` : ""}${lens ? `<dt>Objektiv</dt><dd>${esc(lens)}</dd>` : ""}`);
  }).catch(() => {});
  if (keeper && !bigSrc(keeper)) window.pywebview.api.thumb(v.folder, keeper.id, 480).then((r) => {
    if (!r.src) return; thumbs.set(keeper.name, r.src);
    const ph = box.querySelector(".pair .ph"); if (ph) ph.innerHTML = `<img alt="" class="in" src="${r.src}">`;
  }).catch(() => {});
}

function simInspector(box, sel, drop, keep) {
  const p = sel[0], one = sel.length === 1;
  const buttons = `${drop ? `<button class="btn ${one ? "primary" : ""} big" style="width:100%" data-act="rv-restore">Nechat${one ? "" : ` ${n(drop)}`} <kbd class="${one ? "on-light" : ""}">R</kbd></button>` : ""}
    ${keep ? `<button class="btn big" style="width:100%" data-act="rv-reject">Zvaž vyřazení${one ? "" : ` ${n(keep)}`} <kbd>X</kbd></button>` : ""}`;
  if (!one) {
    box.innerHTML = `<div class="inspector-body"><h2>Vybráno ${n(sel.length)} ${plural(sel.length, "fotka", "fotky", "fotek")}</h2>
      <p class="hint">${n(keep)} nechat · ${n(drop)} zvážit vyřazení</p></div><div class="inspector-foot">${buttons}</div>`;
    return;
  }
  box.innerHTML = `<div class="inspector-body"><div class="ph big" id="rv-big" data-act="rv-loupe-open">${bigSrc(p) ? `<img alt="${esc(p.name)}" src="${bigSrc(p)}">` : ""}</div>
      <div class="stack" style="gap:4px"><b class="num" style="font-size:14px">${esc(p.name)}</b>
        <span class="${p.keep ? "st-good" : "st-bad"}" style="font-weight:500">Skupina ${esc(p.group)} · ${p.keep ? "nechat" : "zvaž vyřazení"}</span>
        ${p.note ? `<span class="hint">${esc(p.note)}</span>` : ""}</div>
      <dl class="kv"><dt>Soubory</dt><dd class="num">${p.files.map(esc).join(", ")}</dd></dl></div>
    <div class="inspector-foot">${buttons}</div>`;
  loadBig(p);
}

// --- náhledy, lupa 1:1 a porovnání vedle sebe -----------------------------------------------

const thumbs = new Map();
const bigs = new Map();
const wanted = new Set(); let loading = 0, observer = null;

function rvObserve() {
  observer?.disconnect(); wanted.clear();
  observer = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const id = e.target.dataset.id;
      if (e.isIntersecting && !thumbs.has(id)) wanted.add(id); else wanted.delete(id);
    }
    pump();
  }, { root: $("#rv-scroll"), rootMargin: "600px 0px" });
  document.querySelectorAll("#rv-grid .tile").forEach((t) => observer.observe(t));
}

async function pump() {
  while (loading < 4 && wanted.size) {
    const id = wanted.values().next().value; wanted.delete(id); loading++;
    const folder = S.rv.folder, ph = rvPhoto(id);
    if (!ph) { loading--; continue; }
    window.pywebview.api.thumb(folder, ph.id, 480).then((r) => {
      if (S.rv?.folder !== folder) return;
      const tile = document.querySelector(`#rv-grid .tile[data-id="${CSS.escape(id)}"] .ph`);
      if (r.src) {
        thumbs.set(id, r.src);
        if (tile) tile.insertAdjacentHTML("afterbegin", `<img alt="" class="in" src="${r.src}">`);
      } else if (tile) tile.innerHTML = '<span class="ph-err">Náhled nejde načíst</span>';
    }).catch(() => {}).finally(() => { loading--; pump(); });
  }
}

const bigSrc = (p) => bigs.get(p.name) || thumbs.get(p.name);
let bigTimer;
function loadBig(p) {
  if (bigs.has(p.name)) return;
  clearTimeout(bigTimer);
  bigTimer = setTimeout(async () => {
    const r = await window.pywebview.api.thumb(S.rv.folder, p.id, 1600).catch(() => null);
    if (!r?.src) return;
    bigs.set(p.name, r.src); if (bigs.size > 30) bigs.delete(bigs.keys().next().value);
    if (S.rv?.focus === p.name) {
      const b = $("#rv-big"); if (b) b.innerHTML = `<img alt="${esc(p.name)}" src="${r.src}">`;
      if (S.rv.loupe) renderLoupe();
      if (S.rv.compare) renderCompare();
    }
  }, 120);
}

function renderCompare() {
  const v = S.rv;
  if (!v?.compare) { $("#modal").innerHTML = ""; return; }
  const sel = [...v.sel].map(rvPhoto).filter(Boolean);
  const focus = v.focus && rvPhoto(v.focus);
  const custom = sel.length === 2;
  const left = custom ? sel[0] : (focus?.keeper && rvPhoto(focus.keeper)) || sel[0];
  const right = custom ? sel[1] : focus;
  if (!left || !right || left.name === right.name) {
    v.compare = false; $("#modal").innerHTML = "";
    toast("Pro porovnání vyber 2 fotky (Ctrl+klik) nebo fotku ze série.");
    return;
  }
  [left, right].forEach((x) => {
    if (!bigs.has(x.name)) window.pywebview.api.thumb(v.folder, x.id, 1600).then((r) => {
      if (r?.src) { bigs.set(x.name, r.src); if (S.rv?.compare) renderCompare(); }
    }).catch(() => {});
  });
  $("#modal").innerHTML = `<div class="loupe" style="--photo-bg:${BGS[v.bg][1]}" role="dialog" aria-modal="true" aria-label="Porovnání vedle sebe">
    <div class="loupe-top">
      <div class="row nowrap" style="gap:12px"><b>${custom ? "Porovnání 2 vybraných fotek" : "Porovnání série vedle sebe"}</b>
        <span style="color:#8a8a8a">${esc(left.name)} vs. ${esc(right.name)}</span></div>
      <div class="row nowrap" style="gap:8px">
        <button class="btn sm" data-act="cmp-zoom">${v.compareZoom ? "Celá fotka" : "Přiblížit 1:1"} <kbd style="margin-left:4px">Z</kbd></button>
        <button class="btn sm" data-act="cmp-close">Zavřít <kbd style="margin-left:4px">Esc</kbd></button></div></div>
    <div class="compare-grid">${[left, right].map((item) => {
      const rj = isRejected(item);
      return `<div class="compare-pane">
        <div class="compare-stage ${v.compareZoom ? "zoomed" : ""}" data-act="cmp-zoom">
          ${bigSrc(item) ? `<img alt="${esc(item.name)}" src="${bigSrc(item)}">` : '<span class="spinner"></span>'}
        </div>
        <div class="compare-foot">
          <b class="num">${esc(item.name)}</b>
          <span class="${rj ? "st-bad" : "st-good"}">${esc(why(item))}</span>
          <span class="grow"></span>
          <button class="btn sm ${rj ? "primary" : ""}" data-act="cmp-toggle" data-id="${esc(item.name)}">${rj ? "Vrátit do výběru" : "Vyřadit"}</button>
        </div></div>`;
    }).join("")}</div></div>`;
}

function renderLoupe() {
  const v = S.rv, p = v.focus && rvPhoto(v.focus);
  if (!v.loupe || !p) { $("#modal").innerHTML = ""; v.loupe = false; v.zoom = null; return; }
  const z = v.zoom, full = z && fulls.get(p.name);
  const fit = (style = "") => (bigSrc(p) ? `<img id="lf-img" data-act="rv-zoom" alt="${esc(p.name)}" src="${bigSrc(p)}" style="${style}">` : '<span class="spinner"></span>');
  const body = !z ? fit()
    : full ? `<div class="loupe-zoom" id="lz"><img id="lz-img" alt="${esc(p.name)} v plném rozlišení" src="${full.src}"></div>`
    : `${fit(z.origin ? `transform-origin:${z.origin};transform:scale(${z.scale})` : "")}<span class="loupe-chip" role="status">${z.failed
        ? `Plné rozlišení nejde načíst: ${esc(z.failed)}` : '<span class="spinner"></span>Načítám plné rozlišení…'}</span>`;
  $("#modal").innerHTML = `<div class="loupe" data-act="rv-loupe-close" style="--photo-bg:${BGS[v.bg][1]}" role="dialog" aria-modal="true" aria-label="Lupa: ${esc(p.name)}">
    <div class="loupe-stage">${body}</div>
    <div class="loupe-bar"><b class="num" style="color:#fff">${esc(p.name)}</b><span class="${isRejected(p) ? "st-bad" : "st-good"}">${esc(why(p))}</span>
      ${p.note ? `<span style="color:#8a8a8a;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.note)}</span>` : ""}<span class="grow"></span>
      <span style="color:#8a8a8a">${z ? "1:1 · táhnutím posuneš · " : ""}<kbd>Z</kbd> ${z ? "celá fotka" : "1:1"} · <kbd>←</kbd><kbd>→</kbd> další · <kbd>R</kbd> ${isSim() ? "nechat" : "vrátit"} · <kbd>X</kbd> vyřadit · <kbd>Mezerník</kbd> zavřít</span></div></div>`;
  if (!z) { loadBig(p); if (p.files.some((f) => /\.jpe?g$/i.test(f))) loadFull(p); return; }
  if (!full) { loadFull(p); return; }
  const img = $("#lz-img"), box = $("#lz");
  img.style.width = `${full.w / devicePixelRatio}px`;
  const r = box.getBoundingClientRect();
  box.scrollLeft = z.fx * img.offsetWidth - (z.cx - r.left); box.scrollTop = z.fy * img.offsetHeight - (z.cy - r.top);
  panning(box);
}

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
function fitBox(img) {
  const r = img.getBoundingClientRect(), pad = 24, cw = r.width - 2 * pad, ch = r.height - 2 * pad;
  const sc = Math.min(cw / img.naturalWidth, ch / img.naturalHeight), dw = img.naturalWidth * sc, dh = img.naturalHeight * sc;
  return { r, left: r.left + pad + (cw - dw) / 2, top: r.top + pad + (ch - dh) / 2, dw, dh };
}
function zoomScale(p, b, img) {
  const w = fulls.get(p.name)?.w || (img.naturalWidth >= img.naturalHeight ? 6192 : 6192 * img.naturalWidth / img.naturalHeight);
  return w / devicePixelRatio / b.dw;
}
function zoomOrigin(b, fx, fy, cx, cy, scale) {
  const px = b.left + fx * b.dw, py = b.top + fy * b.dh;
  const ox = (cx - scale * px) / (1 - scale), oy = (cy - scale * py) / (1 - scale);
  return `${ox - b.r.left}px ${oy - b.r.top}px`;
}
function animate(img, from, to, done) {
  img.style.transition = "none"; img.style.transform = from; img.getBoundingClientRect();
  img.style.transition = "transform 200ms var(--ease)"; img.style.transform = to;
  let fired = false; const finish = () => { if (!fired) { fired = true; done?.(); } };
  img.addEventListener("transitionend", finish, { once: true }); setTimeout(finish, 260);
}
function rvZoom(e) {
  const v = S.rv, p = rvPhoto(v.focus), img = $("#lf-img");
  if (!p || !img || v.zoom) return;
  const b = fitBox(img);
  const cx = e.clientX ?? b.left + b.dw / 2, cy = e.clientY ?? b.top + b.dh / 2;
  const fx = Math.min(1, Math.max(0, (cx - b.left) / b.dw)), fy = Math.min(1, Math.max(0, (cy - b.top) / b.dh));
  const scale = zoomScale(p, b, img), origin = zoomOrigin(b, fx, fy, cx, cy, scale);
  const zoom = { fx, fy, cx, cy, scale, origin, dragged: false };
  loadFull(p);
  if (reducedMotion()) { v.zoom = zoom; renderLoupe(); return; }
  img.style.transformOrigin = origin;
  animate(img, "none", `scale(${scale})`, () => { if (S.rv.focus === p.name && S.rv.loupe) { v.zoom = zoom; renderLoupe(); } });
}
function rvUnzoom(cx, cy) {
  const v = S.rv, z = v.zoom, img = $("#lz-img"), box = $("#lz"), p = rvPhoto(v.focus);
  if (!z) return;
  let fx = z.fx, fy = z.fy;
  if (img && box) { const r = img.getBoundingClientRect(); fx = (cx - r.left) / r.width; fy = (cy - r.top) / r.height; }
  v.zoom = null; renderLoupe();
  const fit = $("#lf-img");
  if (!fit || reducedMotion() || !fit.naturalWidth) return;
  const b = fitBox(fit), scale = zoomScale(p, b, fit);
  fit.style.transformOrigin = zoomOrigin(b, fx, fy, cx, cy, scale);
  animate(fit, `scale(${scale})`, "none", () => { fit.style.transition = ""; });
}
function rvUnzoomCenter() {
  const r = ($("#lz") || $("#lf-img"))?.getBoundingClientRect();
  rvUnzoom(r ? r.left + r.width / 2 : innerWidth / 2, r ? r.top + r.height / 2 : innerHeight / 2);
}
function panning(box) {
  let start = null;
  box.addEventListener("pointerdown", (e) => { start = { x: e.clientX, y: e.clientY, l: box.scrollLeft, t: box.scrollTop }; box.setPointerCapture(e.pointerId); box.classList.add("grab"); });
  box.addEventListener("pointermove", (e) => {
    if (!start) return;
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (Math.abs(dx) + Math.abs(dy) > 4 && S.rv.zoom) S.rv.zoom.dragged = true;
    box.scrollLeft = start.l - dx; box.scrollTop = start.t - dy;
  });
  const end = (e) => {
    if (!start) return; start = null; box.classList.remove("grab");
    const img = $("#lz-img"), z = S.rv.zoom;
    if (z && !z.dragged) { rvUnzoom(e.clientX, e.clientY); return; }
    if (!img || !z) return;
    z.dragged = false;
    const r = box.getBoundingClientRect(), ir = img.getBoundingClientRect();
    z.cx = r.left + r.width / 2; z.cy = r.top + r.height / 2;
    z.fx = (z.cx - ir.left) / ir.width; z.fy = (z.cy - ir.top) / ir.height;
  };
  box.addEventListener("pointerup", end); box.addEventListener("pointercancel", end);
}

const fulls = new Map();
const fullLoading = new Set();
async function loadFull(p) {
  const id = p.name;
  if (fulls.has(id) || fullLoading.has(id)) return;
  fullLoading.add(id);
  const r = await window.pywebview.api.full(S.rv.folder, p.id).catch((e) => ({ failed: String(e) }));
  let w = 0;
  if (r?.src) { const im = new Image(); im.src = r.src; await im.decode().catch(() => {}); w = im.naturalWidth; }
  fullLoading.delete(id);
  const z = S.rv?.zoom;
  if (!w) { if (z && S.rv.focus === id) { z.failed = r?.failed || "neznámá chyba"; renderLoupe(); } return; }
  fulls.set(id, { src: r.src, w }); if (fulls.size > 4) fulls.delete(fulls.keys().next().value);
  if (S.rv.loupe && z && S.rv.focus === id) renderLoupe();
}

function rvRefresh(keepScroll = true) {
  const sc = $("#rv-scroll"), top = sc?.scrollTop;
  rvGroups(); rvGrid(); rvInspector();
  if (keepScroll && sc) $("#rv-scroll").scrollTop = top;
  const t = document.querySelector(`#rv-grid .tile[data-id="${CSS.escape(S.rv.focus || "")}"]`);
  t?.scrollIntoView({ block: "nearest" });
  if (S.rv.loupe) renderLoupe();
  if (S.rv.compare) renderCompare();
}
function rvRerender() { const top = $("#rv-scroll")?.scrollTop; render(); if (top) $("#rv-scroll").scrollTop = top; }
function rvMove(delta) {
  const list = rvList(); if (!list.length) return;
  const i = list.findIndex((p) => p.name === S.rv.focus);
  const j = Math.max(0, Math.min(list.length - 1, i < 0 ? 0 : i + delta));
  rvSelect(list[j].name);
  document.querySelectorAll("#rv-grid .tile").forEach((t) => {
    const on = t.dataset.id === list[j].name;
    t.setAttribute("aria-selected", on); t.tabIndex = on ? 0 : -1;
    if (on) { t.focus({ preventScroll: true }); t.scrollIntoView({ block: "nearest" }); }
  });
  rvInspector(); if (S.rv.loupe) renderLoupe();
}
function rvColumns() {
  const tiles = document.querySelectorAll("#rv-grid .tile");
  if (!tiles.length) return 1;
  const top = tiles[0].offsetTop; let c = 0;
  for (const t of tiles) { if (t.offsetTop !== top) break; c++; }
  return c;
}

async function rvApply(items, record = true) {
  if (isSim()) {
    items.forEach((p) => { p.keep = !p.keep; });
    if (record) S.rv.history.push(items.map((p) => p.name));
    S.rv.written = false; rvRerender(); return;
  }
  const v = S.rv, before = rvList().map((p) => p.name), done = [];
  for (const p of items) {
    const r = await call(isRejected(p) ? "restore" : "reject", v.folder, p.id);
    if (!r) break;
    done.push(p.name);
  }
  if (!done.length) return;
  const r = await call("review", v.folder); if (!r) return;
  v.photos = r.photos;
  if (record) v.history.push(done);
  const left = new Set(rvList().map((p) => p.name)), gone = done.filter((x) => !left.has(x));
  if (gone.length && !v.compare) {
    const i = before.indexOf(done[done.length - 1]);
    rvSelect(before.slice(i + 1).find((x) => left.has(x)) || before.slice(0, i).reverse().find((x) => left.has(x)));
    gone.forEach((x) => document.querySelector(`#rv-grid .tile[data-id="${CSS.escape(x)}"]`)?.classList.add("leaving"));
  } else if (!v.compare) rvSelect(done[0]);
  setTimeout(rvRefresh, gone.length && !v.compare && !reducedMotion() ? 150 : 0);
  if (!record) return;
  const first = rvPhoto(done[0]), one = done.length === 1;
  const what = one ? done[0] : `${n(done.length)} ${plural(done.length, "fotka", "fotky", "fotek")}`;
  toast(isRejected(first) ? `${what} ${one ? "je vyřazená" : "jsou vyřazené"}` : `${what} ${one ? "je" : "jsou"} zpátky ve výběru`,
        true, { label: "Zpět", act: "rv-undo" });
}

async function rvUndo() {
  const step = S.rv?.history.pop();
  if (step) { await rvApply(step.map(rvPhoto).filter(Boolean), false); toast("Vráceno zpět.", true); }
}

function rvKey(e) {
  const v = S.rv;
  if (!v?.photos || ($("#modal").innerHTML && !v.loupe && !v.compare)) return;
  if (e.target.matches("input, select, textarea")) return;
  const k = e.key;
  if (k === "ArrowRight" && !v.compare) rvMove(1);
  else if (k === "ArrowLeft" && !v.compare) rvMove(-1);
  else if (k === "ArrowDown" && !v.loupe && !v.compare) rvMove(rvColumns());
  else if (k === "ArrowUp" && !v.loupe && !v.compare) rvMove(-rvColumns());
  else if (k === " ") { v.compare = false; v.loupe = !v.loupe && !!v.focus; renderLoupe(); }
  else if ((k === "z" || k === "Z") && !e.ctrlKey && !e.metaKey && v.loupe) { if (v.zoom) rvUnzoomCenter(); else rvZoom({}); }
  else if ((k === "z" || k === "Z") && !e.ctrlKey && !e.metaKey && v.compare) { v.compareZoom = !v.compareZoom; renderCompare(); }
  else if (k === "Escape" && v.zoom) rvUnzoomCenter();
  else if (k === "Escape" && v.loupe) { v.loupe = false; renderLoupe(); }
  else if (k === "Escape" && v.compare) { v.compare = false; renderCompare(); }
  else if ((k === "r" || k === "R") && !e.ctrlKey) { const items = [...v.sel].map(rvPhoto).filter((p) => p && isRejected(p)); if (items.length) rvApply(items); }
  else if ((k === "x" || k === "X") && !e.ctrlKey) { const items = [...v.sel].map(rvPhoto).filter((p) => p && !isRejected(p)); if (items.length) rvApply(items); }
  else if ((k === "z" || k === "Z") && (e.ctrlKey || e.metaKey)) rvUndo();
  else if ((k === "c" || k === "C") && !e.ctrlKey && !isSim()) { v.loupe = false; v.compare = !v.compare; v.compareZoom = false; renderCompare(); }
  else return;
  e.preventDefault();
}

// --- dialogy (vč. Dokončit kontrolu… a Klávesové zkratky ?) ---------------------------------

function modal(html) {
  const box = $("#modal"), old = box.querySelector(":scope > .backdrop");
  if (html && old) { box.querySelector("#menu")?.remove(); old.innerHTML = html; } // dialog → dialog bez nového zatmavení
  else if (html) box.innerHTML = `<div class="backdrop" data-act="close-modal-bg">${html}</div>`;
  else {
    // Zavřený dialog dobledne mimo #modal, takže aplikace ho hned bere jako zavřený.
    if (old) { old.inert = true; document.body.append(old); old.animate({ opacity: [1, 0] }, { duration: 140, easing: EASE }).finished.then(() => old.remove()); }
    box.innerHTML = "";
  }
  $("#modal").querySelector("button.primary, button.danger-solid, button")?.focus();
}
function closeModal() {
  if (S.rv) { S.rv.loupe = false; S.rv.compare = false; S.rv.zoom = null; }
  modal("");
  if (S.screen === "import") renderImportSide();
}

function finishReviewDialog() {
  const v = S.rv; if (!v?.photos) return;
  const rej = v.photos.filter(isRejected).length;
  const restored = v.photos.filter((p) => p.group === "restored").length;
  const seen = new Set(SEEN[v.folder] || []);
  const seenCnt = v.photos.filter((p) => isRejected(p) && seen.has(p.name)).length;
  const title = eventInfo({ name: v.name, path: v.folder }).title;
  const trash = S.finishChoice === "trash" && rej > 0;

  modal(`<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t">
    <h2 id="dlg-t">Dokončit kontrolu ${esc(title)}</h2>
    <p>Prohlédl jsi ${n(seenCnt)} z ${n(rej)} vyřazených${restored ? `, ${n(restored)} jsi vrátil do výběru` : ""}.</p>
    <div class="stack" style="gap:12px">
      <label class="fin-opt"><input type="radio" name="fin-mode" value="keep" ${!trash ? "checked" : ""} data-fin-choice>
        <span><b>Jen označit jako zkontrolované</b><small>${rej ? `${n(rej)} fotek zůstane ve složce _ke_smazani.` : "Všechno je ve výběru."}</small></span></label>
      ${rej ? `<label class="fin-opt"><input type="radio" name="fin-mode" value="trash" ${trash ? "checked" : ""} data-fin-choice>
        <span><b>Označit a vyřazené přesunout do koše</b><small>${n(rej)} fotek půjde do Koše Windows – dokud Koš nevysypeš, jdou obnovit.</small></span></label>` : ""}
    </div>
    <div class="dlg-foot">
      <button class="btn ghost" data-act="close-modal">Zrušit</button>
      <button class="btn ${trash ? "danger-solid" : "primary"}" data-act="do-finish-review">
        ${trash ? `Přesunout ${n(rej)} fotek do koše` : "Označit jako zkontrolované"}</button>
    </div></div>`);
}

function shortcutsDialog() {
  const row = (keys, desc) => `<div class="sc-row"><span>${desc}</span><span class="row nowrap" style="gap:4px">${keys.map((k) => `<kbd>${k}</kbd>`).join("")}</span></div>`;
  modal(`<div class="dialog wide" role="dialog" aria-modal="true" aria-labelledby="dlg-t">
    <div class="row nowrap" style="justify-content:space-between"><h2 id="dlg-t">Klávesové zkratky</h2>
      <button class="btn ghost sm" data-act="close-modal">Zavřít <kbd style="margin-left:4px">Esc</kbd></button></div>
    <div class="sc-grid">
      <div class="sc-col"><h3>Kontrola akce</h3>
        ${row(["←", "→"], "Předchozí / další fotka")}
        ${row(["Ctrl", "klik"], "Vybrat víc fotek (2 = porovnat)")}
        ${row(["Shift", "klik"], "Vybrat rozsah fotek")}
        ${row(["R"], "Vrátit vyřazenou do výběru")}
        ${row(["X"], "Vyřadit fotku")}
        ${row(["Ctrl Z"], "Vrátit poslední krok zpět")}
      </div>
      <div class="stack" style="gap:16px">
        <div class="sc-col"><h3>Lupa a porovnání</h3>
          ${row(["Mezerník"], "Otevřít / zavřít lupu 1:1")}
          ${row(["Z"], "Přepnout celá fotka / 1:1")}
          ${row(["C"], "Porovnat 2 fotky vedle sebe")}
        </div>
        <div class="sc-col"><h3>Knihovna a panely</h3>
          ${row(["Ctrl F"], "Hledat akci v knihovně")}
          ${row(["Ctrl A"], "Vybrat zobrazené akce")}
          ${row(["Ctrl ["], "Sbalit / rozbalit levý panel")}
          ${row(["Ctrl ]"], "Sbalit / rozbalit pravý panel")}
          ${row(["?"], "Zobrazit tuhle nápovědu")}
        </div>
      </div>
    </div></div>`);
}

function cullDialog(folder) {
  S.pendingCull = folder;
  modal(`<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t">
    <h2 id="dlg-t">Roztřídit složku</h2><p class="hint" style="overflow-wrap:anywhere">${esc(folder)}</p>
    <div class="notice warn">${ICON.alert}<div class="t"><span>Fotky se přesunou do _vyber a _ke_smazani. Jestli už je akce v Lightroomu, nejdřív ji z katalogu odeber.</span></div></div>
    <div class="stack" style="gap:14px">${optsHtml()}</div>
    <div class="dlg-foot"><button class="btn ghost" data-act="close-modal">Zrušit</button><button class="btn primary" data-act="run-cull">Roztřídit</button></div></div>`);
}

function trashDialog(folder, count) {
  modal(`<div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t" aria-describedby="dlg-d">
    <h2 id="dlg-t">Přesunout ${n(count)} vyřazených fotek do Koše?</h2>
    <p id="dlg-d">Celá složka _ke_smazani (RAW i JPG) půjde do Koše Windows. Dokud Koš nevysypeš, jdou obnovit. Vrátit třídění pak už nepůjde.</p>
    <div class="dlg-foot"><button class="btn ghost" data-act="close-modal">Nechat</button>
      <button class="btn danger-solid" data-act="do-trash" data-path="${esc(folder)}">Přesunout do Koše</button></div></div>`);
}

function culledDialog(st) {
  modal(`<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t" aria-describedby="dlg-d">
    <h2 id="dlg-t">„${esc(st.name)}“ už je roztříděná</h2><p class="hint" style="overflow-wrap:anywhere">${esc(st.path)}</p>
    <p id="dlg-d">Můžeš projít vyřazené fotky a vrátit chyby AI, nebo celé třídění vrátit do původního stavu.</p>
    <div class="dlg-foot"><button class="btn ghost" data-act="close-modal">Zavřít</button>
      <button class="btn" data-act="do-undo" data-path="${esc(st.path)}">Vrátit třídění</button>
      <button class="btn primary" data-act="review" data-path="${esc(st.path)}">Zkontrolovat</button></div></div>`);
}

function similarDialog(folder) {
  modal(`<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t">
    <h2 id="dlg-t">Podobné záběry v 5 ★</h2><p class="hint" style="overflow-wrap:anywhere">${esc(folder)}</p>
    <p>Fotky s 5 ★ seskupím podle podobnosti a času. V každé skupině navrhnu, které nechat a které zvážit vyřadit; návrh klávesami upravíš a zapíšeš do XMP jako klíčová slova.</p>
    <div class="notice warn">${ICON.alert}<div class="t"><span>Nejdřív v Lightroomu označ fotky akce a ulož metadata do souborů (<b>Ctrl+S</b>).</span></div></div>
    <div class="dlg-foot"><button class="btn ghost" data-act="close-modal">Zrušit</button><button class="btn primary" data-act="run-similar" data-path="${esc(folder)}">Najít podobné</button></div></div>`);
}

function leaveSimilarDialog() {
  modal(`<div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t" aria-describedby="dlg-d">
    <h2 id="dlg-t">Odejít bez zápisu?</h2>
    <p id="dlg-d">Návrh podobných záběrů ještě není zapsaný do XMP. Když odejdeš, Lightroom ho neuvidí.</p>
    <div class="dlg-foot"><button class="btn ghost" data-act="close-modal">Zůstat</button>
      <button class="btn" data-act="leave-similar">Odejít</button>
      <button class="btn primary" data-act="sim-write-leave">Zapsat a odejít</button></div></div>`);
}

function undoDialog(folder) {
  modal(`<div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t" aria-describedby="dlg-d">
    <h2 id="dlg-t">Vrátit třídění?</h2><p class="hint" style="overflow-wrap:anywhere">${esc(folder)}</p>
    <p id="dlg-d">Fotky z _ke_smazani se vrátí zpátky a hvězdičky a klíčová slova od Fotosortu se z XMP odstraní.</p>
    <div class="dlg-foot"><button class="btn ghost" data-act="close-modal">Nechat</button>
      <button class="btn primary" data-act="do-undo" data-path="${esc(folder)}">Vrátit třídění</button></div></div>`);
}

// --- průvodce prvním spuštěním a dvousloupcové Nastavení ------------------------------------

function settingsBack() { const b = S.back || "library"; S.back = null; b === "library" ? goHome() : go(b); }

async function loadAiInfo() {
  if (S.aiInfo) return;
  S.aiInfo = await window.pywebview.api.ai_info().catch(() => null);
  if (S.screen !== "setup") topbar(); else if (S.setup.step === 2) render();
  if (S.screen === "settings" && S.settingsNav === "ai") render();
}

async function startSetup() {
  S.lib = await call("library_info");
  S.setup = {
    step: 0, byYear: S.lib?.by_year ?? S.init.settings.by_year, dl: false,
    comps: Object.fromEntries(S.init.components.map((c) => [c.id, true])),
  };
  go("setup"); loadAiInfo();
}

async function finishSetup() {
  const r = await call("save_settings", { root: S.init.root, by_year: S.setup.byYear, setup_done: true });
  if (r) S.init = r;
  S.setup = null; go("library");
}

async function download(ids) {
  if (!ids.length) return;
  const r = await call("start_download", ids);
  if (r?.running) { S.dl = { running: true }; pollDownload(); }
}

let dlTimer;
async function pollDownload() {
  clearTimeout(dlTimer);
  const d = await window.pywebview.api.download_state().catch(() => null); if (!d) return;
  S.dl = d; S.init.components = d.components;
  const ai = d.components.find((c) => c.id === "aesthetic")?.installed;  // knihovny se právě doinstalovaly
  if (ai && !S.init.ai) { S.init.ai = true; S.opts.ai = true; S.aiInfo = null; loadAiInfo(); }
  if (d.error) toast(`Stažení se nepovedlo: ${d.error}. ${S.init.ai ? "Modely se stáhnou při prvním třídění." : "Zkus to znovu v Nastavení."}`);
  if (S.screen === "settings" || S.screen === "setup") { const box = $("#comps"); if (box) box.outerHTML = compsHtml(); }
  if (d.running) dlTimer = setTimeout(pollDownload, 800);
}

const libExample = (byYear) => `${byYear ? "2026\\" : ""}260812_Norsko`;

function libStatus(info) {
  const root = esc(S.init.root);
  const [dotCls, title, sub] = !info?.exists ? ["off", `Složka ${root} zatím neexistuje`, "Vytvořím ji při prvním importu."]
    : !info.events ? ["off", "Složka je zatím prázdná", "Knihovnu vytvořím při prvním importu."]
    : ["", `Našel jsem ${n(info.events)} ${plural(info.events, "akci", "akce", "akcí")}${info.years.length ? ` z ${info.years[0] === info.years.at(-1) ? `roku ${info.years[0]}` : `let ${info.years.join("–")}`}` : ""}`,
       `${info.by_year ? "Uspořádané po letech" : "Všechny v jedné složce"}, pojmenované jako ${libExample(info.by_year)}.`];
  return `<div class="infobox" role="status"><span class="dot ${dotCls}"></span><span class="stack" style="gap:2px"><b style="font-weight:500">${title}</b><span class="hint">${sub}</span></span></div>`;
}

function namingHtml(byYear) {
  const opt = (v, label, sub) => `<button class="choice" role="radio" aria-checked="${byYear === v}" data-act="naming" data-by-year="${v ? 1 : 0}">
    <input type="radio" tabindex="-1" ${byYear === v ? "checked" : ""} aria-hidden="true"><span class="stack" style="gap:2px"><span style="font-weight:500">${label}</span><small>${sub}</small></span></button>`;
  const root = S.init.root.replace(/\\+$/, "");
  const tree = byYear ? `${root}\\\n└ 2026\\\n  └ 260812_Norsko\\\n    ├ _vyber · do Lightroomu (★★★ a ★)\n    ├ _upraveno · tvoje exporty\n    └ _ke_smazani · vyřazené ke kontrole`
    : `${root}\\\n└ 260812_Norsko\\\n  ├ _vyber · do Lightroomu (★★★ a ★)\n  ├ _upraveno · tvoje exporty\n  └ _ke_smazani · vyřazené ke kontrole`;
  return `<div class="stack" role="radiogroup" aria-label="Uspořádání knihovny" style="gap:8px">
      ${opt(true, "Po letech (doporučeno)", `${esc(root)}\\2026\\260812_Norsko · ideální pro větší knihovny`)}
      ${opt(false, "Všechno v jedné složce", `${esc(root)}\\260812_Norsko · jednodušší pro menší knihovny`)}</div>
    <pre class="tree">${esc(tree)}</pre>`;
}

// Katalog Lightroomu (nepovinný): odtud se berou 5 ★ a vlajky pro trénink.
function catalogItem() {
  const c = S.init.catalog;
  const status = c.exists ? "Odtud beru 5 ★ a vlajky pro trénink osobního modelu. Katalog jen čtu, nic v něm neměním."
    : c.custom ? "Vybraný katalog teď nevidím (odpojený disk?). Trénink pak bere hvězdičky jen z XMP."
    : "Ve výchozím umístění katalog není. Když Lightroom používáš, vyber jeho .lrcat, jinak to nech být.";
  return `<div class="set-item"><div style="min-width:0"><div class="si-title">Katalog Lightroomu <span class="hint">(nepovinné)</span></div>
      <div class="si-sub" style="overflow-wrap:anywhere">${esc(c.path)}</div><div class="si-sub">${status}</div></div>
    <button class="btn" data-act="catalog">Vybrat…</button></div>`;
}

function compsHtml() {
  const st = S.screen === "setup" ? S.setup : null, dl = S.dl || {};
  const rows = S.init.components.map((c) => {
    const on = st ? !!st.comps[c.id] : true;
    const busy = dl.running && dl.current === c.id;
    // Bez knihoven (instalačka je bez nich) se stáhnou spolu s modelem: velikost je součet.
    const state = c.ready ? "Staženo" : busy ? (c.installed ? "Stahuji…" : "Instaluji…") : c.installed ? c.size : `${c.libs_size} + ${c.size}`;
    return `<div class="comp-row">
      <div class="stack" style="gap:6px;flex:1;min-width:0">
        <div><b style="font-weight:600">${esc(c.name)}</b><small>${esc(c.desc)}</small></div>
        ${busy ? '<span class="track indet"><span></span></span>' : ""}
      </div>
      <div class="row nowrap" style="gap:14px">
        <span class="num ${c.ready ? "st-good" : "hint"}" style="font-size:12.5px">${state}</span>
        ${st && !c.ready ? `<input type="checkbox" class="switch" role="switch" aria-label="${esc(c.name)}" data-act="comp" data-id="${c.id}" ${on ? "checked" : ""}>` : ""}
      </div>
    </div>`;
  }).join("");
  const missing = S.init.components.filter((c) => !c.ready);
  const note = dl.running ? "Stahuji na pozadí · aplikaci můžeš mezitím používat."
    : dl.error ? `Stažení se nepovedlo (${esc(dl.error)}). Zkus to znovu, třeba až budeš online.`
    : !S.init.ai ? "AI knihovny se stáhnou jednou spolu s modely. Bez nich pojede třídění jen s technickou kontrolou."
    : missing.length ? "Modely se stáhnou jednou. Když je nestáhneš teď, stáhnou se při prvním třídění." : "Všechno je stažené a připravené.";
  return `<div id="comps" class="stack" style="gap:12px">
    <div class="comp-card">${rows}</div>
    <div class="row" style="justify-content:space-between"><span class="hint">${note}</span>
      ${S.screen === "settings" && missing.length && !dl.running ? '<button class="btn sm" data-act="download">Stáhnout teď</button>' : ""}</div></div>`;
}

// Proč AI neběží na kartě NVIDIA, kterou počítač má.
const GPU_PROBLEM = {
  cpu_torch: "Je nainstalovaná AI pro procesor. Přeinstaluj ji pro grafickou kartu.",
  driver: "AI pro grafiku je nainstalovaná, ale ovladač karty ji nepustí. Aktualizuj ovladač NVIDIA (nvidia.com/drivers) a restartuj počítač.",
  old_driver: "Ovladač karty je moc starý nebo nejde přečíst. Aktualizuj ovladač NVIDIA (nvidia.com/drivers) a restartuj počítač.",
};

function aiDevice() {
  const a = S.aiInfo, why = GPU_PROBLEM[a?.problem];
  const label = !a ? '<span class="hint">Zjišťuji grafickou kartu…</span>'
    : a.device === "gpu" ? `Našel jsem kartu <b>${esc(a.name)}</b>, AI poběží rychle.`
    : why ? `<b>${esc(a.name)}</b> · AI teď běží na procesoru. ${why}`
    : "Bez NVIDIA karty · AI poběží na procesoru pomaleji.";
  const fix = a?.problem === "cpu_torch" && S.screen === "settings"
    ? `<button class="btn sm" data-act="reinstall-gpu" ${S.dl?.running ? "disabled" : ""} title="Stáhne ~2,5 GB, Fotosort se zavře a po instalaci znovu otevře">Přeinstalovat AI pro GPU</button>` : "";
  return `<div class="infobox"><span class="dot ${a?.device === "gpu" ? "" : "off"}"></span><span style="flex:1">${label}</span>${fix}
    ${a?.device ? `<span class="num ${a.device === "gpu" ? "st-good" : "hint"}" style="font-size:12px;font-weight:600">${a.device.toUpperCase()}</span>` : ""}</div>`;
}

function renderSetup() {
  topbar();
  const st = S.setup, step = st.step;
  const steps = ["1 · Knihovna", "2 · Pojmenování", "3 · AI modely", "4 · Hotovo"].map((l, i) =>
    `<li class="stp ${i < step ? "done" : i === step ? "now" : ""}" ${i === step ? 'aria-current="step"' : ""}><i></i>${l}</li>`).join("");
  const head = (h, p) => `<div class="stack" style="gap:6px"><h1 class="setup-h">${h}</h1><p class="muted" style="line-height:1.5">${p}</p></div>`;
  const body = [
    () => `${head("Kde máš fotky", "Fotosort pracuje se složkami přímo u tebe na disku. Fotky nikam nenahrává a nic nemaže bez tvého potvrzení.")}
      <div class="row nowrap" style="gap:8px"><span class="input-box" style="flex:1">${esc(S.init.root)}</span>
        <button class="btn" style="height:36px" data-act="root">Vybrat…</button></div>
      ${libStatus(S.lib)}
      <div class="set-list">${catalogItem()}</div>`,
    () => `${head("Pojmenování akcí", "Každé focení dostane vlastní složku s datem na začátku, aby se v knihovně správně řadily.")}${namingHtml(st.byYear)}`,
    () => `${head("AI modely", "Stáhnou se jednou a pak všechno běží lokálně na tvém PC. Bez nich pozná jen ostrost, série a expozici.")}${aiDevice()}${compsHtml()}`,
    () => `${head("Hotovo", "Vlož SD kartu a import se nabídne sám. Nebo rovnou otevři libovolnou akci z knihovny.")}
      <dl class="kv" style="padding:14px 16px;border-radius:8px;background:var(--s1);border:1px solid var(--line);grid-template-columns:120px 1fr">
        <dt>Knihovna</dt><dd>${esc(S.init.root)}${S.lib?.events ? ` · ${n(S.lib.events)} ${plural(S.lib.events, "akce", "akce", "akcí")}` : ""}</dd>
        <dt>Pojmenování</dt><dd>${st.byYear ? "Rok\\RRMMDD_Název" : "RRMMDD_Název"}</dd>
        <dt>AI</dt><dd>${S.dl?.running ? "Stahuje se na pozadí" : !S.init.ai ? "Jen technická kontrola" : `Připraveno (${S.aiInfo?.device === "gpu" ? "GPU" : "CPU"})`}</dd></dl>`,
  ][step]();
  const primary = ["Pokračovat", "Pokračovat", st.dl || !S.init.components.some((c) => !c.ready && st.comps[c.id]) ? "Pokračovat" : "Stáhnout a pokračovat", "Otevřít knihovnu"][step];
  $("#screen").innerHTML = `<div class="page-shell"><main class="scroll-main"><div class="setup-col">
    <ol class="wsteps" aria-label="Kroky">${steps}</ol>
    <section class="stack" style="gap:18px">${body}</section>
    <footer class="setup-foot">
      ${step ? `<button class="btn ghost big" data-act="setup-step" data-step="${step - 1}">Zpět</button>` : ""}<span class="grow"></span>
      ${step === 2 && S.init.components.some((c) => !c.ready) && !st.dl ? '<button class="btn ghost big" data-act="setup-next" data-skip="1">Stáhnu později</button>' : ""}
      <button class="btn primary big" data-act="setup-next">${primary}</button></footer></div></main></div>`;
}

function renderSettings() {
  topbar();
  const navGroups = [
    { title: "Knihovna a soubory", items: [["library", "Knihovna", ICON.folder], ["naming", "Pojmenování", ICON.tag], ["lightroom", "Lightroom", ICON.sliders]] },
    { title: "Výkon a modely", items: [["ai", "AI a výkon", ICON.chip]] },
    { title: "Aplikace", items: [["appearance", "Vzhled", ICON.sun], ["updates", "Aktualizace", ICON.refresh], ["about", "O aplikaci", ICON.info]] },
  ];
  const navHtml = navGroups.map((g) => `<h3>${g.title}</h3>${g.items.map(([id, lbl, ic]) =>
    `<button data-act="settings-nav" data-val="${id}" ${S.settingsNav === id ? 'aria-current="true"' : ""}>
      <span class="s-ic">${ic}</span><span>${lbl}</span></button>`).join("")}`).join("");

  const rvBg = BGS[RV_PREFS.bg] ? RV_PREFS.bg : "dark";
  const sections = {
    library: () => `<div class="set-head">${ICON.folder}<h2>Knihovna</h2></div>
      <div class="set-list">
        <div class="set-item"><div><div class="si-title">Složka knihovny</div><div class="si-sub">${esc(S.init.root)}${S.lib?.events ? ` · ${n(S.lib.events)} ${plural(S.lib.events, "akce", "akce", "akcí")}` : ""}</div></div>
          <button class="btn" data-act="root">Změnit…</button></div>
        <div class="set-item"><div id="by-year-l"><div class="si-title">Akce ve složkách po letech</div>
          <div class="si-sub">${esc(S.init.root)}\\2026\\260812_Norsko místo ${esc(S.init.root)}\\260812_Norsko</div></div>
          <input type="checkbox" class="switch" role="switch" aria-labelledby="by-year-l" data-act="naming-sw" ${S.init.settings.by_year ? "checked" : ""}></div>
      </div>${libStatus(S.lib)}`,
    naming: () => `<div class="set-head">${ICON.tag}<h2>Pojmenování</h2></div>${namingHtml(S.init.settings.by_year)}`,
    lightroom: () => `<div class="set-head">${ICON.sliders}<h2>Lightroom Classic</h2></div>
      <div class="set-list">
        <div class="set-item"><div style="min-width:0"><div class="si-title">Aplikace Lightroom Classic</div><div class="si-sub" style="overflow-wrap:anywhere">${esc(S.init.lightroom_path)}</div></div>
          <span class="row nowrap ${S.init.lightroom ? "st-good" : "hint"}" style="gap:6px;font-size:12.5px"><span class="dot ${S.init.lightroom ? "" : "off"}"></span>${S.init.lightroom ? "Nalezen" : "Nenalezen"}</span></div>
        ${catalogItem()}
      </div>`,
    ai: () => `<div class="set-head">${ICON.chip}<h2>AI a výkon</h2></div>${aiDevice()}${compsHtml()}`,
    appearance: () => `<div class="set-head">${ICON.sun}<h2>Vzhled</h2></div>
      <div class="set-list">
        <div class="set-item"><div><div class="si-title">Motiv rozhraní</div><div class="si-sub">Čistá neutrální šedá R=G=B bez barevného nádechu kolem fotek.</div></div>
          <div class="tabs"><button aria-selected="${S.theme === "dark"}" data-act="set-theme" data-val="dark">Tmavý</button>
            <button aria-selected="${S.theme === "light"}" data-act="set-theme" data-val="light">Světlý</button></div></div>
        <div class="set-item"><div><div class="si-title">Výchozí pozadí v Kontrole akce</div><div class="si-sub">Okolí fotek v mřížce, lupě 1:1 i porovnání vedle sebe.</div></div>
          <div class="tabs">${Object.entries(BGS).map(([k, [l]]) => `<button aria-selected="${rvBg === k}" data-act="rv-bg-set" data-bg="${k}">${l}</button>`).join("")}</div></div>
      </div>`,
    updates: () => `<div class="set-head">${ICON.refresh}<h2>Aktualizace</h2></div>
      <div class="set-list">
        <div class="set-item"><div><div class="si-title">Fotosort ${esc(S.init.version || "")}</div><div class="si-sub">${S.update?.checking ? "Hledám novou verzi…"
          : S.update?.available ? (S.update.version ? `Je dostupná verze ${esc(S.update.version)}.` : `Je dostupná nová verze (${n(S.update.available)} změn).`)
          : S.update?.reason ? `<span class="st-warn">${esc(S.update.reason)}</span>` : "Máš nejnovější verzi Fotosortu."}</div>
          ${S.update?.blocked ? `<div class="si-sub st-warn">${esc(S.update.blocked)}</div>` : ""}</div>
          ${S.update?.available ? `<button class="btn primary" data-act="update" ${S.update.blocked || S.updating ? "disabled" : ""}>Aktualizovat a restartovat</button>`
            : `<button class="btn" data-act="check-upd" ${S.update?.checking ? "disabled" : ""}>Zkontrolovat</button>`}</div>
      </div>`,
    about: () => `<div class="set-head">${ICON.info}<h2>O aplikaci</h2></div>
      <div class="set-list">
        <div class="set-item"><div><div class="si-title">Klávesové zkratky</div><div class="si-sub">Ovládání mřížky, lupy, porovnání i panelů (otevřeš kdykoli klávesou ?).</div></div>
          <button class="btn" data-act="shortcuts">Zobrazit zkratky</button></div>
        <div class="set-item"><div><div class="si-title">Průvodce prvním spuštěním</div><div class="si-sub">Znovu projde složku knihovny, pojmenování a AI modely.</div></div>
          <button class="btn" data-act="setup-again">Spustit průvodce</button></div>
        <div class="set-item"><div><div class="si-title">Soukromí a zpracování</div><div class="si-sub">Veškeré třídění, AI i trénink běží lokálně na tvém PC bez odesílání fotek.</div></div>
          <span class="st-good" style="font-size:12.5px">100 % offline</span></div>
        <div class="set-item"><div style="min-width:0"><div class="si-title">Odinstalovat Fotosort</div><div class="si-sub" style="overflow-wrap:anywhere">${S.init.uninstall
          ? "Odebere aplikaci z počítače. Knihovna fotek zůstane."
          : `Tahle kopie není nainstalovaná instalačkou, spouští se ze složky ${esc(S.init.appDir)}. Odinstalace není potřeba, stačí tu složku smazat.`}</div></div>
          ${S.init.uninstall ? '<button class="btn danger" data-act="uninstall">Odinstalovat…</button>' : ""}</div>
      </div>`,
  };

  $("#screen").innerHTML = `<div class="page-shell">
    <div class="subbar"><button class="icon-btn" data-act="settings-back" aria-label="Zpět">${ICON.back}</button>
      <h1>Nastavení</h1><span class="hint">Změny se ukládají hned.</span></div>
    <div class="page-body">
      <nav class="set-nav" aria-label="Kategorie nastavení" data-panel="settings">${navHtml}</nav>
      <main class="scroll-main"><div class="center-wrap settings">${(sections[S.settingsNav] || sections.library)()}</div></main>
    </div></div>`;
}

function render() {
  ({
    library: renderLibrary, import: renderImport, models: renderModels, progress: renderProgress,
    done: renderDone, review: renderReview, trained: renderTrained, setup: renderSetup, settings: renderSettings,
  }[S.screen])();
  panels();
}

// --- roztahovatelné a sbalitelné postranní panely (Ctrl+[ levý, Ctrl+] pravý) ---------------

const PANEL = {
  groups: { w: 220, min: 170, max: 360, left: true, label: "skupiny" },
  inspector: { w: 320, min: 260, max: 560, label: "panel fotky" },
  side: { w: 320, min: 270, max: 480, label: "postranní panel" },
  settings: { w: 228, min: 180, max: 320, left: true, label: "kategorie nastavení" },
  timeline: { w: 150, min: 110, max: 240, label: "časovou osu" },
};
const PANELS = JSON.parse(localStorage.getItem("fotosort.panels") || "{}");
const savePanels = () => localStorage.setItem("fotosort.panels", JSON.stringify(PANELS));
const ICON_PANEL = (left) => svg(`<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M${left ? 9 : 15} 4v16"/>`, 15);

function panels() {
  for (const el of document.querySelectorAll("[data-panel]:not([data-ready])")) {
    el.dataset.ready = 1;
    const key = el.dataset.panel, d = PANEL[key], p = (PANELS[key] ||= {});
    el.style.width = `${p.w || d.w}px`;
    const h = document.createElement("div");
    h.className = `panel-handle ${d.left ? "left" : "right"}`;
    h.setAttribute("role", "separator"); h.setAttribute("aria-orientation", "vertical"); h.tabIndex = 0;
    h.setAttribute("aria-label", `Šířka: ${d.label}`); h.title = "Táhni pro změnu šířky · dvojklik vrátí výchozí";
    h.innerHTML = `<button class="icon-btn fold" data-act="panel-fold" data-panel-key="${key}" aria-label="Sbalit ${d.label}" title="Sbalit ${d.label} (${d.left ? "Ctrl+[" : "Ctrl+]"})">${d.left ? ICON.chevLeft : ICON.chevRight}</button>`;
    const rail = document.createElement("div");
    rail.className = `panel-rail ${d.left ? "left" : "right"}`;
    rail.innerHTML = `<button class="icon-btn sm" data-act="panel-fold" data-panel-key="${key}" aria-label="Rozbalit ${d.label}" title="Rozbalit ${d.label} (${d.left ? "Ctrl+[" : "Ctrl+]"})">${ICON_PANEL(d.left)}</button>`;
    el.insertAdjacentElement(d.left ? "afterend" : "beforebegin", h);
    el.insertAdjacentElement(d.left ? "beforebegin" : "afterend", rail);
    el._handle = h; el._rail = rail;
    panelState(el);
    const setW = (w) => { p.w = Math.round(Math.max(d.min, Math.min(d.max, w))); el.style.width = `${p.w}px`; h.setAttribute("aria-valuenow", p.w); };
    h.setAttribute("aria-valuemin", d.min); h.setAttribute("aria-valuemax", d.max); h.setAttribute("aria-valuenow", p.w || d.w);
    h.addEventListener("pointerdown", (e) => {
      if (e.button !== 0 || e.target.closest(".fold")) return;
      const x0 = e.clientX, w0 = el.getBoundingClientRect().width;
      h.setPointerCapture(e.pointerId); h.classList.add("drag"); document.body.classList.add("resizing");
      const move = (m) => {
        const w = w0 + (d.left ? 1 : -1) * (m.clientX - x0);
        // Přetažení výrazně pod minimum panel sbalí (jako v Lightroomu / VS Code).
        if (w < d.min - 48) { up(); h.releasePointerCapture(m.pointerId); p.closed = true; savePanels(); panelState(el); el._rail.querySelector("button").focus(); return; }
        setW(w);
      };
      const up = () => { h.removeEventListener("pointermove", move); h.classList.remove("drag"); document.body.classList.remove("resizing"); savePanels(); };
      h.addEventListener("pointermove", move); h.addEventListener("pointerup", up, { once: true }); h.addEventListener("pointercancel", up, { once: true });
    });
    h.addEventListener("dblclick", (e) => { if (!e.target.closest(".fold")) { delete p.w; setW(d.w); delete p.w; savePanels(); } });
    h.addEventListener("keydown", (e) => {
      const k = { ArrowLeft: -16, ArrowRight: 16 }[e.key]; if (!k) return;
      e.preventDefault(); e.stopPropagation(); setW((p.w || d.w) + (d.left ? k : -k)); savePanels();
    });
  }
}
function panelState(el) {
  const closed = !!PANELS[el.dataset.panel]?.closed, off = !!el.dataset.off;
  el.hidden = off || closed; el._handle.hidden = off || closed; el._rail.hidden = off || !closed;
}
function panelFold(key) {
  const el = document.querySelector(`[data-panel="${key}"]`); if (!el) return;
  const p = (PANELS[key] ||= {}); p.closed = !p.closed; savePanels(); panelState(el);
  (p.closed ? el._rail : el._handle).querySelector("button").focus();
}

// --- akce a události ------------------------------------------------------------------------

async function act(name, el, e = {}) {
  if (S.screen === "library" && S.libSel.size && el.dataset?.cover && (name === "review" || name === "cull")) name = "lib-pick";
  switch (name) {
    case "lib-pick": libPick(el.dataset.path, e.shiftKey); break;
    case "lib-sel-toggle": {
      const shown = [...document.querySelectorAll("[data-pick]")].map((x) => x.dataset.path);
      if (S.libSel.size === shown.length) S.libSel.clear(); else shown.forEach((p) => S.libSel.add(p));
      renderSel(); break;
    }
    case "lib-sel-all": document.querySelectorAll("[data-pick]").forEach((x) => S.libSel.add(x.dataset.path)); renderSel(); break;
    case "lib-sel-none": S.libSel.clear(); renderSel(); break;
    case "lib-done": setDone([...S.libSel], !!el.dataset.done); break;
    case "lib-done-one": setDone([el.dataset.path], el.getAttribute("aria-pressed") !== "true"); break;
    case "lib-done-undo": $("#toast").hidden = true; if (S.lastDone) setDone(S.lastDone.paths, !S.lastDone.done); break;
    case "tl-jump": {
      const key = CSS.escape(el.dataset.tl);
      const target = document.querySelector(`[data-month-h="${key}"], [data-month="${key}"]`) || document.getElementById(`yr-${el.dataset.tl}`);
      const k = el.classList.contains("yr-btn") ? el.nextElementSibling?.dataset.tl || el.dataset.tl : el.dataset.tl;
      S.activeTimeline = k;
      tlLock = Date.now() + 900;
      target?.scrollIntoView({ behavior: REDUCE.matches ? "auto" : "smooth", block: "start" });
      tlMarks(k);
      // Krátce zvýraznit akce z vybraného měsíce (u roku všechny akce roku), ať je hned vidět, kde začíná.
      document.querySelectorAll(".ev.flash").forEach((x) => x.classList.remove("flash"));
      const hit = document.querySelectorAll(el.classList.contains("yr-btn") ? `#yr-${CSS.escape(el.dataset.tl)} .ev` : `.ev[data-month="${key}"]`);
      requestAnimationFrame(() => hit.forEach((x) => x.classList.add("flash")));
      setTimeout(() => hit.forEach((x) => x.classList.remove("flash")), 1600);
      break;
    }
    case "home": if (S.screen === "review" && isSim() && !S.rv.written) leaveSimilarDialog(); else goHome(); break;
    case "leave-similar": modal(""); goHome(); break;
    case "sim-write": writeSimilar(); break;
    case "sim-write-leave": modal(""); await writeSimilar(); if (S.rv.written) goHome(); break;
    case "similar": similarDialog(el.dataset.path); break;
    case "run-similar": { const r = await call("start_similar", el.dataset.path); if (r) { modal(""); beginJob("similar", 1); } break; }
    case "mod": {
      const m = el.dataset.mod;
      if (S.screen === "review" && isSim() && !S.rv.written) { leaveSimilarDialog(); break; }
      if (m === "library") goHome();
      else if (m === "models") go("models");
      else if (!S.scan && !S.scanCard && S.init.cards.length) startImport(S.init.cards[0].path);
      else go("import");
      break;
    }
    case "job": go("progress"); break;
    case "filter": S.filter = el.dataset.f; renderLibrary(); break;
    case "panel-fold": panelFold(el.dataset.panelKey); break;
    case "lib-limit": setLimit(el.dataset.n); break;
    case "lib-step": setLimit(Math.max(1, (S.libLimit || S.libLast) + +el.dataset.d)); break;
    case "lib-view": S.libView = el.dataset.view; localStorage.setItem("fotosort.libView", S.libView); renderLibrary(); break;
    case "menu": openMenu(el); break;
    case "import": if (el.dataset.card) startImport(el.dataset.card); break;
    case "root": {
      const r = await call("choose_root");
      if (r) { Object.assign(S.init, { root: r.root, recent: r.recent, rootExists: r.library.exists }); S.lib = r.library;
        if (S.setup && S.lib.by_year != null) S.setup.byYear = S.lib.by_year; render(); }
      break;
    }
    case "settings":
    case "settings-ai":
      if (S.screen === "settings" && name === "settings") { settingsBack(); break; }
      if (S.screen !== "settings") S.back = S.screen;
      if (name === "settings-ai") S.settingsNav = "ai";
      S.lib = await call("library_info"); go("settings"); pollDownload(); break;
    case "settings-back": settingsBack(); break;
    case "settings-nav": S.settingsNav = el.dataset.val; renderSettings(); break;
    case "set-theme": S.theme = el.dataset.val; localStorage.setItem("fotosort.theme", S.theme); applyTheme(); renderSettings(); break;
    case "rv-bg-set": RV_PREFS.bg = el.dataset.bg; localStorage.setItem("fotosort.review", JSON.stringify(RV_PREFS)); renderSettings(); break;
    case "check-upd": checkUpdate(); break;
    case "catalog": { const c = await call("choose_catalog"); if (c) { S.init.catalog = c; render(); } break; }
    case "reinstall-gpu": {
      const r = await call("reinstall_gpu");
      if (r) toast("Fotosort se zavře, AI pro grafiku se nainstaluje v novém okně a pak se znovu otevře.", true);
      break;
    }
    case "uninstall": uninstallDialog(); break;
    case "do-uninstall": {
      el.disabled = true; el.textContent = "Odinstalovávám…";
      const r = await call("uninstall", !$("#un-data").checked);
      if (r) toast("Fotosort se zavře a odinstaluje.", true); else { el.disabled = false; el.textContent = "Odinstalovat"; }
      break;
    }
    case "setup-again": startSetup(); break;
    case "setup-skip": finishSetup(); break;
    case "setup-step": S.setup.step = +el.dataset.step; render(); break;
    case "setup-next": {
      const st = S.setup;
      if (st.step === 2 && !st.dl && !el.dataset.skip) { await download(Object.keys(st.comps).filter((k) => st.comps[k])); st.dl = true; }
      if (st.step === 3) { finishSetup(); break; }
      st.step += 1; render(); break;
    }
    case "naming": {
      const by = el.dataset.byYear === "1";
      if (S.screen === "setup") { S.setup.byYear = by; render(); }
      else { const r = await call("save_settings", { by_year: by }); if (r) { S.init = r; render(); } }
      break;
    }
    case "naming-sw": {
      const r = await call("save_settings", { by_year: el.checked });
      if (r) { S.init = r; toast("Uloženo.", true); renderSettings(); }
      break;
    }
    case "comp": { const k = el.dataset.id; S.setup.comps[k] = el.checked; render(); break; }
    case "download": await download(S.init.components.filter((c) => !c.ready).map((c) => c.id)); break;
    case "open": call("open_path", el.dataset.path); break;
    case "lightroom": call("open_lightroom"); break;
    case "pick-cull": {
      const f = await call("choose_folder"); if (!f) break;
      const st = await call("folder_state", f);
      if (st) st.culled ? culledDialog(st) : cullDialog(st.path);
      break;
    }
    case "cull": cullDialog(el.dataset.path); break;
    case "strict": {
      S.opts.strictness = +el.dataset.v;
      el.parentElement.querySelectorAll("button").forEach((b) => { const on = b === el; b.setAttribute("aria-checked", on); b.setAttribute("aria-selected", on); });
      el.parentElement.nextElementSibling.textContent = STRICT[S.opts.strictness][1]; break;
    }
    case "cut": {
      const i = +el.dataset.i;
      S.cuts.has(i) ? S.cuts.delete(i) : S.cuts.add(i);
      render(); refreshPreview(); break;
    }
    case "run-import": {
      const r = await call("start_import", [...S.cuts], Array.from(S.names, (x) => x || ""), { ...S.opts, ai: S.opts.ai && S.init.ai });
      if (r) { S.scanCard = ""; beginJob("import", S.cuts.size + 1); } break;
    }
    case "run-cull": {
      const r = await call("start_cull", S.pendingCull, { ...S.opts, ai: S.opts.ai && S.init.ai });
      if (r) { modal(""); beginJob("cull", 1); } break;
    }
    case "cancel": el.disabled = true; el.textContent = "Ruším…"; call("cancel"); break;
    case "review": modal(""); openReview(el.dataset.path); break;
    case "rv-group": S.rv.group = el.dataset.g; rvSelect(rvList()[0]?.name); rvRefresh(false); $("#rv-scroll").scrollTop = 0; break;
    case "rv-pick":
      rvSelect(el.dataset.id, e.shiftKey ? "range" : e.ctrlKey || e.metaKey ? "toggle" : "");
      document.querySelectorAll("#rv-grid .tile").forEach((t) => {
        const on = S.rv.sel.has(t.dataset.id); t.setAttribute("aria-selected", on); t.tabIndex = t.dataset.id === S.rv.focus ? 0 : -1;
      });
      rvInspector(); break;
    case "rv-restore": rvApply([...S.rv.sel].map(rvPhoto).filter((p) => p && isRejected(p))); break;
    case "rv-reject": rvApply([...S.rv.sel].map(rvPhoto).filter((p) => p && !isRejected(p))); break;
    case "rv-sort": S.rv.sort = el.dataset.sort; rvRefresh(false); break;
    case "rv-loupe-open": S.rv.compare = false; S.rv.loupe = true; renderLoupe(); break;
    case "rv-loupe-close": if (e.target.closest(".loupe-zoom, .loupe-bar")) break; S.rv.loupe = false; renderLoupe(); break;
    case "rv-zoom": rvZoom(e); break;
    case "rv-compare": S.rv.loupe = false; S.rv.compare = true; S.rv.compareZoom = false; renderCompare(); break;
    case "cmp-zoom": S.rv.compareZoom = !S.rv.compareZoom; renderCompare(); break;
    case "cmp-close": S.rv.compare = false; renderCompare(); break;
    case "cmp-toggle": { const p = rvPhoto(el.dataset.id); if (p) rvApply([p]); break; }
    case "rv-undo": $("#toast").hidden = true; rvUndo(); break;
    case "rv-finish": S.finishChoice = "keep"; finishReviewDialog(); break;
    case "do-finish-review": {
      const v = S.rv;
      if (S.finishChoice === "trash") {
        const tr = await call("trash", v.folder);
        if (!tr) break;
        if (v.hasSummary) await call("set_reviewed", v.folder, true);
        modal(""); toast("Vyřazené fotky jsou v Koši.", true);
        goHome();
      } else {
        if (v.hasSummary) await call("set_reviewed", v.folder, true);
        v.reviewed = true; modal("");
        toast("Akce je zkontrolovaná.", true, { label: "Zpět do knihovny", act: "home" });
      }
      break;
    }
    case "rv-bg": S.rv.bg = RV_PREFS.bg = el.dataset.bg; localStorage.setItem("fotosort.review", JSON.stringify(RV_PREFS)); rvRerender(); break;
    case "results": { const r = await call("results", el.dataset.path); if (r) { modal(""); S.results = r; go("done"); } break; }
    case "undo": undoDialog(el.dataset.path); break;
    case "do-undo": {
      const path = el.dataset.path, r = await call("undo", path); modal("");
      if (r) {
        toast(`Vráceno: ${n(r.restored)} souborů a XMP.`, true);
        if (S.results?.results) S.results.results = S.results.results.map((x) => x.folder === path ? { folder: x.folder, name: x.name, sorted: false } : x);
        S.init = (await call("init")) || S.init;
        if (S.screen === "review") go("library"); else render();
      }
      break;
    }
    case "trash": trashDialog(el.dataset.path, +el.dataset.count); break;
    case "do-trash": {
      const r = await call("trash", el.dataset.path); modal("");
      if (r) {
        toast("Vyřazené fotky jsou v Koši.", true);
        if (S.screen === "review") { openReview(el.dataset.path); break; }
        S.results.results = S.results.results.map((x) => x.folder === el.dataset.path ? { ...x, delete: 0, reasons: {} } : x); render();
      }
      break;
    }
    case "train": { const r = await call("start_train", S.train.crit, S.train.name); if (r) { S.train.name = ""; beginJob("train", 1); } break; }
    case "delete-model": deleteModelDialog(el.dataset.id, el.dataset.name); break;
    case "do-delete-model": { const r = await modelCall("delete_model", el.dataset.id); modal(""); if (r) { toast("Model smazán.", true); render(); } break; }
    case "update": {
      S.updating = true; render();
      const r = await call("apply_update");
      if (r) toast("Aktualizováno, restartuji…", true); else { S.updating = false; render(); }
      break;
    }
    case "shortcuts": shortcutsDialog(); break;
    case "close-modal": closeModal(); break;
  }
}

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-act]");
  if (!el || el.dataset.act !== "menu") closeMenu();
  if (!el || el.disabled) return;
  if (el.dataset.act === "close-modal-bg" && e.target !== el) return;
  if (el.type === "checkbox" && (el.dataset.act === "naming-sw" || el.dataset.act === "comp")) return;
  act(el.dataset.act === "close-modal-bg" ? "close-modal" : el.dataset.act, el, e);
});

document.addEventListener("wheel", (e) => {
  const t = e.target.closest?.("[data-lib-limit]"); if (!t) return;
  e.preventDefault();
  const v = Math.max(1, Math.min(9999, (+t.value || 0) + (e.deltaY < 0 ? 1 : -1)));
  t.value = v; setLimit(v);
}, { passive: false });

document.addEventListener("dblclick", (e) => {
  const t = e.target.closest("#rv-grid .tile");
  if (t) { S.rv.compare = false; S.rv.loupe = true; renderLoupe(); }
});

document.addEventListener("keydown", (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "f" && S.screen === "library") {
    e.preventDefault(); $("#lib-search")?.focus(); return;
  }
  if (e.ctrlKey && (e.key === "[" || e.key === "]")) {
    const el = [...document.querySelectorAll("[data-panel]")].find((x) => !x.dataset.off && !!PANEL[x.dataset.panel].left === (e.key === "["));
    if (el) { e.preventDefault(); panelFold(el.dataset.panel); }
    return;
  }
  if (S.screen === "review" && !$("#menu")) { rvKey(e); if (e.defaultPrevented) return; }
  const typing = e.target.closest?.("input:not([type=checkbox]), textarea, select");
  if (e.key === "?" && !typing) {
    e.preventDefault();
    if ($("#modal").innerHTML) closeModal(); else shortcutsDialog();
    return;
  }
  if (S.screen === "library" && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a" && !typing && !$("#modal").innerHTML) {
    e.preventDefault(); act("lib-sel-all", {}); return;
  }
  if (e.key !== "Escape") return;
  if ($("#menu")) closeMenu(true);
  else if ($("#modal").innerHTML) closeModal();
  else if (S.screen === "library" && S.libSel.size) { S.libSel.clear(); renderSel(); }
});

document.addEventListener("input", (e) => {
  const t = e.target;
  if (t.dataset.name != null) {
    const i = +t.dataset.name;
    S.names[i] = t.value;
    const bad = /[\\/:*?"<>|]/.exec(t.value)?.[0];
    t.classList.toggle("invalid", !!bad);
    const lp = document.querySelector(`[data-ev-path="${i}"]`);
    if (lp && bad) { lp.className = "field-err"; lp.textContent = `Znak ${bad} v názvu složky nejde.`; }
    else if (lp) { lp.className = "hint"; }
    refreshPreview(250);
  }
  if (t.dataset.search != null) { S.query = t.value; renderRows(); }
  if (t.dataset.libLimit != null) setLimit(t.value);
  if (t.dataset.libCard != null) {
    S.libCard = +t.value;
    localStorage.setItem("fotosort.libCard", S.libCard);
    t.style.setProperty("--pct", rngPct(S.libCard, 180, 360));
    $("#lib-root")?.style.setProperty("--card", `${S.libCard}px`);
  }
  if (t.dataset.trainName != null) S.train.name = t.value;
  if (t.dataset.rvSize != null) {
    S.rv.size = RV_PREFS.size = +t.value;
    t.style.setProperty("--pct", rngPct(S.rv.size, 120, 320));
    $("#rv-root")?.style.setProperty("--thumb", `${S.rv.size}px`);
    localStorage.setItem("fotosort.review", JSON.stringify(RV_PREFS));
  }
});

document.addEventListener("change", async (e) => {
  const t = e.target;
  if (t.dataset.libGroup != null) { S.libGroup = t.value; localStorage.setItem("fotosort.libGroup", S.libGroup); renderRows(); return; }
  if (t.dataset.libSort != null) { S.libSort = t.value; localStorage.setItem("fotosort.libSort", S.libSort); renderRows(); return; }
  if (t.dataset.finChoice != null) { S.finishChoice = t.value; finishReviewDialog(); return; }
  if (t.dataset.act === "naming-sw" || t.dataset.act === "comp") { act(t.dataset.act, t, e); return; }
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
  if (t.dataset.crit != null) { setCrit(t); return; }
  if (t.type === "checkbox" && t.dataset.opt) {
    S.opts[t.dataset.opt] = t.checked;
    if (t.dataset.opt === "sort" && S.screen === "import") renderImportSide();
  }
});

// Pravidelná kontrola vložené SD karty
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
  if (!S.init.settings.setup_done) startSetup(); else { render(); loadAiInfo(); }
  checkUpdate();
});
