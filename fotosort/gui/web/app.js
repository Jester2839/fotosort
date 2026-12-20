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
  logo: '<img src="logo-small.svg" width="22" height="22" alt="">',
  back: svg('<path d="M15 18l-6-6 6-6"/>'),
  card: svg('<path d="M6 3h9l4 4v14H6z"/><path d="M10 7v3M13 7v3"/>', 22, 'stroke-width="1.8" style="color:var(--muted);flex:none"'),
  search: svg('<circle cx="11" cy="11" r="7"/><path d="M20 20l-4-4"/>', 14, 'stroke-width="2.2"'),
  more: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="currentColor"><circle cx="5" cy="12" r="1.8"/><circle cx="12" cy="12" r="1.8"/><circle cx="19" cy="12" r="1.8"/></svg>',
  check: svg('<path d="M5 12l5 5L20 7"/>', 12, 'stroke-width="3"'),
  folder: svg('<path d="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>', 16, 'stroke-width="1.8" style="color:var(--muted);flex:none"'),
  grid: svg('<rect x="4" y="4" width="7" height="7" rx="1"/><rect x="13" y="4" width="7" height="7" rx="1"/><rect x="4" y="13" width="7" height="7" rx="1"/><rect x="13" y="13" width="7" height="7" rx="1"/>', 16),
  list: svg('<path d="M4 6h16M4 12h16M4 18h16"/>', 16),
  chip: svg('<rect x="5" y="5" width="14" height="14" rx="2"/><path d="M9 1v4M15 1v4M9 19v4M15 19v4M1 9h4M1 15h4M19 9h4M19 15h4"/>', 14),
  gear: svg('<path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z"/><circle cx="12" cy="12" r="3"/>', 18, 'stroke-width="1.8"'),
  minus: svg('<path d="M5 12h14"/>', 14),
  plus: svg('<path d="M12 5v14M5 12h14"/>', 14),
  done: svg('<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>', 16),
  ok: svg('<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>', 18, 'style="color:var(--acc);flex:none"'),
  info: svg('<circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v5h1"/>', 18, 'style="color:var(--muted);flex:none"'),
};

const S = {
  init: null, screen: "library", filter: "all", query: "",
  libView: localStorage.getItem("fotosort.libView") === "list" ? "list" : "grid",  // karty s mozaikou / seznam
  libLimit: +localStorage.getItem("fotosort.libLimit") || 0,  // posledních N akcí, 0 = všechny
  libLast: +localStorage.getItem("fotosort.libLast") || 30,  // naposledy zvolené N, když je zapnuté Vše
  libCard: +localStorage.getItem("fotosort.libCard") || 240,  // šířka karty akce (táhlo dole)
  libSort: localStorage.getItem("fotosort.libSort") || "desc",  // desc / asc = datum focení, edit = poslední úprava
  libSel: new Set(), libAnchor: "", lastDone: null,  // vybrané akce (cesty) pro hromadné „hotovo“
  scan: null, scanCard: "", scanError: "", cuts: new Set(), names: [], preview: null,
  opts: { sort: true, ai: true, categories: false, strictness: 2 },
  job: null, results: null, update: null, updating: false,
  train: null,  // rozpracovaná kritéria nového tréninku { crit, name }
};
const MONTHS = ["Leden", "Únor", "Březen", "Duben", "Květen", "Červen", "Červenec", "Srpen", "Září", "Říjen", "Listopad", "Prosinec"];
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
function toast(msg, ok = false, action = null) {
  const t = $("#toast"); t.className = ok ? "toast ok" : "toast"; t.hidden = false;
  t.innerHTML = esc(msg) + (action ? ` · <button class="btn link" data-act="${action.act}">${esc(action.label)}</button>` : "");
  clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), action ? 6000 : ok ? 3500 : 8000);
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
      if (e.similar) { if (e.similar.error) { toast(e.similar.error); goHome(); } else openSimilar(e.similar); return; }
      if (e.train) { S.init.model = e.model; S.init.models = e.models; go("trained"); } else { S.scan = null; go("done"); } return; }
    else if (e.type === "cancelled") { S.job = null; toast("Zrušeno. Nic se nepřesunulo; už zkopírované soubory zůstaly."); goHome(); return; }
    else if (e.type === "error") { j.error = e.msg; }
    if (S.screen === "progress") renderProgress(); else topbar();
  },
};

function go(screen) { S.screen = screen; closeMenu(); window.scrollTo(0, 0); render(); }
async function goHome() { S.init = (await call("init")) || S.init; S.libSel.clear(); go("library"); }

// --- horní lišta ----------------------------------------------------------------------------

const MODULE = { library: "library", done: "library", review: "library", import: "import", models: "models", trained: "models" };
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
  if (S.screen === "setup") {
    $("#topbar").innerHTML = `<span class="brand">${ICON.logo}Fotosort<span class="hint" style="font-weight:400">· první spuštění</span></span>
      <span class="grow"></span>${S.setup.step < 3 ? '<button class="btn ghost" data-act="setup-skip">Přeskočit, nastavím později</button>' : ""}`;
    return;
  }
  const dev = S.aiInfo?.device;
  $("#topbar").innerHTML = `
    <span class="brand">${ICON.logo}Fotosort</span>
    <nav class="modules" aria-label="Moduly">${tab("library", "Knihovna")}${tab("import", "Import", badge)}${tab("models", "Modely")}</nav>
    <span class="grow"></span>${job}
    ${S.update?.available ? '<button class="btn link" data-act="mod" data-mod="library">Nová verze</button>' : ""}
    <span class="vsep"></span>
    <span class="status" title="${ai ? `Lokální AI připravena${dev === "gpu" ? ` · ${S.aiInfo.name}` : dev === "cpu" ? (S.aiInfo.problem ? " · běží na procesoru, i když máš NVIDIA: viz Nastavení → AI modely" : " · bez NVIDIA karty poběží pomaleji") : ""}` : "AI není nainstalovaná – jen technická kontrola"}">${ICON.chip}${ai ? `AI${dev ? ` · ${dev.toUpperCase()}` : ""}` : "Bez AI"}</span>
    <button class="icon-btn" data-act="settings" aria-label="Nastavení" title="Nastavení" ${S.screen === "settings" ? 'aria-current="page"' : ""}>${ICON.gear}</button>`;
}

// --- knihovna -------------------------------------------------------------------------------

function eventInfo(r) {
  // 260812_Norsko, 260813-16_…, 251230-260102_… (naming.py), starší i 2026-08-12_…
  const x = /^(?:(\d{4})-(\d{2})-(\d{2})|(\d{2})(\d{2})(\d{2})(?:-\d{2,6})?)(?:_(.+))?$/.exec(r.name);
  const m = x && [x[0], x[1] || `20${x[4]}`, x[2] || x[5], x[3] || x[6], x[7] || ""];
  const s = r.summary;
  // akce s exporty v _upraveno je hotová, i kdyby ji Fotosort nikdy netřídil; ručně označená taky
  const state = r.edited || r.manual ? "ok" : !r.culled ? "none" : s && s.delete && !s.reviewed ? "review" : "ok";
  return {
    ...r, state,
    title: m && m[4] ? m[4].replace(/_/g, " ") : r.name,
    date: m ? `${+m[3]}. ${+m[2]}. ${m[1]}` : "",
    shot: m ? `${m[1]}-${m[2]}-${m[3]}` : "",  // akce bez data v názvu se řadí podle úpravy, na konec
    year: m ? m[1] : r.path.split(/[\\/]/).slice(-2)[0],
    short: r.path.split(/[\\/]/).slice(-2).join("\\"),
    status: state === "review" ? `● Zkontroluj ${n(s.delete)} vyřazených` : state === "ok" ? (s?.reviewed || r.edited ? "✓ Zkontrolováno" : r.manual ? "✓ Označeno jako hotové" : "Roztříděno") : "○ Neroztříděno",
  };
}

function renderLibrary() {
  topbar();
  const { cards, root, rootExists } = S.init;
  const all = S.init.recent.map(eventInfo);
  const count = (f) => all.filter((r) => f === "all" || r.state === f).length;
  const grid = S.libView === "grid";
  const cardHtml = cards.map((c) => `<div class="notice card" role="status">${ICON.card}
      <div class="t"><b style="font-weight:600">Karta ${esc(c.label)} je vložená</b><span>Fotky se zkopírují do knihovny, karta zůstane beze změny.</span></div>
      <button class="btn primary" data-act="import" data-card="${esc(c.path)}">Importovat</button></div>`).join("");
  const tabs = [["all", "Vše"], ["review", "Ke kontrole"], ["none", "Neroztříděné"]].map(([f, label]) =>
    `<button role="tab" aria-selected="${S.filter === f}" data-act="filter" data-f="${f}">${label} <span class="num ${f === "review" && count(f) ? "cnt-acc" : ""}">${n(count(f))}</span></button>`).join("");
  $("#screen").innerHTML = `<main style="--card:${S.libCard}px">
    ${updateHtml()}
    ${rootExists ? "" : `<div class="notice warn"><div class="t"><b style="font-weight:400">Knihovna <span class="mono">${esc(root)}</span> neexistuje</b><span>Vytvoří se při prvním importu, nebo vyber jinou.</span></div></div>`}
    <div class="toolbar">
      <h1>Knihovna</h1>
      <span class="mono" style="color:var(--hint)">${esc(root)}</span><button class="btn link" data-act="root">Změnit</button>
      <span class="grow"></span>
      <button class="btn" data-act="pick-cull" title="Akce, která v seznamu není: výsledky, vrácení nebo roztřídění">Otevřít složku…</button>
    </div>
    <div class="toolbar">
      <div class="tabs" role="tablist" aria-label="Zobrazit">${tabs}</div>
      <span class="grow"></span>
      <div class="limit" role="group" aria-label="Kolik akcí zobrazit">
        <span>Zobrazit</span>
        <span class="tabs"><button data-act="lib-limit" data-n="0" aria-pressed="${!S.libLimit}">Vše</button>
          <button data-act="lib-limit" data-n="${S.libLimit || S.libLast}" aria-pressed="${!!S.libLimit}">Posledních</button></span>
        <span class="stepper" title="Šipky ↑↓ nebo kolečko myši mění o 1">
          <button class="icon-btn" data-act="lib-step" data-d="-1" aria-label="O akci méně">${ICON.minus}</button>
          <input type="number" min="1" max="9999" step="1" inputmode="numeric" data-lib-limit value="${S.libLimit || S.libLast}"
            aria-label="Počet naposledy změněných akcí">
          <button class="icon-btn" data-act="lib-step" data-d="1" aria-label="O akci více">${ICON.plus}</button></span></div>
      <select class="sort" data-lib-sort aria-label="Řadit akce">
        ${[["desc", "Nejnovější focení"], ["asc", "Nejstarší focení"], ["edit", "Poslední úprava"]].map(([v, l]) =>
          `<option value="${v}" ${S.libSort === v ? "selected" : ""}>${l}</option>`).join("")}</select>
      <div class="seg" role="group" aria-label="Zobrazení">
        <button class="icon-btn" data-act="lib-view" data-view="grid" aria-pressed="${grid}" title="Karty s náhledy">${ICON.grid}</button>
        <button class="icon-btn" data-act="lib-view" data-view="list" aria-pressed="${!grid}" title="Seznam">${ICON.list}</button></div>
      <label class="search">${ICON.search}<input type="text" data-search aria-label="Hledat akci" placeholder="Hledat akci" value="${esc(S.query)}"></label>
    </div>
    ${cardHtml}
    <div id="lib-rows"></div>
    ${all.length && !grid ? `<div class="legend"><span><i class="b-good"></i>★★★ výběr</span><span><i class="b-unsure"></i>★ nejisté / bez hodnocení</span>
      <span><i class="b-delete"></i>ke smazání</span>
      <span style="margin-left:auto">Zkontrolovat ukáže vyřazené fotky. ⋯ otevře složky v Průzkumníku.</span></div>` : ""}
  </main>
  ${all.length ? `<footer class="keys lib-foot"><span class="row sel" id="lib-sel" role="status"></span><span class="grow"></span>${grid ? `<label class="row" style="gap:8px">Velikost
    <input type="range" min="180" max="480" step="20" value="${S.libCard}" data-lib-card aria-label="Velikost karet akcí" style="width:140px"></label>` : ""}</footer>` : ""}`;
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
  const found = sortEvents(all.filter((r) => (S.filter === "all" || r.state === S.filter) && (!q || r.name.toLowerCase().includes(q) || r.title.toLowerCase().includes(q))));
  const rows = S.libLimit && !q ? found.slice(0, S.libLimit) : found;  // hledání prohledá všechny
  const more = found.length > rows.length ? `<div class="more"><span class="hint">Zobrazeno ${n(rows.length)} z ${n(found.length)} akcí</span>
    <button class="btn" data-act="lib-limit" data-n="0">Zobrazit všechny</button></div>` : "";
  if (S.libView === "grid") {
    // podle data focení po letech, poslední úprava jako jeden seznam (roky by v něm přeskakovaly)
    const cnt = (k) => `${n(k)} ${plural(k, "akce", "akce", "akcí")}`;
    const months = (list) => [...Map.groupBy(list, (r) => +r.shot.slice(5, 7) || 0)].map(([m, l]) =>
      `${m ? `<h3 class="month">${MONTHS[m - 1]} <span>${cnt(l.length)}</span></h3>` : ""}<div class="ev-grid">${l.map(cardTile).join("")}</div>`).join("");
    const groups = S.libSort === "edit" ? [["", rows]] : [...Map.groupBy(rows, (r) => r.year)];
    box.innerHTML = `${groups.map(([y, list]) => y
      ? `<section class="yr"><h2 class="year">${esc(y)} <span>${cnt(list.length)}</span></h2>${months(list)}</section>`
      : `<div class="ev-grid">${list.map(cardTile).join("")}</div>`).join("")}
      ${rows.length ? "" : '<p class="hint" style="padding:16px 4px">Žádná akce neodpovídá filtru.</p>'}${more}`;
    coverObserve(); renderSel();
    return;
  }
  box.innerHTML = `<div class="table" role="table" aria-label="Akce">
    <div class="tr head" role="row"><span role="columnheader"><span class="sr">Výběr</span></span><span role="columnheader">Akce</span><span role="columnheader">Focení</span>
      <span role="columnheader">Výsledek třídění</span><span role="columnheader">Stav</span><span role="columnheader" style="text-align:right">Další krok</span></div>
    ${rows.map(rowHtml).join("") || '<p class="hint" style="padding:16px 4px">Žádná akce neodpovídá filtru.</p>'}</div>${more}`;
  renderSel();
}

// Zaškrtnutí výběru a ruční „hotovo“: jen u akcí, které Fotosort nepoznal jako hotové sám, nebo už ručně označených.
const pickHtml = (r) => `<input type="checkbox" class="pick" data-act="lib-pick" data-pick data-path="${esc(r.path)}" aria-label="Vybrat: ${esc(r.title)}">`;
const doneBtn = (r) => r.state !== "ok" || r.manual
  ? `<button class="icon-btn done-btn" data-act="lib-done-one" data-path="${esc(r.path)}" aria-pressed="${!!r.manual}"
      title="${r.manual ? "Označeno jako hotové · kliknutím vrátíš" : "Označit jako roztříděné a zkontrolované"}"
      aria-label="${r.manual ? "Zrušit označení hotové" : "Označit jako hotové"}: ${esc(r.title)}">${ICON.done}</button>` : "";

function renderSel() {
  const sel = S.libSel;
  document.querySelectorAll("[data-pick]").forEach((x) => { x.checked = sel.has(x.dataset.path); x.closest(".ev, .tr")?.classList.toggle("picked", x.checked); });
  $("#screen main")?.classList.toggle("selecting", sel.size > 0);
  const f = $("#lib-sel"); if (!f) return;
  const k = sel.size, recs = S.init.recent.filter((r) => sel.has(r.path));
  f.innerHTML = !k
    ? `<button class="btn link" data-act="lib-sel-all" title="Ctrl+A · pak třeba všechny najednou označíš jako hotové">Vybrat zobrazené</button>`
    : `<b class="num" style="font-weight:600">${n(k)} ${plural(k, "vybraná akce", "vybrané akce", "vybraných akcí")}</b>
      <button class="btn primary" data-act="lib-done" data-done="1" ${recs.some((r) => !r.manual) ? "" : "disabled"}>Označit jako hotové</button>
      ${recs.some((r) => r.manual) ? '<button class="btn" data-act="lib-done" data-done="">Zrušit označení</button>' : ""}
      <button class="btn link" data-act="lib-sel-none">Zrušit výběr <kbd>Esc</kbd></button>`;
}

function libPick(path, range) {
  const sel = S.libSel, on = !sel.has(path);
  const shown = [...document.querySelectorAll("[data-pick]")].map((x) => x.dataset.path);
  const [a, b] = [shown.indexOf(S.libAnchor), shown.indexOf(path)].sort((x, y) => x - y);
  for (const p of range && a >= 0 ? shown.slice(a, b + 1) : [path]) on ? sel.add(p) : sel.delete(p);  // Shift = rozsah od posledního kliku
  S.libAnchor = path; renderSel();
}

// Ruční „hotovo“ jen v nastavení aplikace: složky ani fotky se nemění.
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
  return `<div class="tr ${r.state === "ok" ? "done" : ""}" role="row">
    <span role="cell">${pickHtml(r)}</span>
    <span class="cell" role="cell"><span class="name">${esc(r.title)}</span><span class="path mono">${esc(r.short)}</span></span>
    <span class="cell" role="cell"><span>${esc(r.date)}</span><span class="num" style="color:var(--hint)">${s ? `${n(s.total)} fotek` : ""}</span></span>
    <span class="cell" role="cell" style="gap:6px">${split}</span>
    <span class="cell st-${r.state}" role="cell">${esc(r.status)}</span>
    <span class="act" role="cell">
      ${r.culled ? `<button class="btn" data-act="review" data-path="${esc(r.path)}">Zkontrolovat</button>`
                 : `<button class="btn" data-act="cull" data-path="${esc(r.path)}">Roztřídit</button>`}
      ${doneBtn(r)}<button class="icon-btn" data-act="menu" data-path="${esc(r.path)}" data-culled="${r.culled ? 1 : ""}" data-delete="${s?.delete ? 1 : ""}" data-summary="${r.results ? 1 : ""}"
        aria-label="Další akce: ${esc(r.title)}" aria-haspopup="menu">${ICON.more}</button></span></div>`;
}

function sortEvents(list) {
  const edit = (a, b) => b.modified - a.modified;
  if (S.libSort === "edit") return list.sort(edit);
  const dir = S.libSort === "asc" ? 1 : -1;
  return list.sort((a, b) => (!a.shot || !b.shot ? !a.shot - !b.shot || edit(a, b) : dir * a.shot.localeCompare(b.shot) || edit(a, b)));
}

// Karta akce: mozaika tří fotek (náhledy ze stejné cache jako Kontrola akce), klik = další krok.
function cardTile(r) {
  const s = r.summary, next = r.culled ? "Zkontrolovat" : "Roztřídit";
  const meta = [r.date, s ? `${n(s.total)} fotek` : ""].filter(Boolean).join(" · ");
  const flag = { review: "Ke kontrole", none: "Neroztříděno" }[r.state];
  return `<div class="ev ${flag ? "" : "done"}">${pickHtml(r)}
    <button class="mosaic" data-act="${r.culled ? "review" : "cull"}" data-path="${esc(r.path)}" data-cover="${esc(r.path)}"
      aria-label="${next}: ${esc(r.title)}">${coverImgs(r.path)}${flag ? `<span class="flag st-${r.state}" aria-hidden="true">${flag}</span>` : ""}<span class="next" aria-hidden="true">${next}</span></button>
    <div class="ev-meta">
      <span class="ev-title"><span class="name" title="${esc(r.short)}">${esc(r.title)}</span>
        ${doneBtn(r)}<button class="icon-btn" data-act="menu" data-path="${esc(r.path)}" data-culled="${r.culled ? 1 : ""}" data-delete="${s?.delete ? 1 : ""}" data-summary="${r.results ? 1 : ""}"
          aria-label="Další akce: ${esc(r.title)}" aria-haspopup="menu">${ICON.more}</button></span>
      <span class="hint">${esc(meta)}</span>
      <span class="st-${r.state}" style="font-size:13px">${esc(r.status)}</span></div></div>`;
}

const covers = new Map();  // složka akce → [data URL]; přežije překreslení knihovny
const coverWanted = new Set(); let coverLoading = 0, coverObs = null;
const coverImgs = (path) => (covers.get(path) || []).map((src) => `<img alt="" src="${src}">`).join("");

function coverObserve() {
  coverObs?.disconnect(); coverWanted.clear();
  coverObs = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const p = e.target.dataset.cover;
      if (e.isIntersecting && !covers.has(p)) coverWanted.add(p); else coverWanted.delete(p);
    }
    coverPump();
  }, { rootMargin: "400px 0px" });
  document.querySelectorAll("[data-cover]").forEach((t) => { if (!covers.has(t.dataset.cover)) coverObs.observe(t); });
}

async function coverPump() {
  while (coverLoading < 2 && coverWanted.size) {  // 2 akce najednou, ať knihovna nebrzdí okno
    const path = coverWanted.values().next().value; coverWanted.delete(path); coverLoading++;
    (async () => {
      const ids = (await window.pywebview.api.covers(path).catch(() => null)) || [];
      const res = await Promise.all(ids.map((id) => window.pywebview.api.thumb(path, id, 480).catch(() => ({}))));
      covers.set(path, res.map((r) => r.src).filter(Boolean));
      const m = document.querySelector(`[data-cover="${CSS.escape(path)}"]`);
      if (m) m.insertAdjacentHTML("afterbegin", coverImgs(path));
    })().finally(() => { coverLoading--; coverPump(); });
  }
}

// Vlastní počet akcí: jen překreslí výpis, ať políčko neztratí fokus. Prázdné, 0 nebo nesmysl = všechny.
function setLimit(v) {
  const x = Math.floor(+v);
  S.libLimit = Number.isFinite(x) && x > 0 ? Math.min(x, 9999) : 0;
  if (S.libLimit) S.libLast = S.libLimit;
  localStorage.setItem("fotosort.libLimit", S.libLimit); localStorage.setItem("fotosort.libLast", S.libLast);
  const [all, last] = document.querySelectorAll('.limit [data-act="lib-limit"]');
  if (all) { all.setAttribute("aria-pressed", !S.libLimit); last.setAttribute("aria-pressed", !!S.libLimit); last.dataset.n = S.libLast; }
  const inp = $("[data-lib-limit]"); if (inp && document.activeElement !== inp) inp.value = S.libLast;
  renderRows();
}

function updateHtml() {
  const u = S.update;
  if (!u || !u.available) return "";
  const list = (u.changes || []).map((c) => `<li>${esc(c)}</li>`).join("");
  return `<div class="notice" role="status"><div class="t"><b style="font-weight:600">Je k dispozici nová verze Fotosortu</b>
      <span>${u.version ? `Verze ${esc(u.version)} (máš ${esc(S.init.version)})` : `${n(u.available)} ${plural(u.available, "změna", "změny", "změn")}`}. Stáhne se z GitHubu a appka se sama restartuje.</span>
      ${list ? `<ul>${list}</ul>` : ""}
      ${u.blocked ? `<span style="color:var(--warn)">${esc(u.blocked)}</span>` : ""}</div>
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

function updateSettingsHtml() {
  const u = S.update || {};
  const status = u.checking ? '<span class="hint">Hledám novou verzi…</span>'
    : u.available ? "" : u.reason ? `<span style="color:var(--warn)">${esc(u.reason)}</span>` : '<span class="hint">Máš nejnovější verzi.</span>';
  return `${updateHtml()}<div class="row" style="justify-content:space-between;gap:12px">
    <span class="stack" style="gap:4px"><span class="num">Fotosort ${esc(S.init.version || "")}</span>${status}</span>
    <button class="btn" data-act="check-update" ${u.checking || S.updating ? "disabled" : ""}>Zkontrolovat</button></div>`;
}

function uninstallHtml() {
  if (!S.init.uninstall) return `<span class="hint" style="font-size:12px">Tahle kopie není nainstalovaná instalačkou, spouští se ze složky
    <span class="mono">${esc(S.init.appDir)}</span>. Odinstalace není potřeba, stačí tu složku smazat.</span>`;
  return `<div class="row" style="justify-content:space-between;gap:12px"><span class="hint" style="font-size:12px">Odebere aplikaci z počítače. Knihovna fotek zůstane.</span>
    <button class="btn danger" data-act="uninstall">Odinstalovat…</button></div>`;
}

function uninstallDialog() {
  modal(`<div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t" aria-describedby="dlg-d">
    <h2 id="dlg-t">Odinstalovat Fotosort?</h2>
    <p id="dlg-d">Aplikace se zavře a odinstaluje. Knihovna fotek ani fotky v ní se nezmění.</p>
    <label class="row" style="gap:10px;align-items:flex-start;justify-content:flex-start;flex-wrap:nowrap;font-size:13px"><input type="checkbox" id="un-data" style="margin-top:2px">
      <span style="flex:1;min-width:0">Smazat i nastavení a AI modely<small class="hint" style="display:block;font-size:12px">Včetně tvých natrénovaných modelů (<span class="mono">${esc(S.init.dataDir)}</span>). Když je necháš, nová instalace je převezme.</small></span></label>
    <div class="row"><button class="btn" data-act="close-modal">Nechat</button>
      <button class="btn danger-solid" data-act="do-uninstall">Odinstalovat</button></div></div>`);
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
    ${btn.dataset.summary && S.screen !== "done" ? `<button role="menuitem" data-act="results" data-path="${p}">Souhrn třídění</button>` : ""}
    <button role="menuitem" data-act="similar" data-path="${p}">Podobné záběry v 5 ★…</button>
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
  S.scan = r; S.cuts = new Set(r.cuts); S.names = []; dayCache.clear();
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
  const days = sc.days.map((d, i) => `
    ${i > 0 ? `<button class="cut ${S.cuts.has(i) ? "on" : ""}" data-act="cut" data-i="${i}" aria-pressed="${S.cuts.has(i)}"
        aria-label="${S.cuts.has(i) ? "Tady začíná nová akce, kliknutím zrušíš" : "Rozdělit tady na novou akci"}"
        title="${S.cuts.has(i) ? "Nová akce · kliknutím zrušíš" : "Rozdělit tady"}"><i></i>${S.cuts.has(i) ? "nová akce" : ""}<i></i></button>` : ""}
    <div class="daycol"><div class="lbl"><b>${esc(d.label)}</b><span class="num">${n(d.count)}</span></div>
      <div class="strip" data-day="${i}">${dayImgs(i)}</div></div>`).join("");
  $("#screen").innerHTML = `<div class="split">
    <main>
      <header class="stack" style="gap:4px"><h1>Karta ${esc(sc.label)}</h1>
        <p class="hint num">${n(sc.photos)} nových fotek${sc.pairs ? ` (${n(sc.pairs)} párů RAW + JPG)` : ""}${sc.videos ? ` a ${n(sc.videos)} videí` : ""}
          · ${n(sc.old)} už v knihovně přeskočím · karta zůstane beze změny</p></header>
      ${sc.guessed ? `<div class="notice warn"><div class="t"><span>${n(sc.guessed)} souborů nemá datum v metadatech – beru datum souboru, může být nepřesné.</span></div></div>` : ""}
      <section class="stack" style="gap:14px" aria-labelledby="dny">
        <div class="row" style="align-items:baseline;gap:12px"><h2 id="dny" class="sh">Dny focení</h2>
          <span class="hint" style="font-size:12px">Kliknutím mezi dny rozdělíš import na víc akcí. Předěl jsem navrhl po ${n(sc.gap)} ${plural(sc.gap, "dni", "dnech", "dnech")} bez focení.</span></div>
        <div class="days">${days}</div>
      </section>
      <section class="stack" style="gap:12px" aria-labelledby="akce"><h2 id="akce" class="sh">${esc(eventsTitle())}</h2><div id="events" class="stack" style="gap:12px"></div></section>
    </main>
    <aside class="aside" id="import-side" data-panel="side"></aside></div>`;
  renderEvents();
  renderImportSide();
  dayThumbs();
}

function eventsTitle() {
  const c = S.cuts.size + 1;
  return `${plural(c, "Vznikne", "Vzniknou", "Vznikne")} ${c} ${plural(c, "akce", "akce", "akcí")}`;
}

function renderEvents() {
  const ev = $("#events"); if (!ev) return;
  const count = S.cuts.size + 1;
  S.names.length = count;
  ev.innerHTML = Array.from({ length: count }, (_, i) => `<div class="evcard">
      <span class="stack" style="gap:2px"><b data-ev-title="${i}">Akce ${i + 1}</b><span class="hint num" style="font-size:12px" data-ev-meta="${i}"></span></span>
      <span class="stack" style="gap:6px"><label class="prefixed"><span class="mono" data-ev-prefix="${i}"></span>
        <input type="text" data-name="${i}" value="${esc(S.names[i] || "")}" aria-label="Název akce ${i + 1}" placeholder="název akce, např. Norsko">
        <span class="ok-mark" aria-hidden="true">${ICON.check}</span></label>
        <span class="hint name-hint" style="font-size:12px">Bez názvu se složka bude jmenovat jen podle data. Diakritika a mezery jsou v pořádku.</span></span></div>`).join("");
}

function renderImportSide() {
  const side = $("#import-side"); if (!side || !S.scan) return;
  const p = S.preview;
  // Popisky akcí měníme na místě, aby psaní do názvu neztrácelo fokus.
  (p?.events || []).forEach((e, i) => {
    const t = document.querySelector(`[data-ev-title="${i}"]`); if (!t) return;
    t.textContent = e.range;
    document.querySelector(`[data-ev-meta="${i}"]`).textContent =
      `${n(e.photos)} fotek${e.videos ? ` · ${n(e.videos)} ${plural(e.videos, "video", "videa", "videí")}` : ""} · ${size(e.bytes)}`;
    document.querySelector(`[data-ev-prefix="${i}"]`).textContent = `${e.prefix}_`;
  });
  const year = p?.events[0]?.path.split(/[\\/]/).slice(0, -1).join("\\");
  const folders = (p?.events || []).map((e, i) => `<span class="mono">${esc(e.prefix)}_${S.names[i]?.trim() ? esc(S.names[i].trim()) : '<span style="color:var(--hint)">…</span>'}</span>`).join("");
  side.innerHTML = `
    <section class="stack" style="gap:10px"><h2 class="sh">Kam</h2>
      <span class="row" style="gap:8px;flex-wrap:nowrap">${ICON.folder}<span class="mono">${p ? esc(year) + "\\" : "…"}</span></span>
      <span class="stack" style="gap:4px;padding-left:24px">${folders}</span>
      <span class="hint" style="font-size:12px;padding-left:24px">V každé vznikne _vyber (do Lightroomu), _upraveno a _ke_smazani.</span></section>
    <section class="stack" style="gap:14px"><h2 class="sh">Třídění</h2>${optsHtml()}</section>
    <span class="grow"></span>
    ${p && !p.enough ? `<div class="notice bad" role="alert"><div class="t"><span>Na disku není dost místa: potřeba ${size(p.needed)}, volno ${size(p.free)}.</span></div></div>`
      : `<div class="stack" style="gap:6px"><div class="row" style="justify-content:space-between;font-size:12px;color:var(--muted)"><span>Místo${p ? ` na ${esc(p.events[0].path.slice(0, 2))}` : ""}</span>
          <span class="num">${p ? `potřeba ${size(p.needed)} · volno ${size(p.free)}` : "počítám…"}</span></div>
        <span class="track"><span style="width:${p ? Math.max(1, Math.min(100, (p.needed / p.free) * 100)) : 0}%;background:var(--body)"></span></span></div>`}
    <div class="stack" style="gap:8px">
      <button class="btn primary big" data-act="run-import" data-sort="1" ${p && p.enough ? "" : "disabled"}>Importovat a roztřídit</button>
      <button class="btn big" data-act="run-import" data-sort="" ${p && p.enough ? "" : "disabled"}>Jen importovat</button></div>`;
  panels();
}

// Náhledy dnů z karty: tři na den, načítají se postupně, ať Import naskočí hned.
const dayCache = new Map();  // index dne → [data URL]; platí pro načtenou kartu
const dayImgs = (i) => (dayCache.get(i) || ["", "", ""]).map((src) => (src ? `<img alt="" src="${src}">` : "<i></i>")).join("");
async function dayThumbs() {
  const sc = S.scan;
  for (let i = 0; i < sc.days.length; i++) {
    if (dayCache.has(i)) continue;
    const r = (await window.pywebview.api.day_thumbs(i).catch(() => null)) || [];
    if (S.scan !== sc) return;  // mezitím jiná karta
    dayCache.set(i, r);
    const box = document.querySelector(`[data-day="${i}"]`); if (box) box.innerHTML = dayImgs(i);
  }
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
  const select = models.length ? `<label class="field">Model
      <select data-model-select ${dis}><option value="">LAION (obecný)</option>
        ${models.map((x) => `<option value="${esc(x.id)}" ${x.active ? "selected" : ""}>${esc(x.name)}</option>`).join("")}</select></label>` : "";
  return `${select}
    <label class="check"><input type="checkbox" class="switch" role="switch" data-opt="ai" ${o.ai && S.init.ai ? "checked" : ""} ${dis}><span>AI hodnocení a zavřené oči<br><span class="hint" style="font-size:12px">${S.init.ai ? "Bez něj jen ostrost, série a expozice" : "Není nainstalované – proběhne jen technická kontrola"}</span></span></label>
    <label class="check"><input type="checkbox" class="switch" role="switch" data-opt="categories" ${o.categories ? "checked" : ""} ${dis}><span>Klíčová slova podle obsahu<br><span class="hint" style="font-size:12px">Lidi, krajina, zvířata… do XMP</span></span></label>
    <div class="field">Přísnost
      <div class="tabs" role="radiogroup" aria-label="Přísnost" style="display:flex">${[1, 2, 3].map((v) =>
        `<button role="radio" style="flex:1" aria-checked="${o.strictness === v}" aria-selected="${o.strictness === v}" data-act="strict" data-v="${v}" ${dis}>${STRICT[v][0]}</button>`).join("")}</div>
      <span class="hint" style="font-size:12px">${STRICT[o.strictness][1]} Nic se nemaže, jen přesouvá.</span></div>`;
}

// --- modely ---------------------------------------------------------------------------------

function renderModels() {
  topbar();
  const list = S.init.models || [], ai = S.init.ai, m = S.init.model;
  const laion = list.find((x) => x.laion_auc != null)?.laion_auc;
  const bar = (auc, on) => (auc == null ? "" : `<span class="track ${on ? "" : "dim"}"><span style="width:${Math.max(2, Math.min(100, (auc - 0.5) * 300))}%"></span></span>`);
  const meta = (x) => [x.date ? new Date(x.date).toLocaleDateString("cs-CZ") : "",
    x.photos != null ? `${n(x.photos)} fotek z ${n(x.trained_events)} akcí` : "", x.criteria_text || ""].filter(Boolean).join(" · ");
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
    <aside class="aside" aria-labelledby="novy" data-panel="side">
      <h2 id="novy" style="font-size:16px;color:var(--text)">Nový trénink</h2>
      ${trainForm(ai && !j)}
      <span class="grow"></span>
      <span class="hint">Starší modely zůstanou. Nový se zapne, jen když je přesnější než LAION.</span>
      <button class="btn primary big" data-act="train" ${ai && !j && hasPositive(S.train.crit) ? "" : "disabled"}>${j ? `Úloha běží${j.total ? ` · ${jobPct(j)} %` : "…"}` : list.length ? "Natrénovat nový model" : "Natrénovat"}</button>
    </aside></div>`;
}

const POSITIVE = ["exports", "narrow", "min_rating", "flag", "restored"];
const hasPositive = (c) => POSITIVE.some((k) => c[k]);

function trainForm(on) {
  // Výchozí kritéria = ta, se kterými vznikl poslední model, ať jde snadno zkusit jen jednu změnu.
  if (!S.train) S.train = { crit: { ...S.init.criteria, ...(S.init.models?.[0]?.criteria || {}) }, name: "" };
  const c = S.train.crit, years = S.init.years || [], dis = on ? "" : "disabled";
  const [from, to] = c.years || [years[0], years[years.length - 1]];
  const box = (k, label, hint) => `<label class="check"><input type="checkbox" data-crit="${k}" ${c[k] ? "checked" : ""} ${dis}>
    <span>${label}${hint ? `<br><span class="hint">${hint}</span>` : ""}</span></label>`;
  const yearSel = (k, val) => `<select data-crit="${k}" ${dis} aria-label="${k === "from" ? "Od roku" : "Do roku"}" style="width:auto">
    ${years.map((y) => `<option ${y === val ? "selected" : ""}>${y}</option>`).join("")}</select>`;
  return `<div class="stack" style="gap:18px;font-size:13px;color:var(--body);line-height:1.5">
    <label class="field">Název modelu
      <input type="text" data-train-name value="${esc(S.train.name)}" placeholder="Model ${(S.init.models || []).length + 1} · dnešní datum" maxlength="60" ${dis}></label>
    <fieldset class="crit"><legend>Vybraná fotka je <span class="hint">(stačí jedno)</span></legend>
      ${box("exports", "Export v _upraveno", "Fotky, které jsi upravil")}
      ${box("narrow", "Ve složce _vyber\\uzke")}
      <label class="check"><input type="checkbox" data-crit="stars" ${c.min_rating ? "checked" : ""} ${dis}>
        <span class="row" style="gap:8px;flex-wrap:nowrap">Hodnocení
          <select data-crit="min_rating" ${dis || (c.min_rating ? "" : "disabled")} aria-label="Kolik hvězdiček" style="width:auto;height:28px">
            <option value="4" ${c.min_rating === 4 ? "selected" : ""}>aspoň 4 ★</option>
            <option value="5" ${c.min_rating !== 4 ? "selected" : ""}>5 ★</option></select></span></label>
      ${box("flag", "Vlajka „vybráno“ v Lightroomu")}
      ${box("restored", "Vrácená při kontrole", "AI ji vyřadila a tys ji vrátil do výběru")}
      ${hasPositive(c) ? "" : '<span class="hint">Zaškrtni aspoň jedno, jinak se model nemá z čeho učit.</span>'}
    </fieldset>
    <fieldset class="crit"><legend>Nevybraná fotka je</legend>
      <span>Zbytek _vyber</span>
      ${box("rejected", "I fotky v _ke_smazani", "Co vyřadilo třídění nebo ty při kontrole")}
    </fieldset>
    ${years.length > 1 ? `<fieldset class="crit"><legend>Akce z let</legend>
      <span class="row" style="gap:8px">${yearSel("from", from)} až ${yearSel("to", to)}</span>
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
    c.years = y[0] <= years[0] && y[1] >= years[years.length - 1] ? null : y;  // celé období = bez omezení
  } else c[k] = t.checked;
  render();
  $(`[data-crit="${k}"]`)?.focus();  // překreslení by jinak vzalo fokus klávesnici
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
  const order = j.kind === "train" ? ["train", "fit"] : j.kind === "similar" ? ["analyze", "ai"]
              : j.kind === "import" && S.opts.sort ? ["copy", "analyze", "ai", "apply"]
              : j.kind === "import" ? ["copy"] : ["analyze", "ai", "apply"];
  const steps = j.kind === "train" || j.kind === "similar" ? order : order.filter((s) => s !== "ai" || (S.opts.ai && S.init.ai));
  const cur = steps.indexOf(j.stage), pct = jobPct(j);
  const amount = j.stage === "copy" ? `${size(j.done)} z ${size(j.total)}` : j.total ? `${n(j.done)} z ${n(j.total)}` : "";
  const multi = j.events > 1 && j.stage !== "copy" ? ` · akce ${j.eventIndex} z ${j.events}` : "";
  const title = { import: "Import a třídění", train: "Trénink osobního modelu", similar: "Podobné záběry v 5 ★" }[j.kind] || "Třídění";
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
      <span class="hint">${j.kind === "train" || j.kind === "similar" ? "Zrušení nic nezmění. Už spočítané embeddingy zůstanou v cache." : "Zrušení nic nepřesune. Při importu zůstanou už zkopírované soubory a příště se přeskočí."}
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
        <button class="btn ${x.delete ? "primary" : ""}" data-act="review" data-path="${esc(x.folder)}">Zkontrolovat${x.delete ? " vyřazené" : ""}</button>
        <button class="btn" data-act="open" data-path="${esc(x.keep)}">Otevřít _vyber</button>
        ${x.delete ? `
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
      <aside class="aside" data-panel="side"><h2>Další krok v Lightroomu Classic</h2>
        <ol class="howto">
          <li>Import › <b>Přidat</b> složku <b>_vyber</b> dané akce</li>
          <li>Filtr podle hvězdiček: ★★★ = výběr, ★ = nejisté</li>
          <li>Klíčová slova Fotosort › … se hodí do chytrých kolekcí</li>
        </ol>
        ${S.init.lightroom ? "" : '<span class="hint">Lightroom Classic jsem nenašel ve výchozí složce instalace.</span>'}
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
      ${r.old_auc == null ? "" : `<div><span class="k">Dřívější postup</span><span class="v">${dec(r.old_auc)}</span><span class="h">${pct0(r.old_recall)} tvých vybraných</span></div>`}
      <div><span class="k ${r.active ? "st-good" : ""}">Tvůj model</span><span class="v">${dec(r.auc)}</span><span class="h">${pct0(r.recall)} tvých vybraných</span></div>
    </div>
    <p class="hint">${n(r.photos)} fotek z ${n(r.trained_events)} akcí, z toho ${n(r.positives)} vybraných.${r.wins != null ? ` Tvůj model řadí líp než LAION v ${n(r.wins)} z ${n(r.trained_events)} akcí${r.pairwise ? " (párové učení)" : ""}.` : ""}${r.duplicates ? ` Vynecháno ${n(r.duplicates)} nevybraných skoro stejných jako vybraná (z téže dávky).` : ""}</p></section>`;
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
        <div><span>Nevybrané z _ke_smazani</span><b>${r.criteria?.rejected === false ? "–" : n(r.rejected || 0)}</b></div>
        <div><span>★ / vlajky v katalogu LR</span><b>${r.catalog ? n(r.catalog_picks) : "–"}</b></div>
      </div>
      ${r.criteria ? `<p class="hint">Vybraná fotka: ${esc(r.criteria_text)}.</p>` : ""}
      <p class="hint">Použitelná je akce, kde zůstaly vybrané i nevybrané fotky. U akcí, kde jsi neupravené fotky smazal, není z čeho se učit, co nechceš.</p>
      ${missed > 0 ? `<div class="notice warn"><div class="t"><span>${n(missed)} exportů jsem nespároval s originálem – buď originál už neexistuje, nebo export nemá v názvu DSC číslo ani čas v EXIFu. Např.: <span class="mono">${(r.missed_examples || []).map(esc).join(", ")}</span></span></div></div>` : ""}
    </section>
    <div class="row"><button class="btn" data-act="mod" data-mod="models">Zpět na modely</button></div></main>`;
}

// --- kontrola akce --------------------------------------------------------------------------
// Mřížka náhledů po skupinách, inspektor, lupa a „Vrátit do výběru“. Náhledy se načítají jen pro
// políčka, která jsou (skoro) vidět, max. 4 najednou; Python je kešuje na disku.

const GROUPS = { serie: "Série", neostre: "Neostré", zavrene_oci: "Zavřené oči", slabe: "Slabé podle AI",
  expozice: "Přepálené JPG", chyba: "Nejde načíst", rucne: "Vyřazené při kontrole", restored: "Vrácené", good: "Výběr ★★★", unsure: "Nejisté ★", kept: "Bez hodnocení" };
const REJECTED = ["serie", "neostre", "zavrene_oci", "slabe", "expozice", "chyba", "rucne"];
const BGS = { dark: ["Tmavé", "#202020"], gray: ["Šedé 18 %", "#777777"], black: ["Černé", "#000000"] };
const RV_PREFS = JSON.parse(localStorage.getItem("fotosort.review") || "{}");
// Režim „Podobné záběry“ (S.rv.sim) používá stejnou obrazovku: „vyřazená“ = navržená k vyřazení, nic se nepřesouvá.
const isSim = () => !!S.rv?.sim;
const isRejected = (p) => (isSim() ? !p.keep : REJECTED.includes(p.group));
// Série ukazuje i ponechané a vrácené snímky, aby šly porovnat vedle sebe (a v lupě 1:1 šipkami).
const inGroup = (p, g) => (isSim() ? g === "all" || p.group === g
  : g === "rejected" ? isRejected(p) : g === "serie" ? p.group === g || p.was === g || p.series_keeper : p.group === g);
const why = (p) => (isSim() ? `${p.group} · ${p.keep ? "nechat" : "zvaž vyřazení"}` : p.group === "restored" ? `vráceno · ${(GROUPS[p.was] || "").toLowerCase()}` : !isRejected(p) && p.series_keeper ? "★ ponechaná" : (GROUPS[p.group] || "").toLowerCase());
const score = (p) => +(/skóre ([\d.]+)/.exec(p.note || "")?.[1] ?? -1);
const seriesKey = (p) => (p.keeper || p.name).toUpperCase();
const SEEN = JSON.parse(localStorage.getItem("fotosort.seen") || "{}");  // složka akce → prohlédnuté vyřazené fotky
const hm = (t) => (t ? t.slice(11, 16) : "");

function rvCaches(folder) {  // náhledy jsou podle názvu (DSC…); jiná akce může mít stejné názvy
  if (S.rv?.folder !== folder) { thumbs.clear(); bigs.clear(); fulls.clear(); }
}

async function openReview(folder) {
  rvCaches(folder);
  S.rv = { folder, name: "", photos: null, group: "rejected", sel: new Set(), anchor: null, focus: null,
           size: RV_PREFS.size || 180, bg: RV_PREFS.bg || "dark", loupe: false, history: [], failed: "" };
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
  S.rv = { sim: true, folder: r.folder, name: r.name, photos: r.photos, group: "all", sel: new Set(), anchor: null, focus: null,
           size: RV_PREFS.size || 180, bg: RV_PREFS.bg || "dark", loupe: false, history: [], failed: "",
           total: r.total, groups: r.groups, written: false };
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
  if (!isSim() && v.group === "serie") {  // série pohromadě, v pořadí prvního snímku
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
    v.sel.has(id) ? v.sel.delete(id) : v.sel.add(id); v.anchor = id;
  } else { v.sel = new Set([id]); v.anchor = id; }
  v.focus = id;
  const p = rvPhoto(id), seen = (SEEN[v.folder] ||= []);
  if (!v.sim && p && isRejected(p) && !seen.includes(p.name)) { seen.push(p.name); localStorage.setItem("fotosort.seen", JSON.stringify(SEEN)); rvProgress(); }
}

function renderReview() {
  topbar();
  const v = S.rv;
  const title = v.name ? eventInfo({ name: v.name, path: v.folder }).title : "Kontrola akce";
  const rejected = v.photos ? v.photos.filter(isRejected).length : 0;
  const head = v.sim ? `<div class="subbar"><button class="icon-btn" data-act="home" aria-label="Zpět do knihovny">${ICON.back}</button>
      <h1>${esc(title)}</h1><span class="hint num">Podobné záběry · ${n(v.total)} fotek s 5 ★ · ${n(v.groups)} ${plural(v.groups, "skupina", "skupiny", "skupin")} · ${n(rejected)} navrženo vyřadit</span>
      <span class="grow"></span>
      ${S.init.lightroom ? '<button class="btn" data-act="lightroom">Lightroom</button>' : ""}
      <button class="btn ${v.written ? "" : "primary"}" data-act="sim-write">${v.written ? `${ICON.check} Zapsáno do XMP` : "Zapsat do XMP"}</button></div>`
    : `<div class="subbar"><button class="icon-btn" data-act="home" aria-label="Zpět do knihovny">${ICON.back}</button>
      <h1 style="white-space:nowrap">${esc(title)}</h1><span class="hint num" style="white-space:nowrap">${v.photos ? [eventInfo({ name: v.name, path: v.folder }).date, `${n(v.photos.length)} fotek`].filter(Boolean).join(" · ") : ""}</span>
      <span class="grow"></span>
      <span id="rv-progress" class="rv-progress"></span>
      ${rejected ? '<span class="vsep"></span>' : ""}
      ${v.hasSummary ? `<button class="btn" data-act="rv-reviewed" aria-pressed="${!!v.reviewed}" title="${v.reviewed ? "Kliknutím zase označíš ke kontrole" : "Knihovna u akce přestane hlásit vyřazené ke kontrole"}">${v.reviewed ? `${ICON.check} Zkontrolováno` : "Označit jako zkontrolované"}</button>` : ""}
      ${S.init.lightroom ? '<button class="btn" data-act="lightroom">Lightroom</button>' : ""}
      ${rejected ? `<button class="btn danger" data-act="trash" data-path="${esc(v.folder)}" data-count="${rejected}">Smazat vyřazené…</button>` : ""}
      <button class="icon-btn" data-act="menu" data-path="${esc(v.folder)}" data-culled="1" data-delete="${rejected ? 1 : ""}" data-summary="1"
        aria-label="Další akce" aria-haspopup="menu">${ICON.more}</button></div>`;
  if (!v.photos) {
    $("#screen").innerHTML = `<div class="rv">${head}<main>${v.failed
      ? `<div class="notice bad" role="alert"><div class="t"><b style="font-weight:600">Fotky se nepodařilo načíst</b><span>${esc(v.failed)} Nic se nezměnilo.</span></div>
          <button class="btn" data-act="review" data-path="${esc(v.folder)}">Zkusit znovu</button></div>`
      : '<div class="loading"><span class="spinner"></span>Načítám fotky akce…</div>'}</main></div>`;
    return;
  }
  $("#screen").innerHTML = `<div class="rv" style="--thumb:${v.size}px;--photo-bg:${BGS[v.bg][1]}">${head}
    <div class="rv-body">
      <nav class="groups" aria-label="Skupiny" id="rv-groups" data-panel="groups"></nav>
      <section class="grid-wrap" id="rv-scroll" aria-label="Fotky"><div class="rv-head" id="rv-head"></div><div class="grid" id="rv-grid" role="listbox" aria-multiselectable="true"></div></section>
      <aside class="inspector" id="rv-inspector" aria-label="Vybraná fotka" data-panel="inspector"></aside>
    </div>
    <footer class="keys">
      <span><kbd>←</kbd> <kbd>→</kbd> procházet</span><span><kbd>Mezerník</kbd> lupa 1:1</span>
      ${v.sim ? "<span><kbd>R</kbd> nechat</span><span><kbd>X</kbd> zvaž vyřazení</span>" : "<span><kbd>R</kbd> vrátit</span><span><kbd>X</kbd> vyřadit</span>"}<span><kbd>Ctrl Z</kbd> zpět</span>
      <span class="grow"></span>
      <span>Pozadí</span><span class="tabs" role="radiogroup" aria-label="Pozadí náhledů">${Object.entries(BGS).map(([k, [l]]) =>
        `<button role="radio" aria-checked="${v.bg === k}" aria-selected="${v.bg === k}" data-act="rv-bg" data-bg="${k}">${l}</button>`).join("")}</span>
      <label class="row" style="gap:8px">Velikost <input type="range" min="120" max="320" step="20" value="${v.size}" data-rv-size aria-label="Velikost náhledů" style="width:110px"></label>
    </footer></div>`;
  rvGroups(); rvGrid(); rvInspector();
}

function rvProgress() {
  const box = $("#rv-progress"), v = S.rv; if (!box || !v.photos) return;
  const rej = v.photos.filter(isRejected), seen = new Set(SEEN[v.folder] || []), k = rej.filter((p) => seen.has(p.name)).length;
  box.innerHTML = rej.length ? `<span class="num">Prošel jsi <b>${n(k)}</b> ze ${n(rej.length)} vyřazených</span>
    <span class="track" style="width:120px"><span style="width:${(k / rej.length) * 100}%"></span></span>` : "";
}

function rvGroups() {
  if (isSim()) { simGroups(); return; }
  const v = S.rv, c = (g) => v.photos.filter((p) => inGroup(p, g) && (!REJECTED.includes(g) || isRejected(p))).length;
  const item = (g, label, sub = false) => {
    const k = c(g);
    if (sub && !k) return "";
    return `<button class="${sub ? "sub" : ""}" data-act="rv-group" data-g="${g}" ${v.group === g ? 'aria-current="true"' : ""}>
      <span>${esc(label)}</span><span class="num">${n(k)}</span></button>`;
  };
  const kept = ["good", "unsure", "kept"].filter((g) => c(g));
  rvProgress();
  $("#rv-groups").innerHTML = `<h2>Vyřazené</h2>${item("rejected", "Vše vyřazené")}${REJECTED.map((g) => item(g, GROUPS[g], true)).join("")}
    ${item("restored", "Vrácené")}
    ${kept.length ? `<h2>Ve výběru</h2>${kept.map((g) => item(g, GROUPS[g])).join("")}` : ""}`;
}

function simGroups() {
  const v = S.rv, ids = [...new Set(v.photos.map((p) => p.group))];
  const item = (g, label) => `<button data-act="rv-group" data-g="${g}" ${v.group === g ? 'aria-current="true"' : ""}>
      <span>${esc(label)}</span><span class="num">${n(v.photos.filter((p) => inGroup(p, g)).length)}</span></button>`;
  $("#rv-groups").innerHTML = `<h2>Skupiny</h2>${v.photos.length ? item("all", "Všechny skupiny") : ""}${ids.map((g) => item(g, `Skupina ${g}`)).join("")}
    <p class="hint" style="padding:16px 8px 0">Po zápisu v Lightroomu označ fotky akce › Metadata › <b>Read Metadata from Files</b>,
      pak filtruj podle klíčových slov Fotosort › Podobné a Navrženo vyřadit. Hvězdičky zůstanou, nic se nemaže.</p>`;
}

function rvGrid() {
  const v = S.rv, list = rvList(), grid = $("#rv-grid");
  const label = isSim() ? (v.group === "all" ? "Všechny skupiny" : `Skupina ${v.group}`)
    : { rejected: "Vše vyřazené", restored: "Vrácené" }[v.group] || GROUPS[v.group] || "";
  const nser = new Set(list.map(seriesKey)).size;
  const sub = !isSim() && v.group === "serie" ? `${n(list.length)} fotek v ${n(nser)} ${plural(nser, "sérii", "sériích", "sériích")} · z každé zůstal ve výběru ten nejlepší`
    : `${n(list.length)} ${plural(list.length, "fotka", "fotky", "fotek")}`;
  $("#rv-head").innerHTML = `<b>${esc(label)}</b><span class="hint num">${sub}</span><span class="grow"></span>
    ${isSim() || v.group === "serie" ? "" : `<span class="hint" style="font-size:12px">Řadit</span><span class="tabs" role="radiogroup" aria-label="Řadit">${[["time", "Čas"], ["score", "Skóre AI"]].map(([k, l]) =>
      `<button role="radio" aria-checked="${(v.sort || "time") === k}" aria-selected="${(v.sort || "time") === k}" data-act="rv-sort" data-sort="${k}">${l}</button>`).join("")}</span>`}`;
  if (!list.length) {
    grid.removeAttribute("role");
    grid.innerHTML = isSim() ? `<div class="empty" style="grid-column:1/-1"><b>Žádné podobné záběry</b>
      <p>Všech ${n(v.total)} fotek s 5 ★ je dost odlišných. Zápisem do XMP se jen uklidí značky z minulého spuštění.</p></div>`
      : `<div class="empty" style="grid-column:1/-1"><b>${v.group === "restored" ? "Zatím nic nevráceno" : "Tady nic není"}</b>
      <p>${v.group === "restored" ? "Fotky, které vrátíš z vyřazených (R), se objeví tady i v _vyber." : v.group === "rejected" ? "Třídění nic nevyřadilo, všechno je ve výběru." : "V téhle skupině nejsou žádné fotky."}</p></div>`;
    return;
  }
  grid.setAttribute("role", "listbox");
  const tile = (p) => {
    return `<button class="tile" role="option" data-act="rv-pick" data-id="${esc(p.name)}" aria-selected="${v.sel.has(p.name)}"
        aria-label="${esc(p.name)}, ${esc(why(p))}" tabindex="${p.name === v.focus ? 0 : -1}">
      <span class="ph">${thumbs.has(p.name) ? `<img alt="" src="${thumbs.get(p.name)}">` : ""}</span>
      <span class="cap"><span class="mono">${esc(p.name)}</span><span class="${isRejected(p) ? "" : "kept"}">${esc(why(p))}</span></span></button>`;
  };
  if (!isSim() && v.group === "serie") {  // každá série zvlášť: čas a počet snímků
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
  if (!sel.length) { box.innerHTML = '<p class="hint">Vyber fotku vlevo v mřížce.</p>'; return; }
  const back = sel.filter(isRejected).length, out = sel.length - back;
  if (isSim()) { simInspector(box, sel, back, out); return; }
  if (sel.length > 1) {
    box.innerHTML = `<h2>Vybráno ${n(sel.length)} ${plural(sel.length, "fotka", "fotky", "fotek")}</h2>
      <p class="hint">${back ? `${n(back)} z nich ${plural(back, "je vyřazená", "jsou vyřazené", "je vyřazených")}.` : "Žádná z nich není vyřazená."}</p>
      <span class="grow"></span>
      ${back ? `<button class="btn primary big" data-act="rv-restore">Vrátit ${n(back)} do výběru <kbd class="on-light">R</kbd></button>` : ""}
      ${out ? `<button class="btn big" data-act="rv-reject">Vyřadit ${n(out)} <kbd>X</kbd></button>` : ""}`;
    return;
  }
  const p = sel[0];
  const label = p.group === "restored" ? `Vráceno do výběru · původně ${GROUPS[p.was] || ""}` : why(p);
  const keeper = p.keeper && rvPhoto(p.keeper);
  const series = keeper ? `<button class="pair" data-act="rv-jump" data-id="${esc(keeper.name)}" aria-label="Zobrazit ponechanou ${esc(keeper.name)}">
        <span class="ph">${bigSrc(keeper) ? `<img alt="" src="${bigSrc(keeper)}">` : ""}</span>
        <span class="stack" style="gap:2px"><span class="mono" style="color:var(--text)">${esc(keeper.name)}</span><span class="hint" style="font-size:12px">ponechaná · porovnat <kbd>C</kbd></span></span></button>`
    : p.series_keeper && !isRejected(p) ? '<span class="hint">Tenhle snímek série zůstal ve výběru. V lupě 1:1 přepneš šipkami na ostatní snímky série na stejném detailu.</span>' : "";
  const mates = p.keeper || p.series_keeper ? v.photos.filter((x) => seriesKey(x) === seriesKey(p)) : [];
  const pos = mates.length > 1 ? `${mates.indexOf(p) + 1} z ${mates.length} v sérii` : "";
  const reason = isRejected(p) ? `Vyřazeno · ${why(p)}` : label;
  const explain = keeper ? `Ve výběru zůstal snímek ${keeper.name}${p.note ? ` (${p.note.replace(/, ponechán \S+/, "")})` : ""}.` : p.note;
  box.innerHTML = `<div class="ph big" id="rv-big">${bigSrc(p) ? `<img alt="${esc(p.name)}" src="${bigSrc(p)}">` : ""}</div>
    <div class="stack" style="gap:4px"><div class="row" style="justify-content:space-between;align-items:baseline"><b class="mono" style="font-size:14px">${esc(p.name)}</b><span class="hint num" style="font-size:12px">${pos}</span></div>
      <span class="${isRejected(p) ? "st-bad" : p.group === "restored" ? "st-good" : ""}">${esc(isRejected(p) ? reason : label)}</span>
      ${explain ? `<span class="hint" style="line-height:1.45">${esc(explain)}</span>` : ""}</div>
    ${series}
    <dl class="kv" id="rv-exif"><dt>Pořízeno</dt><dd class="num">${p.taken ? new Date(p.taken).toLocaleString("cs-CZ") : "–"}</dd>
      <dt>Soubory</dt><dd class="mono">${p.files.map(esc).join(", ")}</dd></dl>
    <span class="grow"></span>
    ${isRejected(p) ? '<button class="btn primary big" data-act="rv-restore">Vrátit do výběru <kbd class="on-light">R</kbd></button>'
      : `<button class="btn big" data-act="rv-reject">${p.group === "restored" ? "Zpět do vyřazených" : "Vyřadit"} <kbd>X</kbd></button>`}
    <button class="btn link" style="align-self:flex-start;color:var(--muted)" data-act="open" data-path="${esc(v.folder + "\\" + p.id.split("/").slice(0, -1).join("\\"))}">Otevřít složku v Průzkumníku</button>`;
  loadBig(p);
  window.pywebview.api.exif(v.folder, p.id).then((x) => {
    const dl = $("#rv-exif"); if (!dl || S.rv.focus !== p.name || !x) return;
    const expo = [x.shutter, x.aperture, x.iso && `ISO ${x.iso}`].filter(Boolean).join(" · ");
    const lens = [x.lens, x.focal].filter(Boolean).join(", ");
    dl.querySelector("dt:last-of-type").insertAdjacentHTML("beforebegin",
      `${expo ? `<dt>Expozice</dt><dd class="num">${esc(expo)}</dd>` : ""}${lens ? `<dt>Objektiv</dt><dd>${esc(lens)}</dd>` : ""}`);
  }).catch(() => {});
  if (keeper && !bigSrc(keeper)) window.pywebview.api.thumb(v.folder, keeper.id, 480).then((r) => {
    if (!r.src) return; thumbs.set(keeper.name, r.src);
    const ph = box.querySelector(".pair .ph"); if (ph) ph.innerHTML = `<img alt="" src="${r.src}">`;
  }).catch(() => {});
}

function simInspector(box, sel, drop, keep) {
  const p = sel[0], one = sel.length === 1;
  const buttons = `${drop ? `<button class="btn ${one ? "primary" : ""} big" data-act="rv-restore">Nechat${one ? "" : ` ${n(drop)}`} <kbd class="${one ? "on-light" : ""}">R</kbd></button>` : ""}
    ${keep ? `<button class="btn big" data-act="rv-reject">Zvaž vyřazení${one ? "" : ` ${n(keep)}`} <kbd>X</kbd></button>` : ""}`;
  if (!one) {
    box.innerHTML = `<h2>Vybráno ${n(sel.length)} ${plural(sel.length, "fotka", "fotky", "fotek")}</h2>
      <p class="hint">${n(keep)} nechat · ${n(drop)} zvážit vyřazení</p><span class="grow"></span>${buttons}`;
    return;
  }
  box.innerHTML = `<div class="ph big" id="rv-big">${bigSrc(p) ? `<img alt="${esc(p.name)}" src="${bigSrc(p)}">` : ""}</div>
    <div class="stack" style="gap:4px"><b class="mono" style="font-size:14px">${esc(p.name)}</b>
      <span class="${p.keep ? "st-good" : "st-bad"}">Skupina ${esc(p.group)} · ${p.keep ? "nechat" : "zvaž vyřazení"}</span>
      ${p.note ? `<span class="hint">${esc(p.note)}</span>` : ""}</div>
    <div class="stack" style="gap:2px"><span class="hint">Soubory</span>${p.files.map((f) => `<span class="mono" style="font-size:12px;color:var(--body)">${esc(f)}</span>`).join("")}</div>
    <span class="grow"></span>${buttons}`;
  loadBig(p);
}

// --- náhledy ---

const thumbs = new Map();  // id → data URL (malé, do mřížky)
const bigs = new Map();    // id → data URL (velké, inspektor a lupa); drží se jen posledních pár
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
    const folder = S.rv.folder;
    const ph = rvPhoto(id); if (!ph) { loading--; continue; }
    window.pywebview.api.thumb(folder, ph.id, 480).then((r) => {
      if (S.rv?.folder !== folder) return;
      const tile = document.querySelector(`#rv-grid .tile[data-id="${CSS.escape(id)}"] .ph`);
      if (r.src) { thumbs.set(id, r.src); if (tile) tile.innerHTML = `<img alt="" src="${r.src}">`; }
      else if (tile) tile.innerHTML = '<span class="ph-err">Náhled nejde načíst</span>';
    }).catch(() => {}).finally(() => { loading--; pump(); });
  }
}

const bigSrc = (p) => bigs.get(p.name) || thumbs.get(p.name);
let bigTimer;
function loadBig(p) {
  if (bigs.has(p.name)) return;
  clearTimeout(bigTimer);
  bigTimer = setTimeout(async () => {  // při držení šipky se velký náhled nepočítá pro každou fotku
    const r = await window.pywebview.api.thumb(S.rv.folder, p.id, 1600).catch(() => null);
    if (!r?.src) return;
    bigs.set(p.name, r.src); if (bigs.size > 30) bigs.delete(bigs.keys().next().value);
    if (S.rv?.focus === p.name) { const b = $("#rv-big"); if (b) b.innerHTML = `<img alt="${esc(p.name)}" src="${r.src}">`; if (S.rv.loupe) renderLoupe(); }
  }, 120);
}

function renderLoupe() {
  const v = S.rv, p = v.focus && rvPhoto(v.focus);
  if (!v.loupe || !p) { $("#modal").innerHTML = ""; v.loupe = false; v.zoom = null; return; }
  const z = v.zoom, full = z && fulls.get(p.name);
  // Při čekání na plné rozlišení zůstane vidět zvětšený náhled, ať je jasné, kam se přiblížilo.
  const fit = (style = "") => (bigSrc(p) ? `<img id="lf-img" data-act="rv-zoom" alt="${esc(p.name)}" src="${bigSrc(p)}" style="${style}">` : '<span class="spinner"></span>');
  const body = !z ? fit()
    : full ? `<div class="loupe-zoom" id="lz"><img id="lz-img" alt="${esc(p.name)} v plném rozlišení" src="${full.src}"></div>`
    : `${fit(z.origin ? `transform-origin:${z.origin};transform:scale(${z.scale})` : "")}<span class="loupe-chip" role="status">${z.failed
        ? `Plné rozlišení nejde načíst: ${esc(z.failed)}` : '<span class="spinner"></span>Načítám plné rozlišení…'}</span>`;
  $("#modal").innerHTML = `<div class="loupe" data-act="rv-loupe-close" style="--photo-bg:${BGS[v.bg][1]}" role="dialog" aria-modal="true" aria-label="Lupa: ${esc(p.name)}">
    <div class="loupe-stage">${body}</div>
    <div class="loupe-bar"><span class="mono">${esc(p.name)}</span><span class="${isRejected(p) ? "st-bad" : ""}">${esc(why(p))}</span>
      ${p.note ? `<span class="hint">${esc(p.note)}</span>` : ""}<span class="grow"></span>
      <span class="hint">${z ? "1:1 · táhnutím posuneš · " : ""}klik nebo <kbd>Z</kbd> ${z ? "celá fotka" : "1:1"} · <kbd>←</kbd><kbd>→</kbd> další · <kbd>R</kbd> ${isSim() ? "nechat" : "vrátit"} · <kbd>X</kbd> ${isSim() ? "zvaž vyřazení" : "vyřadit"} · <kbd>Mezerník</kbd> zavřít</span></div></div>`;
  if (!z) {  // u JPG je plné rozlišení levné: načte se dopředu, aby přiblížení mělo přesné měřítko
    loadBig(p); if (p.files.some((f) => /\.jpe?g$/i.test(f))) loadFull(p); return;
  }
  if (!full) { loadFull(p); return; }
  const img = $("#lz-img"), box = $("#lz");
  // 1:1 = jeden pixel fotky na jeden pixel monitoru, i při škálování Windows
  img.style.width = `${full.w / devicePixelRatio}px`;
  const r = box.getBoundingClientRect();
  box.scrollLeft = z.fx * img.offsetWidth - (z.cx - r.left); box.scrollTop = z.fy * img.offsetHeight - (z.cy - r.top);
  panning(box);
}

const reducedMotion = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

// Kde je v okně fotka zobrazená celá (object-fit: contain s odsazením 24 px).
function fitBox(img) {
  const r = img.getBoundingClientRect(), pad = 24, cw = r.width - 2 * pad, ch = r.height - 2 * pad;
  const sc = Math.min(cw / img.naturalWidth, ch / img.naturalHeight), dw = img.naturalWidth * sc, dh = img.naturalHeight * sc;
  return { r, left: r.left + pad + (cw - dw) / 2, top: r.top + pad + (ch - dh) / 2, dw, dh };
}

// Zvětšení celé fotky na 1:1. Šířku plného rozlišení známe až po načtení, do té doby odhad.
function zoomScale(p, b, img) {
  // shortcut: odhad 6192 px na delší straně (Sony a6700, 24 Mpx); jiný foťák = malý skok po načtení plného rozlišení
  const w = fulls.get(p.name)?.w || (img.naturalWidth >= img.naturalHeight ? 6192 : 6192 * img.naturalWidth / img.naturalHeight);
  return w / devicePixelRatio / b.dw;
}

// Bod fotky (fx, fy) má při zvětšení `scale` skončit pod kurzorem (cx, cy): z toho vyjde transform-origin.
function zoomOrigin(b, fx, fy, cx, cy, scale) {
  const px = b.left + fx * b.dw, py = b.top + fy * b.dh;
  const ox = (cx - scale * px) / (1 - scale), oy = (cy - scale * py) / (1 - scale);
  return `${ox - b.r.left}px ${oy - b.r.top}px`;
}

function animate(img, from, to, done) {
  img.style.transition = "none"; img.style.transform = from; img.getBoundingClientRect();  // start bez animace
  img.style.transition = "transform 200ms var(--ease-out)"; img.style.transform = to;
  let fired = false;
  const finish = () => { if (!fired) { fired = true; done?.(); } };
  img.addEventListener("transitionend", finish, { once: true }); setTimeout(finish, 260);
}

// Klik na celou fotku přiblíží na 1:1 v tom místě (klik na přiblíženou vrací celou, viz panning).
function rvZoom(e) {
  const v = S.rv, p = rvPhoto(v.focus), img = $("#lf-img");
  if (!p || !img || v.zoom) return;
  const b = fitBox(img);
  const cx = e.clientX ?? b.left + b.dw / 2, cy = e.clientY ?? b.top + b.dh / 2;
  const fx = Math.min(1, Math.max(0, (cx - b.left) / b.dw)), fy = Math.min(1, Math.max(0, (cy - b.top) / b.dh));
  const scale = zoomScale(p, b, img), origin = zoomOrigin(b, fx, fy, cx, cy, scale);
  const zoom = { fx, fy, cx, cy, scale, origin, dragged: false };
  loadFull(p);  // načítá se už během animace
  if (reducedMotion()) { v.zoom = zoom; renderLoupe(); return; }
  img.style.transformOrigin = origin;
  animate(img, "none", `scale(${scale})`, () => { if (S.rv.focus === p.name && S.rv.loupe) { v.zoom = zoom; renderLoupe(); } });
}

// Oddálení: celá fotka se objeví zvětšená přesně jako 1:1 a smrskne se zpátky.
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
    if (z && !z.dragged) { rvUnzoom(e.clientX, e.clientY); return; }  // klik bez táhnutí = zpět na celou fotku
    if (!img || !z) return;
    z.dragged = false;  // pamatuje si místo: další fotka v sérii se ukáže na stejném detailu
    const r = box.getBoundingClientRect(), ir = img.getBoundingClientRect();
    z.cx = r.left + r.width / 2; z.cy = r.top + r.height / 2;
    z.fx = (z.cx - ir.left) / ir.width; z.fy = (z.cy - ir.top) / ir.height;
  };
  box.addEventListener("pointerup", end); box.addEventListener("pointercancel", end);
}

const fulls = new Map();  // id → {src, w}, plné rozlišení, jen posledních pár (jsou velké)
const fullLoading = new Set();
async function loadFull(p) {
  const id = p.name;
  if (fulls.has(id) || fullLoading.has(id)) return;
  fullLoading.add(id);
  const r = await window.pywebview.api.full(S.rv.folder, p.id).catch((e) => ({ failed: String(e) }));
  let w = 0;
  if (r?.src) { const im = new Image(); im.src = r.src; await im.decode().catch(() => {}); w = im.naturalWidth; }  // dekódování předem = plynulé přepnutí
  fullLoading.delete(id);
  const z = S.rv?.zoom;
  if (!w) { if (z && S.rv.focus === id) { z.failed = r?.failed || "neznámá chyba"; renderLoupe(); } return; }
  fulls.set(id, { src: r.src, w }); if (fulls.size > 4) fulls.delete(fulls.keys().next().value);
  if (S.rv.loupe && z && S.rv.focus === id) renderLoupe();
}

// --- výběr a přesuny ---

function rvRefresh(keepScroll = true) {
  const sc = $("#rv-scroll"), top = sc?.scrollTop;
  rvGroups(); rvGrid(); rvInspector();
  if (keepScroll && sc) $("#rv-scroll").scrollTop = top;
  const t = document.querySelector(`#rv-grid .tile[data-id="${CSS.escape(S.rv.focus || "")}"]`);
  t?.scrollIntoView({ block: "nearest" });
  if (S.rv.loupe) renderLoupe();
}

function rvRerender() {  // celá obrazovka znovu, ale mřížka zůstane, kde byla
  const top = $("#rv-scroll")?.scrollTop; render(); if (top) $("#rv-scroll").scrollTop = top;
}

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

// Přesune fotky mezi vyřazenými a výběrem (restore ↔ reject) a zapamatuje krok pro Ctrl+Z.
// Stav se pak načte znovu z disku, ať skupiny i série sedí přesně (čtení složek je rychlé).
async function rvApply(items, record = true) {
  if (isSim()) {  // jen návrh v paměti; na disk až „Zapsat do XMP“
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
  const r = await call("review", v.folder);
  if (!r) return;
  v.photos = r.photos;
  if (record) v.history.push(done);
  const left = new Set(rvList().map((p) => p.name)), gone = done.filter((x) => !left.has(x));
  if (gone.length) {  // výběr skočí na další fotku, která ve skupině zůstala
    const i = before.indexOf(done[done.length - 1]);
    rvSelect(before.slice(i + 1).find((x) => left.has(x)) || before.slice(0, i).reverse().find((x) => left.has(x)));
    gone.forEach((x) => document.querySelector(`#rv-grid .tile[data-id="${CSS.escape(x)}"]`)?.classList.add("leaving"));
  } else rvSelect(done[0]);
  setTimeout(rvRefresh, gone.length && !reducedMotion() ? 150 : 0);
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
  if (!v?.photos || $("#modal").innerHTML && !v.loupe) return;
  if (e.target.matches("input, select, textarea")) return;
  const k = e.key;
  if (k === "ArrowRight") rvMove(1);
  else if (k === "ArrowLeft") rvMove(-1);
  else if (k === "ArrowDown" && !v.loupe) rvMove(rvColumns());
  else if (k === "ArrowUp" && !v.loupe) rvMove(-rvColumns());
  else if (k === " ") { v.loupe = !v.loupe && !!v.focus; renderLoupe(); }
  else if ((k === "z" || k === "Z") && !e.ctrlKey && !e.metaKey && v.loupe) { if (v.zoom) rvUnzoomCenter(); else rvZoom({}); }
  else if (k === "Escape" && v.zoom) rvUnzoomCenter();
  else if (k === "Escape" && v.loupe) { v.loupe = false; renderLoupe(); }
  else if ((k === "r" || k === "R") && !e.ctrlKey) { const items = [...v.sel].map(rvPhoto).filter((p) => p && isRejected(p)); if (items.length) rvApply(items); }
  else if ((k === "x" || k === "X") && !e.ctrlKey) { const items = [...v.sel].map(rvPhoto).filter((p) => p && !isRejected(p)); if (items.length) rvApply(items); }
  else if ((k === "z" || k === "Z") && (e.ctrlKey || e.metaKey)) rvUndo();
  else if ((k === "c" || k === "C") && !e.ctrlKey && rvPhoto(v.focus)?.keeper) { document.querySelector('[data-act="rv-jump"]')?.click(); }
  else return;
  e.preventDefault();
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
    <p id="dlg-d">Můžeš projít vyřazené fotky a vrátit ty, které AI vyřadila omylem, nebo celé třídění vrátit: fotky z _ke_smazani se vrátí zpátky a hvězdičky a klíčová slova od Fotosortu zmizí z XMP.</p>
    <div class="row"><button class="btn" data-act="close-modal">Zavřít</button>
      <button class="btn" data-act="do-undo" data-path="${esc(st.path)}">Vrátit třídění</button>
      <button class="btn primary" data-act="review" data-path="${esc(st.path)}">Zkontrolovat</button></div></div>`);
}

function similarDialog(folder) {
  modal(`<div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dlg-t">
    <h2 id="dlg-t">Podobné záběry v 5 ★</h2><p class="mono" style="overflow-wrap:anywhere">${esc(folder)}</p>
    <p>Fotky s 5 ★ seskupím podle podobnosti a času. V každé skupině navrhnu, které nechat a které zvážit vyřadit; návrh pak klávesami upravíš a zapíšeš do XMP jako klíčová slova. Nic se nepřesouvá ani nemaže a hvězdičky zůstanou.</p>
    <div class="notice warn"><div class="t"><span>Nejdřív v Lightroomu označ fotky akce a ulož metadata do souborů (<b>Ctrl+S</b>). Hvězdičky čtu z XMP a Read Metadata from Files by jinak přepsal neuložené úpravy.</span></div></div>
    <div class="row"><button class="btn" data-act="close-modal">Zrušit</button><button class="btn primary" data-act="run-similar" data-path="${esc(folder)}">Najít podobné</button></div></div>`);
}

function leaveSimilarDialog() {
  modal(`<div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t" aria-describedby="dlg-d">
    <h2 id="dlg-t">Odejít bez zápisu?</h2>
    <p id="dlg-d">Návrh podobných záběrů ještě není zapsaný do XMP. Když odejdeš, Lightroom ho neuvidí a příště se bude počítat znovu.</p>
    <div class="row"><button class="btn" data-act="close-modal">Zůstat</button>
      <button class="btn" data-act="leave-similar">Odejít</button>
      <button class="btn primary" data-act="sim-write-leave">Zapsat a odejít</button></div></div>`);
}

function undoDialog(folder) {
  modal(`<div class="dialog" role="alertdialog" aria-modal="true" aria-labelledby="dlg-t" aria-describedby="dlg-d">
    <h2 id="dlg-t">Vrátit třídění?</h2><p class="mono" style="overflow-wrap:anywhere">${esc(folder)}</p>
    <p id="dlg-d">Fotky z _ke_smazani se vrátí zpátky a hvězdičky a klíčová slova od Fotosortu se z XMP odstraní. Složka bude jako před tříděním a půjde roztřídit znovu.</p>
    <div class="row"><button class="btn" data-act="close-modal">Nechat</button>
      <button class="btn primary" data-act="do-undo" data-path="${esc(folder)}">Vrátit třídění</button></div></div>`);
}

// --- akce -----------------------------------------------------------------------------------

async function act(name, el, e = {}) {
  // při výběru klik na mozaiku vybírá, neotvírá
  if (S.screen === "library" && S.libSel.size && el.dataset?.cover && (name === "review" || name === "cull")) name = "lib-pick";
  switch (name) {
    case "lib-pick": libPick(el.dataset.path, e.shiftKey); break;
    case "lib-sel-all": document.querySelectorAll("[data-pick]").forEach((x) => S.libSel.add(x.dataset.path)); renderSel(); break;
    case "lib-sel-none": S.libSel.clear(); renderSel(); break;
    case "lib-done": setDone([...S.libSel], !!el.dataset.done); break;
    case "lib-done-one": setDone([el.dataset.path], el.getAttribute("aria-pressed") !== "true"); break;
    case "lib-done-undo": $("#toast").hidden = true; if (S.lastDone) setDone(S.lastDone.paths, !S.lastDone.done); break;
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
    case "lib-view": S.libView = el.dataset.view; localStorage.setItem("fotosort.libView", S.libView); renderLibrary();
      $(`[data-act="lib-view"][data-view="${S.libView}"]`)?.focus(); break;
    case "menu": openMenu(el); break;
    case "import": if (el.dataset.card) startImport(el.dataset.card); break;
    case "root": { const r = await call("choose_root"); if (r) { Object.assign(S.init, { root: r.root, recent: r.recent, rootExists: r.library.exists }); S.lib = r.library;
      if (S.setup && S.lib.by_year != null) S.setup.byYear = S.lib.by_year; render(); } break; }
    case "settings":
      if (S.screen === "settings") { settingsBack(); break; }
      S.back = S.screen; S.lib = await call("library_info"); go("settings"); pollDownload(); break;
    case "settings-back": settingsBack(); break;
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
    case "comp": { const k = el.dataset.id; S.setup.comps[k] = !S.setup.comps[k]; render(); break; }
    case "download": await download(S.init.components.filter((c) => !c.ready).map((c) => c.id)); break;
    case "open": call("open_path", el.dataset.path); break;
    case "lightroom": call("open_lightroom"); break;
    case "catalog": { const c = await call("choose_catalog"); if (c) { S.init.catalog = c; render(); } break; }
    case "pick-cull": {
      const f = await call("choose_folder"); if (!f) break;
      const st = await call("folder_state", f);
      if (st) st.culled ? culledDialog(st) : cullDialog(st.path);
      break;
    }
    case "cull": cullDialog(el.dataset.path); break;
    case "opts": optsDialog(); break;
    case "strict": {  // přepínač přísnosti je i v dialozích třídění: změní se jen jeho skupina
      S.opts.strictness = +el.dataset.v;
      el.parentElement.querySelectorAll("button").forEach((b) => { const on = b === el; b.setAttribute("aria-checked", on); b.setAttribute("aria-selected", on); });
      el.parentElement.nextElementSibling.textContent = `${STRICT[S.opts.strictness][1]} Nic se nemaže, jen přesouvá.`; break;
    }
    case "cut": { const i = +el.dataset.i; S.cuts.has(i) ? S.cuts.delete(i) : S.cuts.add(i); render(); refreshPreview();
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
    case "review": modal(""); openReview(el.dataset.path); break;
    case "rv-group": S.rv.group = el.dataset.g; rvSelect(rvList()[0]?.name); rvRefresh(false); $("#rv-scroll").scrollTop = 0; break;
    case "rv-pick": rvSelect(el.dataset.id, e.shiftKey ? "range" : e.ctrlKey || e.metaKey ? "toggle" : "");
      document.querySelectorAll("#rv-grid .tile").forEach((t) => { const on = S.rv.sel.has(t.dataset.id);
        t.setAttribute("aria-selected", on); t.tabIndex = t.dataset.id === S.rv.focus ? 0 : -1; });
      rvInspector(); break;
    case "rv-restore": rvApply([...S.rv.sel].map(rvPhoto).filter((p) => p && isRejected(p))); break;
    case "rv-reject": rvApply([...S.rv.sel].map(rvPhoto).filter((p) => p && !isRejected(p))); break;
    case "rv-sort": S.rv.sort = el.dataset.sort; rvRefresh(false); break;
    case "rv-jump": if (!rvList().some((p) => p.name === el.dataset.id)) S.rv.group = "serie";
      rvSelect(el.dataset.id); rvRefresh(false); break;
    case "rv-loupe-close": if (e.target.closest(".loupe-zoom, .loupe-bar")) break; S.rv.loupe = false; renderLoupe(); break;
    case "rv-zoom": rvZoom(e); break;
    case "rv-undo": $("#toast").hidden = true; rvUndo(); break;
    case "rv-reviewed": {
      const on = !S.rv.reviewed;
      if (await call("set_reviewed", S.rv.folder, on)) { S.rv.reviewed = on; rvRerender();
        if (on) toast("Akce je zkontrolovaná.", true, { label: "Zpět do knihovny", act: "home" }); }
      break;
    }
    case "rv-bg": S.rv.bg = RV_PREFS.bg = el.dataset.bg; localStorage.setItem("fotosort.review", JSON.stringify(RV_PREFS)); rvRerender(); break;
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
        if (S.screen === "review") go("library"); else render(); }
      break;
    }
    case "trash": trashDialog(el.dataset.path, +el.dataset.count); break;
    case "do-trash": {
      const r = await call("trash", el.dataset.path); modal("");
      if (r) { toast("Vyřazené fotky jsou v Koši.", true);
        if (S.screen === "review") { openReview(el.dataset.path); break; }
        S.results.results = S.results.results.map((x) => x.folder === el.dataset.path ? { ...x, delete: 0, reasons: {} } : x); render(); }
      break;
    }
    case "train": { const r = await call("start_train", S.train.crit, S.train.name); if (r) { S.train.name = ""; beginJob("train", 1); } break; }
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
    case "reinstall-gpu": {
      const r = await call("reinstall_gpu");
      if (r) toast("Fotosort se zavře, AI pro grafiku se nainstaluje v novém okně a pak se znovu otevře.", true);
      break;
    }
    case "check-update": checkUpdate(); break;
    case "uninstall": uninstallDialog(); break;
    case "do-uninstall": {
      el.disabled = true; el.textContent = "Odinstalovávám…";
      const r = await call("uninstall", !$("#un-data").checked);
      if (r) toast("Fotosort se zavře a odinstaluje.", true); else { el.disabled = false; el.textContent = "Odinstalovat"; }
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
  act(el.dataset.act === "close-modal-bg" ? "close-modal" : el.dataset.act, el, e);
});
document.addEventListener("wheel", (e) => {  // kolečko nad číslem mění počet o 1
  const t = e.target.closest?.("[data-lib-limit]"); if (!t) return;
  e.preventDefault();
  const v = Math.max(1, Math.min(9999, (+t.value || 0) + (e.deltaY < 0 ? 1 : -1)));
  t.value = v; setLimit(v);
}, { passive: false });
document.addEventListener("dblclick", (e) => {
  const t = e.target.closest("#rv-grid .tile");
  if (t) { S.rv.loupe = true; renderLoupe(); }
});
document.addEventListener("keydown", (e) => {
  if (e.ctrlKey && (e.key === "[" || e.key === "]")) {  // sbalit/rozbalit levý a pravý panel
    const el = [...document.querySelectorAll("[data-panel]")].find((x) => !!PANEL[x.dataset.panel].left === (e.key === "["));
    if (el) { e.preventDefault(); panelFold(el.dataset.panel); }
    return;
  }
  if (S.screen === "review" && !$("#menu")) { rvKey(e); if (e.defaultPrevented) return; }
  const typing = e.target.closest?.("input:not([type=checkbox]), textarea, select");
  if (S.screen === "library" && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "a" && !typing && !$("#modal").innerHTML) {
    e.preventDefault(); act("lib-sel-all", {}); return;
  }
  if (e.key !== "Escape") return;
  if ($("#menu")) closeMenu(true);
  else if ($("#modal").innerHTML) closeModal();
  else if (S.screen === "library" && S.libSel.size) { S.libSel.clear(); renderSel(); }
});
document.addEventListener("change", (e) => {
  if (e.target.dataset.libSort == null) return;
  S.libSort = e.target.value; localStorage.setItem("fotosort.libSort", S.libSort); renderRows();
});
document.addEventListener("input", (e) => {
  const t = e.target;
  if (t.dataset.name != null) { S.names[+t.dataset.name] = t.value; refreshPreview(300); }
  if (t.dataset.search != null) { S.query = t.value; renderRows(); }
  if (t.dataset.libLimit != null) setLimit(t.value);
  if (t.dataset.libCard != null) { S.libCard = +t.value; localStorage.setItem("fotosort.libCard", S.libCard); $("#screen main").style.setProperty("--card", `${S.libCard}px`); }
  if (t.dataset.trainName != null) S.train.name = t.value;
  if (t.dataset.rvSize != null) { S.rv.size = RV_PREFS.size = +t.value; $(".rv").style.setProperty("--thumb", `${t.value}px`);
    localStorage.setItem("fotosort.review", JSON.stringify(RV_PREFS)); }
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
  if (t.dataset.crit != null) { setCrit(t); return; }
  if (t.type !== "checkbox" || !t.dataset.opt) return;
  S.opts[t.dataset.opt] = t.checked;
});

// --- průvodce prvním spuštěním a Nastavení -------------------------------------------------

// Zpět z Nastavení tam, odkud ho uživatel otevřel; knihovna se načte znovu (mohla se změnit složka).
function settingsBack() { const b = S.back || "library"; S.back = null; b === "library" ? goHome() : go(b); }

async function loadAiInfo() {
  if (S.aiInfo) return;
  S.aiInfo = await window.pywebview.api.ai_info().catch(() => null);
  if (S.screen !== "setup") topbar(); else if (S.setup.step === 2) render();
}

async function startSetup() {
  S.lib = await call("library_info");
  S.setup = { step: 0, byYear: S.lib?.by_year ?? S.init.settings.by_year, dl: false,
    comps: Object.fromEntries(S.init.components.map((c) => [c.id, true])) };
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
  const [icon, title, sub] = !info?.exists ? [ICON.info, `Složka ${root} zatím neexistuje`, "Vytvořím ji při prvním importu."]
    : !info.events ? [ICON.info, "Složka je zatím prázdná", "Knihovnu vytvořím při prvním importu."]
    : [ICON.ok, `Našel jsem ${n(info.events)} ${plural(info.events, "akci", "akce", "akcí")}${info.years.length ? ` z ${info.years[0] === info.years.at(-1) ? `roku ${info.years[0]}` : `let ${info.years.join("–")}`}` : ""}`,
       `${info.by_year ? "Uspořádané po letech" : "Všechny v jedné složce"}, pojmenované jako ${libExample(info.by_year)}. Knihovna je hned připravená.`];
  return `<div class="infobox" role="status">${icon}<span class="stack" style="gap:2px"><b>${title}</b><span class="hint">${sub}</span></span></div>`;
}

function namingHtml(byYear) {
  const opt = (v, label, sub) => `<button class="choice" role="radio" aria-checked="${byYear === v}" data-act="naming" data-by-year="${v ? 1 : 0}">
    <input type="radio" tabindex="-1" ${byYear === v ? "checked" : ""} aria-hidden="true"><span class="stack" style="gap:2px"><span>${label}</span><small>${sub}</small></span></button>`;
  const root = S.init.root.replace(/\\+$/, "");
  const tree = byYear ? `${root}\\\n└ 2026\\\n  └ 260812_Norsko\\\n    ├ _vyber\n    ├ _upraveno\n    └ _ke_smazani`
    : `${root}\\\n└ 260812_Norsko\\\n  ├ _vyber\n  ├ _upraveno\n  └ _ke_smazani`;
  return `<div class="stack" role="radiogroup" aria-label="Uspořádání knihovny" style="gap:8px">
      ${opt(true, "Po letech", `${esc(root)}\\2026\\260812_Norsko · doporučeno, hodí se pro stovky akcí`)}
      ${opt(false, "Všechno v jedné složce", `${esc(root)}\\260812_Norsko · jednodušší, pro menší knihovny`)}</div>
    <pre class="tree">${esc(tree)}</pre>
    <span class="hint" style="font-size:12px;line-height:1.5">Datum na začátku (RRMMDD, u vícedenní akce 260813-16) drží knihovnu seřazenou a podle něj poznám, co už je importované.
      _vyber jde do Lightroomu, _upraveno jsou tvoje exporty, _ke_smazani je, co třídění vyřadilo. Nic se nesmaže, dokud to nepotvrdíš.</span>`;
}

function catalogHtml() {
  const c = S.init.catalog;
  const status = c.exists ? "Odtud beru 5 ★ a vlajky pro trénink osobního modelu. Katalog jen čtu, nic v něm neměním."
    : c.custom ? "Vybraný katalog teď nevidím (odpojený disk?). Trénink pak bere hvězdičky jen z XMP."
    : "Ve výchozím umístění katalog není. Když Lightroom používáš, vyber jeho .lrcat, jinak to nech být.";
  return `<div class="field"><span>Katalog Lightroomu <span class="hint">(nepovinné)</span></span><span class="row" style="gap:8px">
      <span class="input mono" style="flex:1">${esc(c.path)}</span><button class="btn" data-act="catalog">Vybrat…</button></span></div>
    <span class="hint" style="font-size:12px;line-height:1.5">${status}</span>`;
}

function compsHtml() {
  const st = S.screen === "setup" ? S.setup : null, dl = S.dl || {};
  const rows = S.init.components.map((c) => {
    const on = st ? !!st.comps[c.id] : true;
    const busy = dl.running && dl.current === c.id;
    // Bez knihoven (instalačka je bez nich) se stáhnou spolu s modelem: velikost je součet.
    const state = c.ready ? "připraveno" : busy ? (c.installed ? "stahuji…" : "instaluji…") : c.installed ? c.size : `${c.libs_size} + ${c.size}`;
    const inner = `<span class="stack" style="gap:6px;min-width:0"><span>${esc(c.name)}<small>${esc(c.desc)}</small></span>
        ${busy ? '<span class="track indet"><span></span></span>' : ""}</span>
      <span class="num ${c.ready ? "st-good" : "hint"}" style="font-size:12px;white-space:nowrap">${state}</span>`;
    return st && !c.ready
      ? `<button class="comp" role="checkbox" aria-checked="${on}" data-act="comp" data-id="${c.id}"><input type="checkbox" tabindex="-1" aria-hidden="true" ${on ? "checked" : ""}>${inner}</button>`
      : `<div class="comp"><span>${c.ready ? ICON.check : ""}</span>${inner}</div>`;
  }).join("");
  const missing = S.init.components.filter((c) => !c.ready);
  const note = dl.running ? "Stahuji na pozadí · aplikaci můžeš mezitím používat"
    : dl.error ? `Stažení se nepovedlo (${esc(dl.error)}). Zkus to znovu, třeba až budeš online.`
    : !S.init.ai ? "AI knihovny se stáhnou jednou spolu s modely. Bez nich pojede třídění jen s technickou kontrolou."
    : missing.length ? "Modely se stáhnou jednou. Když je nestáhneš teď, stáhnou se při prvním třídění." : "Všechno je připravené.";
  return `<div id="comps" class="stack" style="gap:0">${rows}
    <div class="row" style="justify-content:space-between;padding-top:12px;border-top:1px solid var(--line)"><span class="hint" style="font-size:12px">${note}</span>
    ${S.screen === "settings" && missing.length && !dl.running ? '<button class="btn" data-act="download">Stáhnout teď</button>' : ""}</div></div>`;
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
    : a.device === "gpu" ? `<b>${esc(a.name)}</b> <span class="hint">· AI poběží na grafické kartě</span>`
    : why ? `<b>${esc(a.name)}</b> <span class="hint">· AI teď běží na procesoru. ${why}</span>`
    : '<b>Bez NVIDIA karty</b> <span class="hint">· AI poběží na procesoru, pomaleji</span>';
  const fix = a?.problem === "cpu_torch" && S.screen === "settings"
    ? `<button class="btn" data-act="reinstall-gpu" ${S.dl?.running ? "disabled" : ""} title="Stáhne ~2,5 GB, Fotosort se zavře a po instalaci znovu otevře">Přeinstalovat AI pro GPU</button>` : "";
  return `<div class="infobox">${ICON.chip}<span style="flex:1">${label}</span>${fix}
    ${a?.device ? `<span class="num ${a.device === "gpu" ? "st-good" : "hint"}" style="font-size:12px;font-weight:600">${a.device.toUpperCase()}</span>` : ""}</div>`;
}

function renderSetup() {
  topbar();
  const st = S.setup, step = st.step;
  const steps = ["Knihovna", "Pojmenování", "AI modely", "Hotovo"].map((l, i) =>
    `<li class="stp ${i < step ? "done" : i === step ? "now" : ""}" ${i === step ? 'aria-current="step"' : ""}><i></i>${i < step ? "✓ " : ""}${l}</li>`).join("");
  const head = (h, p) => `<div class="stack" style="gap:8px"><h1 class="setup-h">${h}</h1><p class="muted" style="line-height:1.55;margin:0">${p}</p></div>`;
  const body = [
    () => `${head("Kde máš fotky?", "Fotosort pracuje se složkami na disku. Fotky nikam nenahrává a nic nemaže bez tvého potvrzení.")}
      <div class="field">Složka knihovny<span class="row" style="gap:8px"><span class="input mono" style="flex:1">${esc(S.init.root)}</span>
        <button class="btn" data-act="root">Vybrat…</button></span></div>
      ${libStatus(S.lib)}
      <span class="hint" style="font-size:12px">Ještě nemáš knihovnu? Vyber prázdnou složku, vytvořím ji při prvním importu.</span>
      ${catalogHtml()}`,
    () => `${head("Jak pojmenovávat akce", "Každé focení je jedna akce = jedna složka. Import ji pojmenuje sám, ty doplníš jen název.")}${namingHtml(st.byYear)}`,
    () => `${head("Lokální AI", "AI hodnotí fotky přímo v počítači, nic se neposílá na internet. Modely se stáhnou jednou.")}${aiDevice()}${compsHtml()}`,
    () => `${head("Hotovo", "Vlož SD kartu a import se nabídne sám. Nebo otevři akci, kterou už máš v knihovně, a nech ji roztřídit.")}
      <dl class="kv big"><dt>Knihovna</dt><dd class="mono">${esc(S.init.root)}${S.lib?.events ? ` · ${n(S.lib.events)} ${plural(S.lib.events, "akce", "akce", "akcí")}` : ""}</dd>
        <dt>Pojmenování</dt><dd>${st.byYear ? "Rok\\RRMMDD_Název" : "RRMMDD_Název"}</dd>
        <dt>AI</dt><dd>${S.dl?.running ? "Stahuje se na pozadí" : !S.init.ai ? "Jen technická kontrola" : `Hodnocení${S.init.components.find((c) => c.id === "eyes")?.installed ? " a oči" : ""} na ${S.aiInfo?.device === "gpu" ? "GPU" : "procesoru"}`}</dd></dl>
      <span class="hint" style="font-size:12px">Všechno změníš později v Nastavení (ozubené kolečko vpravo nahoře), kde jde průvodce pustit znovu.</span>`,
  ][step]();
  const primary = ["Pokračovat", "Pokračovat", st.dl || !S.init.components.some((c) => !c.ready && st.comps[c.id]) ? "Pokračovat" : "Stáhnout a pokračovat", "Otevřít knihovnu"][step];
  $("#screen").innerHTML = `<main class="setup"><div class="setup-col">
    <ol class="wsteps" aria-label="Kroky">${steps}</ol>
    <section class="stack" style="gap:20px">${body}</section>
    <footer class="row setup-foot">
      ${step ? `<button class="btn ghost big" data-act="setup-step" data-step="${step - 1}">Zpět</button>` : ""}<span class="grow"></span>
      ${step === 2 && S.init.components.some((c) => !c.ready) && !st.dl ? '<button class="btn ghost big" data-act="setup-next" data-skip="1">Bez AI, stáhnu později</button>' : ""}
      <button class="btn primary big" data-act="setup-next">${primary}</button></footer></div></main>`;
}

function renderSettings() {
  topbar();
  $("#screen").innerHTML = `<main class="setup"><div class="setup-col">
    <div class="row" style="gap:10px"><button class="icon-btn" data-act="settings-back" aria-label="Zpět">${ICON.back}</button><h1 class="setup-h" style="font-size:22px">Nastavení</h1></div>
    <section class="stack" style="gap:12px"><h2 class="sh">Knihovna</h2>
      <div class="row" style="gap:8px"><span class="input mono" style="flex:1">${esc(S.init.root)}</span><button class="btn" data-act="root">Vybrat…</button></div>
      ${libStatus(S.lib)}</section>
    <section class="stack" style="gap:12px"><h2 class="sh">Lightroom</h2>${catalogHtml()}</section>
    <section class="stack" style="gap:12px"><h2 class="sh">Pojmenování akcí</h2>${namingHtml(S.init.settings.by_year)}</section>
    <section class="stack" style="gap:12px"><h2 class="sh">AI modely</h2>${aiDevice()}${compsHtml()}</section>
    <section class="stack" style="gap:12px"><h2 class="sh">Aktualizace</h2>${updateSettingsHtml()}</section>
    <section class="stack" style="gap:12px"><h2 class="sh">Odinstalace</h2>${uninstallHtml()}</section>
    <div class="row setup-foot"><button class="btn" data-act="setup-again">Spustit průvodce znovu</button></div></div></main>`;
}

function render() {
  ({ library: renderLibrary, import: renderImport, models: renderModels, progress: renderProgress, done: renderDone, review: renderReview, trained: renderTrained, setup: renderSetup, settings: renderSettings })[S.screen]();
  panels();
}

// --- postranní panely: šířka tažením za okraj, sbalení (Ctrl+[ levý, Ctrl+] pravý) ------------

const PANEL = { groups: { w: 220, min: 160, max: 380, left: true, label: "skupiny" },
  inspector: { w: 340, min: 260, max: 720, label: "panel fotky" }, side: { w: 320, min: 280, max: 560, label: "postranní panel" } };
const PANELS = JSON.parse(localStorage.getItem("fotosort.panels") || "{}");  // klíč → { w, closed }
const savePanels = () => localStorage.setItem("fotosort.panels", JSON.stringify(PANELS));
const ICON_PANEL = (left) => svg(`<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M${left ? 9 : 15} 4v16"/>`, 16, 'stroke-width="1.8"');

function panels() {
  for (const el of document.querySelectorAll("[data-panel]:not([data-ready])")) {
    el.dataset.ready = 1;
    const key = el.dataset.panel, d = PANEL[key], p = (PANELS[key] ||= {});
    el.style.width = `${p.w || d.w}px`;
    const h = document.createElement("div");
    h.className = `panel-handle ${d.left ? "left" : "right"}`;
    h.setAttribute("role", "separator"); h.setAttribute("aria-orientation", "vertical"); h.tabIndex = 0;
    h.setAttribute("aria-label", `Šířka: ${d.label}`); h.title = "Táhni pro změnu šířky · dvojklik vrátí výchozí";
    h.innerHTML = `<button class="icon-btn fold" data-act="panel-fold" data-panel-key="${key}" aria-label="Sbalit ${d.label}">${ICON_PANEL(d.left)}</button>`;
    const rail = document.createElement("div");
    rail.className = `panel-rail ${d.left ? "left" : "right"}`;
    rail.innerHTML = `<button class="icon-btn" data-act="panel-fold" data-panel-key="${key}" aria-label="Rozbalit ${d.label}" title="Rozbalit ${d.label}">${ICON_PANEL(d.left)}</button>`;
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
      const move = (m) => setW(w0 + (d.left ? 1 : -1) * (m.clientX - x0));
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
  const closed = !!PANELS[el.dataset.panel]?.closed;
  el.hidden = closed; el._handle.hidden = closed; el._rail.hidden = !closed;
}
function panelFold(key) {
  const el = document.querySelector(`[data-panel="${key}"]`); if (!el) return;
  const p = (PANELS[key] ||= {}); p.closed = !p.closed; savePanels(); panelState(el);
  (p.closed ? el._rail : el._handle).querySelector("button").focus();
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
  if (!S.init.settings.setup_done) startSetup(); else { render(); loadAiInfo(); }
  checkUpdate();
});
