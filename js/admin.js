// Panel de admin (admin.html). Todo lo que se edita aquí se guarda directo en
// Supabase (js/admin-data.js) — ya no se genera código para pegar en data.js.
// Solo cuentas de admin (accounts.is_admin) ven el panel; de todos modos la
// base rechaza cualquier escritura que no venga de un admin.
import { PLAYERS, GAMES, SEASONS, CURRENT_SEASON, PLAYOFFS, SCHEDULE, INJURED, MANAGERS, DATA_READY } from "./data.js";
import { FC_PLAYERS, FC_MATCHES } from "./fc/data.js";
import { currentSeason as fcCurrentSeason } from "./fc/stats.js";
import { initAuth, mountAuthControl, adminSports, configureAuth } from "./auth.js";
import { escapeHtml, isSpotifyTrackUrl } from "./ui.js";
import { saveRow, deleteRow, nextSort, saveSite, reloadSoftbol, reloadFc, listRows } from "./admin-data.js";
import { renderDues, initDues } from "./admin-dues.js";
import { renderFcDues, initFcDues } from "./admin-fc-dues.js";
import { createAccountsSection } from "./admin-accounts.js";
import { siteJsonEditor } from "./admin-json.js";
import { createFcMatchesEditor } from "./admin-fc-matches.js";
import { createFcPlayersEditor } from "./admin-fc-players.js";
import { renderSoftbolHome, renderFcHome } from "./admin-home.js";
import { markNav, setBadge, markClean, isDirty, registerDiscard, enhanceSaveBars } from "./admin-shell.js";
import { snapshotForGame, scheduleItems, standingsItems, gameItems, offerPush, mvpCloseItems, fcMvpCloseItems } from "./admin-push.js";

const clone = (v) => JSON.parse(JSON.stringify(v ?? null));
const normalizeText = (s) => (s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();

// ---- Aviso flotante y acciones que guardan ----
const toastEl = document.getElementById("admin-toast");
let toastTimer = null;
function toast(message, ok = true) {
  toastEl.textContent = message;
  toastEl.classList.toggle("error", !ok);
  toastEl.hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (toastEl.hidden = true), ok ? 2500 : 7000);
}

// Corre `fn` con el botón deshabilitado y avisa si salió bien o no.
async function run(btn, okMessage, fn) {
  if (btn) btn.disabled = true;
  try {
    await fn();
    // Guardado: la sección queda limpia y se repinta con lo de la base.
    if (markClean(btn?.closest?.(".admin-section"))) renderFromData();
    toast(okMessage, true);
  } catch (err) {
    console.error(err);
    toast(err?.message || "No se pudo guardar.", false);
  } finally {
    if (btn) btn.disabled = false;
  }
}

configureAuth({ sport: "softbol", players: PLAYERS });

// ---- Navegación: deporte (Sóftbol / Fútbol) y sus secciones ----
// Cada sección es un link (href="#pagos", "#fc-pagos"...). Las del fútbol
// empiezan con "fc-"; de ahí sale qué deporte está activo.
const SECTIONS = {
  softbol: ["hoy", "juego", "calendario", "alineacion", "jugadores", "pagos", "temporadas", "cuentas", "datos"],
  futbol: ["fc-hoy", "fc-partidos", "fc-calendario", "fc-alineacion", "fc-jugadores", "fc-pagos", "fc-cuentas", "fc-datos"],
};

// Los generadores de alineación se cargan hasta que se abre su sección (el
// del sóftbol trae el motor y las imágenes para compartir).
const lazyTools = {
  alineacion: () => import("./lineup-tool.js"),
  "fc-alineacion": () => import("./admin-fc-lineup.js").then((m) => m.renderFcLineupTool(document.getElementById("fc-lineup-tool"))),
};
function loadTool(id) {
  const load = lazyTools[id];
  if (!load) return;
  delete lazyTools[id];
  load().catch((err) => {
    console.error(err);
    toast("No se pudo cargar el generador de alineación. Recarga la página.", false);
  });
}
const ALL_SECTIONS = [...SECTIONS.softbol, ...SECTIONS.futbol];

// Un admin de un solo deporte (ver supabase/v9.sql) solo ve ese deporte.
// Sin sesión todavía se dejan los dos (el panel está oculto de todos modos).
function allowedSports() {
  const mine = adminSports();
  return mine.length ? mine : ["softbol", "futbol"];
}

function showAdminSection(id) {
  const allowed = allowedSports();
  let validId = ALL_SECTIONS.includes(id) ? id : SECTIONS[allowed[0]][0];
  if (!allowed.some((sport) => SECTIONS[sport].includes(validId))) validId = SECTIONS[allowed[0]][0];
  const sport = SECTIONS.futbol.includes(validId) ? "futbol" : "softbol";
  document.getElementById("admin-sport-tabs").hidden = allowed.length < 2;
  for (const sectionId of ALL_SECTIONS) {
    const section = document.getElementById(`admin-section-${sectionId}`);
    if (section) section.hidden = sectionId !== validId;
  }
  for (const nav of document.querySelectorAll("[data-sport-nav]")) {
    nav.hidden = nav.dataset.sportNav !== sport;
  }
  for (const tab of document.querySelectorAll("#admin-sport-tabs [data-sport]")) {
    tab.classList.toggle("active", tab.dataset.sport === sport);
  }
  for (const tab of document.querySelectorAll("[data-sport-nav] [data-tab]")) {
    tab.classList.toggle("active", tab.dataset.tab === validId);
  }
  for (const tab of document.querySelectorAll("#admin-sport-tabs [data-sport]")) {
    tab.setAttribute("href", `#${SECTIONS[tab.dataset.sport][0]}`);
  }
  markNav(sport, validId);
  if (adminSports().length) loadTool(validId);
}

window.addEventListener("hashchange", () => {
  showAdminSection(location.hash.slice(1));
  // Cada sección empieza arriba (en celular, el contenido de la anterior
  // dejaba la página a media altura).
  window.scrollTo(0, 0);
});
showAdminSection(location.hash.slice(1));

// P, C, 1B, 2B, 3B, SS, LF, CF, RF, DH, UTIL, JC (jugador de cortesía,
// solo batea) y JD (jugador designado, batea y eventualmente entra al campo).
const POSITION_OPTIONS = ["", "P", "C", "1B", "2B", "3B", "SS", "LF", "CF", "RF", "DH", "UTIL", "JC", "JD"];

const BATTING_FIELDS = [
  { key: "playerId", label: "Jugador", type: "player" },
  { key: "order", label: "Orden", type: "number" },
  { key: "position", label: "Pos", full: "Posición", type: "select", options: POSITION_OPTIONS },
  { key: "AB", label: "AB", full: "Turnos al bat", type: "number" },
  { key: "H", label: "H", full: "Hits", type: "number" },
  { key: "2B", label: "2B", full: "Dobles", type: "number", more: true },
  { key: "3B", label: "3B", full: "Triples", type: "number", more: true },
  { key: "HR", label: "HR", full: "Home runs", type: "number", more: true },
  { key: "HRC", label: "HRC", full: "HR Campo", type: "number", more: true },
  { key: "RBI", label: "RBI", full: "Impulsadas", type: "number" },
  { key: "R", label: "R", full: "Carreras", type: "number" },
  { key: "BB", label: "BB", full: "Bases por bolas", type: "number", more: true },
  { key: "SO", label: "SO", full: "Ponches", type: "number", more: true },
  { key: "SB", label: "SB", full: "Bases robadas", type: "number", more: true },
];

// Cómo lo sacaron, más allá del ponche (SO, arriba) — tabla propia porque
// no todo out es al bat: BO/RO pueden pasar sin turno de por medio.
const OUTS_FIELDS = [
  { key: "playerId", label: "Jugador", type: "player" },
  { key: "GO", label: "GO", full: "Out por rodado", type: "number" },
  { key: "FO", label: "FO", full: "Out por elevado", type: "number" },
  { key: "LO", label: "LO", full: "Out por línea", type: "number" },
  { key: "BO", label: "BO", full: "Out en base", type: "number" },
  { key: "RO", label: "RO", full: "Out de regla", type: "number" },
  { key: "SAC", label: "SAC", full: "Out por sacrificio", type: "number" },
];

const PITCHING_FIELDS = [
  { key: "playerId", label: "Jugador", type: "player" },
  { key: "IP", label: "IP", full: "Entradas lanzadas", type: "number", step: "0.1" },
  { key: "H", label: "H", full: "Hits permitidos", type: "number" },
  { key: "R", label: "R", full: "Carreras permitidas", type: "number" },
  { key: "ER", label: "ER", full: "Carreras limpias", type: "number" },
  { key: "BB", label: "BB", full: "Bases por bolas", type: "number" },
  { key: "SO", label: "SO", full: "Ponches", type: "number" },
  { key: "HR", label: "HR", full: "Home runs permitidos", type: "number" },
  { key: "decision", label: "Decisión", type: "select", options: ["", "W", "L", "SV"] },
];

const FIELDING_FIELDS = [
  { key: "playerId", label: "Jugador", type: "player" },
  { key: "PO", label: "PO", full: "Outs realizados", type: "number" },
  { key: "A", label: "A", full: "Asistencias", type: "number" },
  { key: "E", label: "E", full: "Errores", type: "number" },
];

const SUBSTITUTION_FIELDS = [
  { key: "inning", label: "Entrada", type: "number" },
  { key: "type", label: "Tipo", type: "select", options: ["bateo", "campo"] },
  { key: "playerOut", label: "Sale", type: "player" },
  { key: "playerIn", label: "Entra", type: "player" },
  { key: "position", label: "Pos", full: "Solo si es cambio de campo", type: "select", options: POSITION_OPTIONS },
];

// ---- Selector de jugador con búsqueda ----
//
// Cada celda de jugador es un campo de texto: se escribe parte del nombre o
// el número y aparece la lista filtrada (sin importar acentos ni
// mayúsculas). Flechas para moverse, Enter o Tab para elegir (Enter además
// salta a la siguiente casilla de la fila), Esc para cerrar. El id elegido
// vive en un <input type="hidden" data-key>.
//
// La lista es UNA sola, pegada al <body> con position: fixed — dentro de la
// tabla (que tiene scroll horizontal) quedaría recortada.
const playerLabel = (p) => `#${p.number ?? "-"} ${p.name}`;
const inRoster = (p) => !!p.seasons?.includes(CURRENT_SEASON);
// Los del roster de la temporada actual primero; los demás después. Se
// calcula cada vez: PLAYERS cambia al guardar.
const pickerPlayers = () => [...PLAYERS].sort((a, b) => Number(inRoster(b)) - Number(inRoster(a)));
const PICKER_MAX = 8;

function playerCellHtml(key) {
  return `<input type="hidden" data-key="${key}"><input type="text" class="player-search" placeholder="Escribe un nombre…" autocomplete="off" spellcheck="false">`;
}

function matchingPlayers(query) {
  const tokens = normalizeText(query).replace(/#/g, "").split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return pickerPlayers();
  return pickerPlayers().filter((p) => {
    const hay = normalizeText(`${p.number ?? ""} ${p.name}`);
    return tokens.every((t) => hay.split(/\s+/).some((word) => word.startsWith(t)));
  });
}

const pickerList = document.createElement("ul");
pickerList.className = "player-picker-list";
pickerList.hidden = true;
document.body.appendChild(pickerList);
let pickerInput = null;
let pickerMatches = [];
let pickerIndex = 0;

function hiddenFor(input) {
  return input.previousElementSibling;
}

function renderPicker() {
  pickerList.innerHTML = pickerMatches.length
    ? pickerMatches
        .slice(0, PICKER_MAX)
        .map(
          (p, i) =>
            `<li data-id="${p.id}" class="${i === pickerIndex ? "active" : ""}${inRoster(p) ? "" : " not-roster"}">${escapeHtml(playerLabel(p))}</li>`
        )
        .join("")
    : `<li class="empty">Nadie con ese nombre</li>`;
  const r = pickerInput.getBoundingClientRect();
  pickerList.style.left = `${r.left}px`;
  pickerList.style.top = `${r.bottom + 2}px`;
  pickerList.style.minWidth = `${r.width}px`;
  pickerList.hidden = false;
}

function openPicker(input) {
  pickerInput = input;
  pickerMatches = matchingPlayers(input.value === playerLabelById(hiddenFor(input).value) ? "" : input.value);
  pickerIndex = 0;
  renderPicker();
}

function closePicker() {
  pickerList.hidden = true;
  pickerInput = null;
}

function playerLabelById(id) {
  const p = PLAYERS.find((x) => x.id === id);
  return p ? playerLabel(p) : "";
}

function choosePlayer(input, player) {
  hiddenFor(input).value = player?.id ?? "";
  input.value = player ? playerLabel(player) : "";
  closePicker();
}

// Si se sale del campo sin elegir: se queda con el único que coincide, o se
// limpia (para que nunca quede texto que no corresponde a nadie).
function settlePicker(input) {
  const hidden = hiddenFor(input);
  if (input.value.trim() === "") return choosePlayer(input, null);
  if (input.value === playerLabelById(hidden.value)) return;
  const matches = matchingPlayers(input.value);
  choosePlayer(input, matches.length === 1 ? matches[0] : null);
}

document.addEventListener("focusin", (e) => {
  if (e.target.matches?.(".player-search")) {
    e.target.select();
    openPicker(e.target);
  }
});
document.addEventListener("input", (e) => {
  if (!e.target.matches?.(".player-search")) return;
  hiddenFor(e.target).value = "";
  openPicker(e.target);
});
document.addEventListener("focusout", (e) => {
  if (e.target.matches?.(".player-search")) {
    settlePicker(e.target);
    closePicker();
  }
});
document.addEventListener("keydown", (e) => {
  const input = e.target;
  if (!input.matches?.(".player-search") || pickerList.hidden) return;
  const visible = Math.min(pickerMatches.length, PICKER_MAX);
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    e.preventDefault();
    if (!visible) return;
    pickerIndex = (pickerIndex + (e.key === "ArrowDown" ? 1 : -1) + visible) % visible;
    renderPicker();
  } else if (e.key === "Enter" || e.key === "Tab") {
    // Sin haber escrito nada nuevo (campo vacío o con el jugador ya elegido),
    // Tab solo avanza y Enter no cambia la elección.
    const untouched = input.value.trim() === "" || input.value === playerLabelById(hiddenFor(input).value);
    const player = untouched ? PLAYERS.find((p) => p.id === hiddenFor(input).value) : pickerMatches[pickerIndex];
    if (!player || (e.key === "Tab" && untouched)) return;
    choosePlayer(input, player);
    if (e.key === "Enter") {
      e.preventDefault();
      // Salta a la siguiente casilla de la misma fila.
      const cells = [...input.closest("tr").querySelectorAll("input:not([type=hidden]), select")];
      cells[cells.indexOf(input) + 1]?.focus();
    }
  } else if (e.key === "Escape") {
    closePicker();
  }
});
// mousedown (no click): si no, el campo pierde el foco antes y la lista se cierra.
pickerList.addEventListener("mousedown", (e) => {
  e.preventDefault();
  const li = e.target.closest("li[data-id]");
  if (li && pickerInput) choosePlayer(pickerInput, PLAYERS.find((p) => p.id === li.dataset.id));
});
window.addEventListener("scroll", () => pickerInput && renderPicker(), true);

// ---- Tabla editable de filas (bateo, pitcheo, calendario...) ----
// `requires`: la llave que una fila debe tener para contar (default: alguna
// columna de jugador).
//
// En celular cada fila se vuelve una tarjeta (ver "Tablas como tarjetas" en
// css/admin.css): cada celda con su nombre (data-label), los números con
// botones − / + y, en las tablas largas (bateo), las columnas `more` se
// esconden tras "Más stats".
const hasMore = (fields) => fields.some((f) => f.more);

function stepValue(input, dir) {
  const step = Number(input.step) || 1;
  let v = Number(input.value || 0);
  if (step === 0.1) {
    // Entradas lanzadas: .1 y .2 son outs; después de .2 sigue la entrada.
    const outs = Math.max(0, Math.floor(v) * 3 + Math.round((v % 1) * 10) + dir);
    v = Math.floor(outs / 3) + (outs % 3) / 10;
    input.value = v.toFixed(1).replace(/\.0$/, "");
  } else {
    input.value = String(Math.max(0, v + dir * step));
  }
  input.dispatchEvent(new Event("input", { bubbles: true }));
}

function createRowsEditor(container, fields, { requires } = {}) {
  const wrap = document.createElement("div");
  wrap.className = "rows-table-wrap";
  const table = document.createElement("table");
  table.className = "rows-table rows-table--cards";
  table.innerHTML = `<thead><tr>${fields
    .map((f) => `<th><span class="th-abbr">${f.label}</span>${f.full ? `<span class="th-full">${f.full}</span>` : ""}</th>`)
    .join("")}<th></th></tr></thead>`;
  const tbody = document.createElement("tbody");
  table.appendChild(tbody);
  wrap.appendChild(table);
  container.appendChild(wrap);

  // Llaves que la fila ya traía y que la tabla no muestra (p. ej. el id de
  // un juego del calendario): se conservan al guardar.
  const extras = new WeakMap();
  const counts = (values) => (requires ? !!values[requires] : fields.some((f) => f.type === "player" && values[f.key]));

  function addRow(values = {}) {
    const tr = document.createElement("tr");
    tr.innerHTML =
      fields
        .map((f) => {
          const cell = `class="cell-${f.type}${f.more ? " cell-more" : ""}" data-label="${escapeHtml(f.full ?? f.label)}"`;
          if (f.type === "player") {
            return `<td ${cell}>${playerCellHtml(f.key)}</td>`;
          }
          if (f.type === "select") {
            const opts = f.options.map((o) => `<option value="${o}">${o || "—"}</option>`).join("");
            return `<td ${cell}><select data-key="${f.key}">${opts}</select></td>`;
          }
          if (f.type === "number") {
            return `<td ${cell}><span class="stepper"><button type="button" class="step-btn" data-dir="-1" tabindex="-1" aria-label="Menos ${escapeHtml(f.full ?? f.label)}">−</button><input data-key="${f.key}" type="number" min="0" inputmode="decimal" step="${f.step ?? "1"}" /><button type="button" class="step-btn" data-dir="1" tabindex="-1" aria-label="Más ${escapeHtml(f.full ?? f.label)}">+</button></span></td>`;
          }
          return `<td ${cell}><input data-key="${f.key}" type="${f.type}" /></td>`;
        })
        .join("") +
      (hasMore(fields) ? `<td class="cell-more-toggle"><button type="button" class="more-stats-btn" data-no-dirty>Más stats</button></td>` : "") +
      `<td class="cell-remove"><button type="button" class="remove-row-btn" title="Quitar"><i class="fa-solid fa-xmark"></i></button></td>`;
    tr.querySelector(".remove-row-btn").addEventListener("click", () => tr.remove());
    tbody.appendChild(tr);
    for (const f of fields) {
      if (values[f.key] === undefined || values[f.key] === null) continue;
      const el = tr.querySelector(`[data-key="${f.key}"]`);
      el.value = values[f.key];
      if (f.type === "player") el.nextElementSibling.value = playerLabelById(values[f.key]);
    }
    const extra = Object.fromEntries(Object.entries(values).filter(([k]) => !fields.some((f) => f.key === k)));
    extras.set(tr, extra);
    // Si ya trae algo en las columnas de "Más stats", se ven de una vez.
    if (fields.some((f) => f.more && Number(values[f.key]) > 0)) {
      tr.classList.add("show-more");
      tr.querySelector(".more-stats-btn").textContent = "Menos stats";
    }
    return tr;
  }

  tbody.addEventListener("click", (e) => {
    const stepBtn = e.target.closest(".step-btn");
    if (stepBtn) return stepValue(stepBtn.parentElement.querySelector("input"), Number(stepBtn.dataset.dir));
    const moreBtn = e.target.closest(".more-stats-btn");
    if (moreBtn) {
      const tr = moreBtn.closest("tr");
      tr.classList.toggle("show-more");
      moreBtn.textContent = tr.classList.contains("show-more") ? "Menos stats" : "Más stats";
    }
  });

  // Ids de jugador ya capturados en esta tabla (primera columna de jugador).
  function playerIds() {
    const key = fields.find((f) => f.type === "player").key;
    return [...tbody.querySelectorAll(`[data-key="${key}"]`)].map((el) => el.value).filter(Boolean);
  }

  // Quita las filas que no cuentan (sin jugador elegido).
  function removeEmptyRows() {
    for (const row of [...tbody.querySelectorAll("tr")]) {
      const values = Object.fromEntries(fields.map((f) => [f.key, row.querySelector(`[data-key="${f.key}"]`).value]));
      if (!counts(values)) row.remove();
    }
  }

  // Valores crudos (texto) de cada fila que cuenta, más `_extra`.
  function getRows() {
    return [...tbody.querySelectorAll("tr")]
      .map((row) => {
        const values = {};
        for (const f of fields) values[f.key] = row.querySelector(`[data-key="${f.key}"]`).value;
        values._extra = extras.get(row) ?? {};
        return values;
      })
      .filter(counts);
  }

  function clearRows() {
    tbody.innerHTML = "";
  }

  return { addRow, getRows, clearRows, playerIds, removeEmptyRows };
}

// Una fila de la tabla → el objeto que se guarda (números como números).
function rowToObject(fields, values) {
  const obj = { ...(values._extra ?? {}) };
  for (const f of fields) {
    obj[f.key] = f.type === "number" ? Number(values[f.key] || 0) : (values[f.key] ?? "");
  }
  return obj;
}

// =====================================================================
// Juegos
// =====================================================================
const battingEditor = createRowsEditor(document.getElementById("batting-rows"), BATTING_FIELDS);
const pitchingEditor = createRowsEditor(document.getElementById("pitching-rows"), PITCHING_FIELDS);
const fieldingEditor = createRowsEditor(document.getElementById("fielding-rows"), FIELDING_FIELDS);
const outsEditor = createRowsEditor(document.getElementById("outs-rows"), OUTS_FIELDS);
const substitutionsEditor = createRowsEditor(document.getElementById("substitutions-rows"), SUBSTITUTION_FIELDS);

const LINE_EDITORS = [
  ["batting", battingEditor, BATTING_FIELDS],
  ["pitching", pitchingEditor, PITCHING_FIELDS],
  ["fielding", fieldingEditor, FIELDING_FIELDS],
  ["outs", outsEditor, OUTS_FIELDS],
  ["substitutions", substitutionsEditor, SUBSTITUTION_FIELDS],
];

for (const btn of document.querySelectorAll(".add-row-btn[data-section]")) {
  if (btn.classList.contains("copy-batting-btn")) continue;
  const editor = Object.fromEntries(LINE_EDITORS.map(([k, ed]) => [k, ed]))[btn.dataset.section];
  btn.addEventListener("click", () => {
    const tr = editor.addRow();
    tr.querySelector(".player-search, input, select")?.focus();
  });
}

// "Copiar jugadores del bateo": llena Fildeo/Outs con los mismos jugadores
// del line-up (en su orden) para no elegirlos otra vez uno por uno. Solo
// agrega a quien falte, y quita antes las filas vacías. En Fildeo no entra
// el JC (solo batea) y sí entran los pitchers de la tabla de Pitcheo.
for (const btn of document.querySelectorAll(".copy-batting-btn")) {
  btn.addEventListener("click", () => {
    const target = { fielding: fieldingEditor, outs: outsEditor }[btn.dataset.section];
    const batting = battingEditor.getRows();
    let ids = batting.filter((r) => btn.dataset.section !== "fielding" || r.position !== "JC").map((r) => r.playerId);
    if (btn.dataset.section === "fielding") ids = [...ids, ...pitchingEditor.getRows().map((r) => r.playerId)];
    target.removeEmptyRows();
    const already = new Set(target.playerIds());
    for (const id of ids) {
      if (already.has(id)) continue;
      already.add(id);
      target.addRow({ playerId: id });
    }
    if (already.size === 0) target.addRow();
  });
}

const gameForm = document.getElementById("game-form");
const gameField = (name) => gameForm.querySelector(`[name="${name}"]`);
const gameSelect = document.getElementById("game-select");
const mvpSelect = document.getElementById("game-mvp");
const saveGameBtn = document.getElementById("save-game-btn");
const deleteGameBtn = document.getElementById("delete-game-btn");

const scoreKnownSelect = document.getElementById("score-known");
const scoreFields = document.getElementById("score-fields");
const resultField = document.getElementById("result-field");
function syncScoreFields() {
  const known = scoreKnownSelect.value === "yes";
  scoreFields.hidden = !known;
  resultField.hidden = known;
}
scoreKnownSelect.addEventListener("change", syncScoreFields);

// Un juego de playoffs vive dentro de PLAYOFFS (temporada → ronda → juegos)
// y no lleva `season` propio: lo hereda de la entrada. El campo Temporada se
// queda visible en los dos casos (en playoffs dice a qué temporada va).
const isPlayoffToggle = document.getElementById("is-playoff-toggle");
const playoffFields = document.getElementById("playoff-fields");
isPlayoffToggle.addEventListener("change", () => {
  playoffFields.hidden = !isPlayoffToggle.checked;
});

// Juegos de playoffs con su ubicación (temporada y ronda).
function playoffGames() {
  return PLAYOFFS.flatMap((entry) =>
    (entry.rounds ?? []).flatMap((round) =>
      (round.games ?? []).map((game) => ({ game, season: entry.season, roundName: round.name, isFinal: !!round.isFinal }))
    )
  );
}

function findGame(id) {
  const regular = GAMES.find((g) => g.id === id);
  if (regular) return { game: regular, playoff: null };
  const p = playoffGames().find((x) => x.game.id === id);
  return p ? { game: p.game, playoff: p } : null;
}

function allGameIds() {
  return [...GAMES.map((g) => g.id), ...playoffGames().map((p) => p.game.id)];
}

// El siguiente ID sale del número MÁS ALTO que ya existe (regulares y
// playoffs comparten la secuencia), no de cuántos juegos hay.
function nextGameId() {
  const numeros = allGameIds().map((id) => Number(String(id).replace(/^g/, ""))).filter(Number.isFinite);
  const max = numeros.length > 0 ? Math.max(...numeros) : 0;
  return `g${max + 1}`;
}

// Lista de juegos para editar: por temporada (la más reciente arriba) y,
// dentro, del más reciente al más viejo.
function fillGameSelect() {
  const keep = gameSelect.value;
  const items = [
    ...GAMES.map((g) => ({ g, season: g.season, label: `${g.date} vs ${g.opponent}` })),
    ...playoffGames().map((p) => ({ g: p.game, season: p.season, label: `${p.game.date} vs ${p.game.opponent} · ${p.roundName}` })),
  ];
  const seasons = [...new Set(items.map((i) => i.season))].sort((a, b) => b - a);
  gameSelect.innerHTML =
    `<option value="">— Nuevo juego —</option>` +
    seasons
      .map((s) => {
        const opts = items
          .filter((i) => i.season === s)
          .sort((a, b) => String(b.g.date).localeCompare(String(a.g.date)))
          .map((i) => `<option value="${escapeHtml(i.g.id)}">${escapeHtml(i.label)}</option>`)
          .join("");
        return `<optgroup label="Temporada ${s}">${opts}</optgroup>`;
      })
      .join("");
  gameSelect.value = findGame(keep) ? keep : "";
}

function fillMvpSelect() {
  const keep = mvpSelect.value;
  mvpSelect.innerHTML =
    `<option value="">— Por votación —</option>` +
    pickerPlayers()
      .map((p) => `<option value="${p.id}">${escapeHtml(playerLabel(p))}</option>`)
      .join("");
  mvpSelect.value = keep;
}

// Qué se está editando: null (juego nuevo) o { id, playoff: bool, original }.
let editingGame = null;

function setLines(game) {
  for (const [key, editor] of LINE_EDITORS) {
    editor.clearRows();
    for (const line of game?.[key] ?? []) editor.addRow(line);
    if (!(game?.[key] ?? []).length) editor.addRow();
  }
}

function resetGameForm() {
  editingGame = null;
  gameField("id").value = nextGameId();
  isPlayoffToggle.checked = false;
  playoffFields.hidden = true;
  gameField("season").value = CURRENT_SEASON;
  gameField("roundName").value = "";
  gameField("isFinal").checked = false;
  // Fecha/hora/rival: el siguiente del calendario, si hay.
  const next = [...SCHEDULE].sort((a, b) => String(a.date).localeCompare(String(b.date)))[0];
  gameField("date").value = next?.date ?? "";
  gameField("time").value = next?.time ?? "";
  gameField("opponent").value = next?.opponent ?? "";
  gameField("weCloseBatting").value = "unknown";
  scoreKnownSelect.value = "yes";
  syncScoreFields();
  gameField("scoreUs").value = "";
  gameField("scoreThem").value = "";
  gameField("replayUrl").value = "";
  gameField("vlogUrl").value = "";
  mvpSelect.value = "";
  deleteGameBtn.hidden = true;
  setLines(null);
  openSteps();
}

function loadGameIntoForm({ game, playoff }) {
  editingGame = { id: game.id, playoff: !!playoff, original: clone(game) };
  gameField("id").value = game.id;
  isPlayoffToggle.checked = !!playoff;
  playoffFields.hidden = !playoff;
  gameField("season").value = playoff ? playoff.season : (game.season ?? CURRENT_SEASON);
  gameField("roundName").value = playoff?.roundName ?? "";
  gameField("isFinal").checked = !!playoff?.isFinal;
  gameField("date").value = game.date ?? "";
  gameField("time").value = game.time ?? "";
  gameField("opponent").value = game.opponent ?? "";
  gameField("weCloseBatting").value = game.weCloseBatting === true ? "true" : game.weCloseBatting === false ? "false" : "unknown";
  const known = game.scoreUs != null && game.scoreThem != null;
  scoreKnownSelect.value = known ? "yes" : "no";
  syncScoreFields();
  gameField("scoreUs").value = known ? game.scoreUs : "";
  gameField("scoreThem").value = known ? game.scoreThem : "";
  gameField("result").value = game.result ?? "W";
  gameField("replayUrl").value = game.replayUrl ?? "";
  gameField("vlogUrl").value = game.vlogUrl ?? "";
  mvpSelect.value = game.mvp ?? "";
  deleteGameBtn.hidden = false;
  setLines(game);
  openSteps();
}

gameSelect.addEventListener("change", () => {
  const found = findGame(gameSelect.value);
  if (found) loadGameIntoForm(found);
  else resetGameForm();
});

// El juego tal como se guarda. Parte del original (si se edita) para no
// perder llaves que el formulario no muestra.
function buildGame() {
  const isPlayoff = isPlayoffToggle.checked;
  const game = editingGame ? clone(editingGame.original) : {};
  const id = gameField("id").value.trim();
  const date = gameField("date").value;
  const opponent = gameField("opponent").value.trim();
  if (!/^[A-Za-z0-9_-]+$/.test(id)) throw new Error("El ID solo puede llevar letras, números, - y _ (sin espacios).");
  if (!date) throw new Error("Falta la fecha.");
  if (!opponent) throw new Error("Falta el rival.");
  if (isPlayoff && !gameField("roundName").value.trim()) throw new Error("Falta el nombre de la ronda.");

  game.id = id;
  if (isPlayoff) delete game.season;
  else game.season = Number(gameField("season").value) || CURRENT_SEASON;
  game.date = date;
  const time = gameField("time").value;
  if (time) game.time = time;
  else delete game.time;
  game.opponent = opponent;
  const close = gameField("weCloseBatting").value;
  game.weCloseBatting = close === "unknown" ? null : close === "true";
  if (scoreKnownSelect.value === "yes") {
    game.scoreUs = Number(gameField("scoreUs").value || 0);
    game.scoreThem = Number(gameField("scoreThem").value || 0);
    delete game.result;
  } else {
    game.result = gameField("result").value;
    game.scoreUs = null;
    game.scoreThem = null;
  }
  for (const [key, editor, fields] of LINE_EDITORS) {
    game[key] = editor.getRows().map((row) => rowToObject(fields, row));
  }
  for (const key of ["replayUrl", "vlogUrl"]) {
    const v = gameField(key).value.trim();
    if (v) game[key] = v;
    else delete game[key];
  }
  if (mvpSelect.value) game.mvp = mvpSelect.value;
  else delete game.mvp;
  return game;
}

// Quita un juego de PLAYOFFS (y la ronda/temporada si quedan vacías).
function removeFromPlayoffs(playoffs, id) {
  for (const entry of playoffs) {
    for (const round of entry.rounds ?? []) round.games = (round.games ?? []).filter((g) => g.id !== id);
    entry.rounds = (entry.rounds ?? []).filter((r) => r.games.length > 0);
  }
  return playoffs.filter((e) => e.rounds.length > 0);
}

function insertIntoPlayoffs(playoffs, season, roundName, isFinal, game) {
  let entry = playoffs.find((e) => e.season === season);
  if (!entry) {
    entry = { season, rounds: [] };
    playoffs.push(entry);
    playoffs.sort((a, b) => a.season - b.season);
  }
  // Sin distinguir mayúsculas ni acentos: "CUARTOS DE FINAL" y "Cuartos de
  // Final" son la misma ronda.
  let round = entry.rounds.find((r) => normalizeText(r.name) === normalizeText(roundName));
  if (!round) {
    round = { name: roundName, opponent: game.opponent, isFinal, games: [] };
    entry.rounds.push(round);
  }
  round.isFinal = isFinal;
  round.games = [...(round.games ?? []).filter((g) => g.id !== game.id), game].sort((a, b) =>
    String(a.date).localeCompare(String(b.date))
  );
  return playoffs;
}

saveGameBtn.addEventListener("click", () => {
  // Avisos para confirmar al terminar (ver js/admin-push.js).
  let pushItems = null;
  run(saveGameBtn, "Juego guardado", async () => {
    const game = buildGame();
    const isPlayoff = isPlayoffToggle.checked;
    const before = editingGame;
    const snap = snapshotForGame();
    if ((!before || before.id !== game.id) && allGameIds().includes(game.id)) {
      throw new Error(`Ya existe un juego con el ID "${game.id}".`);
    }

    let playoffs = clone(PLAYOFFS) ?? [];
    let playoffsChanged = false;
    if (before?.playoff) {
      playoffs = removeFromPlayoffs(playoffs, before.id);
      playoffsChanged = true;
    }
    if (isPlayoff) {
      playoffs = insertIntoPlayoffs(
        playoffs,
        Number(gameField("season").value) || CURRENT_SEASON,
        gameField("roundName").value.trim(),
        gameField("isFinal").checked,
        game
      );
      playoffsChanged = true;
    } else {
      await saveRow("games", game.id, game);
    }
    if (playoffsChanged) await saveSite("PLAYOFFS", playoffs);
    if (before && !before.playoff && (isPlayoff || before.id !== game.id)) await deleteRow("games", before.id);

    // Un juego nuevo ya jugado sale del calendario (mismo día).
    const played = game.scoreUs != null || game.result;
    if (!before && played && SCHEDULE.some((s) => s.date === game.date)) {
      await saveSite("SCHEDULE", SCHEDULE.filter((s) => s.date !== game.date));
    }

    await reloadSoftbol();
    gameSelect.value = game.id;
    const found = findGame(game.id);
    if (found) loadGameIntoForm(found);
    try {
      pushItems = await gameItems(before?.original ?? null, found?.game ?? game, snap);
    } catch (err) {
      console.error("Avisos del juego", err);
    }
  }).then(() => offerPush(pushItems, toast));
});

deleteGameBtn.addEventListener("click", () => {
  const before = editingGame;
  if (!before) return;
  const g = before.original;
  if (!confirm(`¿Borrar el juego ${g.id} (${g.date} vs ${g.opponent})? Se guarda una copia en el historial de la base.`)) return;
  run(deleteGameBtn, "Juego borrado", async () => {
    if (before.playoff) await saveSite("PLAYOFFS", removeFromPlayoffs(clone(PLAYOFFS), before.id));
    else await deleteRow("games", before.id);
    await reloadSoftbol();
    gameSelect.value = "";
    resetGameForm();
  });
});

// ---- Pasos del juego ----
// Cada paso (Datos y marcador, Bateo, Pitcheo, Fildeo y outs, Cambios) es un
// <details> con su resumen a la derecha y palomita cuando ya tiene datos.
// Al cargar un juego se abre el primer paso que falta.
const gameSection = document.getElementById("admin-section-juego");
const steps = Object.fromEntries([...gameSection.querySelectorAll(".admin-step")].map((d) => [d.dataset.step, d]));
const count = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const shortDate = (iso) => (iso ? new Date(`${iso}T12:00:00`).toLocaleDateString("es-MX", { day: "numeric", month: "short" }) : "");

function stepInfo() {
  const date = gameField("date").value;
  const opponent = gameField("opponent").value.trim();
  const us = gameField("scoreUs").value;
  const them = gameField("scoreThem").value;
  const score =
    scoreKnownSelect.value === "yes" ? (us !== "" && them !== "" ? `${us}–${them}` : "") : { W: "Victoria", L: "Derrota", T: "Empate" }[gameField("result").value];
  const bat = battingEditor.getRows().length;
  const pit = pitchingEditor.getRows().length;
  const fld = fieldingEditor.getRows().length;
  const outs = outsEditor.getRows().length;
  const subs = substitutionsEditor.getRows().length;
  return {
    datos: { done: !!(date && opponent), sum: [shortDate(date), opponent && `vs ${opponent}`, score].filter(Boolean).join(" · ") || "Falta fecha y rival" },
    batting: { done: bat > 0, sum: bat ? count(bat, "jugador", "jugadores") : "Sin capturar" },
    pitching: { done: pit > 0, sum: pit ? count(pit, "pitcher", "pitchers") : "Sin capturar" },
    fielding: { done: fld > 0, sum: [fld && `${fld} en fildeo`, outs && count(outs, "out", "outs")].filter(Boolean).join(" · ") || "Sin capturar" },
    substitutions: { done: subs > 0, sum: subs ? count(subs, "cambio", "cambios") : "Sin cambios" },
  };
}

function updateSteps() {
  for (const [key, info] of Object.entries(stepInfo())) {
    steps[key].classList.toggle("is-done", info.done);
    steps[key].querySelector("[data-step-sum]").textContent = info.sum;
  }
}

let stepsFrame = 0;
const scheduleSteps = () => {
  cancelAnimationFrame(stepsFrame);
  stepsFrame = requestAnimationFrame(updateSteps);
};
for (const type of ["input", "change", "click", "focusout"]) gameSection.addEventListener(type, scheduleSteps);

function openSteps() {
  const info = stepInfo();
  const first = ["datos", "batting", "pitching", "fielding"].find((k) => !info[k].done);
  for (const [key, d] of Object.entries(steps)) d.open = key === first;
  updateSteps();
}

// =====================================================================
// Jugadores
// =====================================================================
const playerForm = document.getElementById("player-form");
const playerField = (name) => playerForm.querySelector(`[name="${name}"]`);
const playerSelect = document.getElementById("player-select");
const playerSeasonsEl = document.getElementById("player-seasons");
const savePlayerBtn = document.getElementById("save-player-btn");

const seasonChecks = (mine) =>
  SEASONS.map((_s, i) => {
    const n = i + 1;
    return `<label class="season-check"><input type="checkbox" data-season="${n}" ${mine.has(n) ? "checked" : ""}>${n}</label>`;
  }).join("");

function fillPlayerSelect() {
  const keep = playerSelect.value;
  const roster = pickerPlayers().filter(inRoster);
  const others = pickerPlayers().filter((p) => !inRoster(p));
  const opts = (list) => list.map((p) => `<option value="${p.id}">${escapeHtml(playerLabel(p))}</option>`).join("");
  playerSelect.innerHTML =
    `<option value="">— Nuevo jugador —</option>` +
    `<optgroup label="Roster actual">${opts(roster)}</optgroup>` +
    (others.length ? `<optgroup label="Otros">${opts(others)}</optgroup>` : "");
  playerSelect.value = PLAYERS.some((p) => p.id === keep) ? keep : "";
}

function nextPlayerId() {
  const nums = PLAYERS.map((p) => Number(String(p.id).replace(/^p/, ""))).filter(Number.isFinite);
  return `p${(nums.length ? Math.max(...nums) : 0) + 1}`;
}

function fillPlayerForm() {
  const p = PLAYERS.find((x) => x.id === playerSelect.value);
  playerField("id").value = p?.id ?? nextPlayerId();
  playerField("id").readOnly = !!p;
  playerField("number").value = p?.number ?? "";
  playerField("name").value = p?.name ?? "";
  playerField("position").value = p?.position ?? "";
  playerField("photo").value = p?.photo ?? "";
  playerField("walkupTitle").value = p?.walkup?.title ?? "";
  playerField("walkupArtist").value = p?.walkup?.artist ?? "";
  playerField("walkupUrl").value = p?.walkup?.url ?? "";
  playerField("injured").checked = !!p && INJURED.includes(p.id);
  playerField("manager").checked = !!p && MANAGERS.includes(p.id);
  playerSeasonsEl.innerHTML = seasonChecks(new Set(p ? (p.seasons ?? []) : [CURRENT_SEASON]));
}

playerSelect.addEventListener("change", fillPlayerForm);

// "00" (con cero adelante) se queda como texto; los demás números, número.
function parseNumber(raw) {
  const s = String(raw ?? "").trim();
  if (s === "") return null;
  if (/^0\d+$/.test(s)) return s;
  if (/^\d+$/.test(s)) return Number(s);
  return s;
}

savePlayerBtn.addEventListener("click", () =>
  run(savePlayerBtn, "Jugador guardado", async () => {
    const original = PLAYERS.find((x) => x.id === playerSelect.value);
    const id = playerField("id").value.trim();
    const name = playerField("name").value.trim();
    if (!/^[A-Za-z0-9_-]+$/.test(id)) throw new Error("El ID solo puede llevar letras, números, - y _ (sin espacios).");
    if (!name) throw new Error("Falta el nombre.");
    if (!original && PLAYERS.some((p) => p.id === id)) throw new Error(`Ya existe un jugador con el ID "${id}".`);

    const player = original ? clone(original) : {};
    player.number = parseNumber(playerField("number").value);
    player.name = name;
    player.position = playerField("position").value.trim().toUpperCase();
    const photo = playerField("photo").value.trim();
    if (photo) player.photo = photo;
    else delete player.photo;
    const title = playerField("walkupTitle").value.trim();
    if (title) {
      player.walkup = { title };
      const artist = playerField("walkupArtist").value.trim();
      const url = playerField("walkupUrl").value.trim();
      if (artist) player.walkup.artist = artist;
      if (url && !isSpotifyTrackUrl(url)) throw new Error("El link de la canción tiene que ser de una canción de Spotify (open.spotify.com/track/…).");
      if (url) player.walkup.url = url;
    } else {
      delete player.walkup;
    }
    player.seasons = [...playerSeasonsEl.querySelectorAll("input:checked")].map((cb) => Number(cb.dataset.season));

    await saveRow("players", id, player, original ? {} : { sort: await nextSort("players") });

    const toggleIn = (list, on) => (on ? [...new Set([...list, id])] : list.filter((x) => x !== id));
    const injured = toggleIn(INJURED, playerField("injured").checked);
    const managers = toggleIn(MANAGERS, playerField("manager").checked);
    if (injured.length !== INJURED.length) await saveSite("INJURED", injured);
    if (managers.length !== MANAGERS.length) await saveSite("MANAGERS", managers);

    await reloadSoftbol();
    playerSelect.value = id;
    fillPlayerForm();
  })
);

// =====================================================================
// Temporadas por jugador
// =====================================================================
// Cada casilla es una temporada real (pueden quedar huecos: alguien se pudo
// haber ausentado una temporada y regresado). Se guardan solo los que
// cambiaron.
const seasonsList = document.getElementById("seasons-admin-list");
const saveSeasonsBtn = document.getElementById("save-seasons-btn");

function renderSeasonsList() {
  seasonsList.innerHTML = PLAYERS.map(
    (player) => `
    <div class="seasons-admin-row" data-player="${player.id}">
      <span class="seasons-admin-name">#${escapeHtml(String(player.number ?? "-"))} ${escapeHtml(player.name)}</span>
      <div class="seasons-admin-checks">${seasonChecks(new Set(player.seasons ?? []))}</div>
    </div>`
  ).join("");
}

const sameSeasons = (a = [], b = []) => a.length === b.length && a.every((v, i) => v === b[i]);

saveSeasonsBtn.addEventListener("click", () =>
  run(saveSeasonsBtn, "Temporadas guardadas", async () => {
    let changed = 0;
    for (const row of seasonsList.querySelectorAll(".seasons-admin-row")) {
      const player = PLAYERS.find((p) => p.id === row.dataset.player);
      const seasons = [...row.querySelectorAll("input:checked")].map((cb) => Number(cb.dataset.season));
      if (!player || sameSeasons(seasons, player.seasons)) continue;
      await saveRow("players", player.id, { ...clone(player), seasons });
      changed++;
    }
    if (!changed) throw new Error("No hay cambios que guardar.");
    await reloadSoftbol();
  })
);

// =====================================================================
// Calendario (próximos juegos)
// =====================================================================
const SCHEDULE_FIELDS = [
  { key: "date", label: "Fecha", type: "date" },
  { key: "time", label: "Hora", full: "Opcional", type: "time" },
  { key: "opponent", label: "Rival", type: "text" },
];
const scheduleEditor = createRowsEditor(document.getElementById("schedule-rows"), SCHEDULE_FIELDS, { requires: "date" });
const saveScheduleBtn = document.getElementById("save-schedule-btn");

function renderSchedule() {
  scheduleEditor.clearRows();
  for (const s of SCHEDULE) scheduleEditor.addRow(s);
  if (!SCHEDULE.length) scheduleEditor.addRow();
}

document.getElementById("add-schedule-btn").addEventListener("click", () => {
  scheduleEditor.addRow().querySelector("input")?.focus();
});

saveScheduleBtn.addEventListener("click", () => {
  let pushItems = null;
  run(saveScheduleBtn, "Calendario guardado", async () => {
    const before = clone(SCHEDULE) ?? [];
    const rows = scheduleEditor.getRows();
    let max = Math.max(0, ...SCHEDULE.map((s) => Number(String(s.id).replace(/^s/, ""))).filter(Number.isFinite));
    const schedule = rows
      .map((r) => {
        const item = { id: r._extra?.id ?? `s${++max}`, date: r.date };
        if (r.time) item.time = r.time;
        item.opponent = r.opponent.trim() || "Por definir";
        return item;
      })
      .sort((a, b) => `${a.date} ${a.time ?? ""}`.localeCompare(`${b.date} ${b.time ?? ""}`));
    await saveSite("SCHEDULE", schedule);
    await reloadSoftbol();
    pushItems = scheduleItems(before, schedule);
  }).then(() => offerPush(pushItems, toast));
});

// =====================================================================
// Cuentas (una lista por deporte, ver js/admin-accounts.js)
// =====================================================================
const softbolAccounts = createAccountsSection({
  listEl: document.getElementById("accounts-admin-list"),
  sport: "softbol",
  field: "player_id",
  players: () => PLAYERS,
  run,
  onRender: (n) => setAccountsPending("softbol", n),
});
const fcAccounts = createAccountsSection({
  listEl: document.getElementById("fc-accounts-admin-list"),
  sport: "futbol",
  field: "fc_player_id",
  players: () => FC_PLAYERS,
  run,
  onRender: (n) => setAccountsPending("futbol", n),
});

// =====================================================================
// Fútbol y Datos (editores JSON, ver js/admin-json.js)
// =====================================================================
// Jugadores: formulario propio (js/admin-fc-players.js).
const fcPlayersEditor = createFcPlayersEditor(document.getElementById("fc-players-editor"), { run });

// Partidos: formulario propio (js/admin-fc-matches.js).
const fcMatchesEditor = createFcMatchesEditor(document.getElementById("fc-matches-editor"), { run });

// ---- Calendario de fútbol ----
// Los próximos partidos son los de fc_matches sin marcador: aquí se agregan,
// se cambian (fecha, hora, rival, cancha, jornada) o se quitan, todos de una
// vez. Lo demás de cada partido (temporada, liguilla, video...) se conserva.
const FC_SCHEDULE_FIELDS = [
  { key: "date", label: "Fecha", type: "date" },
  { key: "time", label: "Hora", full: "Opcional", type: "time" },
  { key: "opponent", label: "Rival", type: "text" },
  { key: "venue", label: "Cancha", full: "Opcional", type: "text" },
  { key: "matchday", label: "Jornada", full: "Opcional", type: "number" },
];
const fcScheduleEditor = createRowsEditor(document.getElementById("fc-schedule-rows"), FC_SCHEDULE_FIELDS, { requires: "date" });
const saveFcScheduleBtn = document.getElementById("save-fc-schedule-btn");
const fcUnplayed = () =>
  FC_MATCHES.filter((m) => m.goalsFor == null || m.goalsAgainst == null).sort((a, b) =>
    `${a.date ?? ""} ${a.time ?? ""}`.localeCompare(`${b.date ?? ""} ${b.time ?? ""}`)
  );

function renderFcSchedule() {
  fcScheduleEditor.clearRows();
  const upcoming = fcUnplayed();
  for (const m of upcoming) fcScheduleEditor.addRow(m);
  if (!upcoming.length) fcScheduleEditor.addRow();
}

document.getElementById("add-fc-schedule-btn").addEventListener("click", () => {
  fcScheduleEditor.addRow().querySelector("input")?.focus();
});

saveFcScheduleBtn.addEventListener("click", () =>
  run(saveFcScheduleBtn, "Calendario guardado", async () => {
    const before = fcUnplayed();
    const rows = fcScheduleEditor.getRows();
    const keep = new Set(rows.map((r) => r._extra?.id).filter(Boolean));
    const removed = before.filter((m) => !keep.has(m.id));
    if (
      removed.length &&
      !confirm(`Se quitará${removed.length === 1 ? "" : "n"} del calendario: ${removed.map((m) => `${m.date} vs ${m.opponent || "?"}`).join(", ")}. ¿Continuar?`)
    ) {
      throw new Error("No se guardó nada.");
    }
    const prefix = FC_MATCHES[0]?.id.match(/^\D+/)?.[0] ?? "m";
    let max = Math.max(0, ...FC_MATCHES.map((m) => Number(String(m.id).replace(/^\D+/, ""))).filter(Number.isFinite));
    let sort = null;
    for (const r of rows) {
      const { id: oldId, ...old } = r._extra ?? {};
      const data = {
        ...old,
        date: r.date,
        time: r.time,
        opponent: r.opponent.trim() || "Por definir",
        venue: r.venue.trim(),
        matchday: r.matchday === "" ? null : Number(r.matchday),
        goalsFor: null,
        goalsAgainst: null,
      };
      data.season ??= fcCurrentSeason();
      data.goals ??= [];
      data.cards ??= [];
      data.lineup ??= [];
      const changed = !oldId || ["date", "time", "opponent", "venue", "matchday"].some((k) => (old[k] ?? "") !== (data[k] ?? ""));
      if (!changed) continue;
      if (!oldId) sort = sort == null ? await nextSort("fc_matches") : sort + 1;
      await saveRow("fc_matches", oldId ?? `${prefix}${++max}`, data, oldId ? {} : { sort });
    }
    for (const m of removed) await deleteRow("fc_matches", m.id);
    await reloadFc();
    await fcMatchesEditor.load();
  })
);

const isFcKey = (key) => key.startsWith("FC_");
const siteEditor = siteJsonEditor(document.getElementById("site-data-editor"), {
  filter: (key) => !isFcKey(key),
  reload: reloadSoftbol,
  run,
  // El standing se edita aquí (llave STANDINGS): al guardarlo, se ofrece avisar.
  onSaved: async (key) => {
    if (key === "STANDINGS") offerPush(await standingsItems(), toast);
  },
});
const fcSiteEditor = siteJsonEditor(document.getElementById("fc-site-data-editor"), {
  filter: isFcKey,
  reload: reloadFc,
  run,
});

// =====================================================================
// Pintar todo lo que sale de los datos (al abrir y cada vez que cambian)
// =====================================================================
// Las secciones con cambios sin guardar no se repintan (se perdería lo
// escrito); se repintan al guardar o descartar.
function renderFromData() {
  if (!isDirty("pagos")) renderDues();
  fillGameSelect();
  fillMvpSelect();
  fillPlayerSelect();
  if (!isDirty("jugadores") && !document.activeElement?.closest("#player-form")) fillPlayerForm();
  if (!isDirty("temporadas")) renderSeasonsList();
  if (!isDirty("calendario")) renderSchedule();
  if (!isDirty("fc-pagos")) renderFcDues();
  if (!isDirty("fc-partidos")) fcMatchesEditor.render();
  if (!isDirty("fc-calendario")) renderFcSchedule();
  softbolAccounts.render();
  fcAccounts.render();
  renderHomes();
}

// =====================================================================
// Hoy (js/admin-home.js) y el numerito de cuentas por aprobar
// =====================================================================
const homeSoftbolEl = document.getElementById("admin-home-softbol");
const homeFcEl = document.getElementById("admin-home-futbol");
const accountsPending = { softbol: null, futbol: null };

function renderHomes() {
  renderSoftbolHome(homeSoftbolEl, { games: [...GAMES, ...playoffGames().map((p) => p.game)], accountsPending: accountsPending.softbol });
  renderFcHome(homeFcEl, { accountsPending: accountsPending.futbol });
}

function setAccountsPending(sport, n) {
  accountsPending[sport] = n;
  setBadge(sport === "futbol" ? "fc-cuentas" : "cuentas", n);
  renderHomes();
}

// "Cerrar votación" / "Reabrir votación" del MVP en Hoy: pone o quita
// `mvpClosed` en el último juego (fila de games, o dentro de PLAYOFFS) o
// partido (fc_matches). Se lee la fila tal cual de la base para no guardar
// campos calculados.
document.getElementById("admin-protected").addEventListener("click", (e) => {
  const btn = e.target.closest("[data-mvp-close], [data-mvp-reopen]");
  if (!btn) return;
  const close = btn.hasAttribute("data-mvp-close");
  const { sport, id } = btn.dataset;
  const question = close
    ? "¿Cerrar la votación del MVP? Ya nadie podrá votar y se queda como MVP el que va arriba (si hay empate, no hay MVP)."
    : "¿Reabrir la votación del MVP de este juego?";
  if (!confirm(question)) return;
  const setFlag = (data) => {
    if (close) data.mvpClosed = true;
    else delete data.mvpClosed;
    return data;
  };
  let pushItems = null;
  run(btn, close ? "Votación cerrada" : "Votación reabierta", async () => {
    if (sport === "futbol") {
      const row = (await listRows("fc_matches")).find((r) => r.id === id);
      if (!row) throw new Error("No se encontró el partido.");
      await saveRow("fc_matches", id, setFlag({ ...row.data }));
      await reloadFc();
    } else if (GAMES.some((g) => g.id === id)) {
      const row = (await listRows("games")).find((r) => r.id === id);
      if (!row) throw new Error("No se encontró el juego.");
      await saveRow("games", id, setFlag({ ...row.data }));
      await reloadSoftbol();
    } else {
      const playoffs = clone(PLAYOFFS);
      const game = playoffs.flatMap((p) => p.rounds ?? []).flatMap((r) => r.games ?? []).find((g) => g.id === id);
      if (!game) throw new Error("No se encontró el juego.");
      setFlag(game);
      await saveSite("PLAYOFFS", playoffs);
      await reloadSoftbol();
    }
    // Al cerrar, se ofrece el aviso de "Votación finalizada" (el admin
    // confirma antes de mandarlo, ver offerPush).
    if (close) {
      pushItems = sport === "futbol" ? await fcMvpCloseItems(FC_MATCHES.find((m) => m.id === id)) : await mvpCloseItems(findGame(id)?.game);
    }
    renderHomes();
  }).then(() => offerPush(pushItems, toast, sport === "futbol" ? "futbol" : "softbol"));
});

// "Ver votos" en la tarjeta de Votación MVP: despliega quién votó por quién.
document.getElementById("admin-protected").addEventListener("click", async (e) => {
  const btn = e.target.closest("[data-mvp-votes]");
  if (!btn) return;
  const box = btn.parentElement.querySelector(".admin-mvp-votes");
  const open = box.hidden;
  box.hidden = !open;
  btn.setAttribute("aria-expanded", String(open));
  btn.querySelector("i")?.classList.toggle("fa-chevron-up", open);
  btn.querySelector("i")?.classList.toggle("fa-chevron-down", !open);
  if (!open) return;
  const { sport, id } = btn.dataset;
  const game = sport === "futbol" ? FC_MATCHES.find((m) => m.id === id) : findGame(id)?.game;
  if (!game) return;
  try {
    const { renderMvpVotes } = await import("./admin-mvp-votes.js");
    await renderMvpVotes(box, sport, game);
  } catch (err) {
    box.innerHTML = `<p class="admin-mvp-votes-empty">No se pudieron cargar los votos: ${escapeHtml(err.message || String(err))}</p>`;
  }
});

// Botones de "Hoy" que abren un juego / partido en su formulario (el href
// ya lleva a la sección). Con cambios sin guardar ahí, se pregunta antes.
document.getElementById("admin-protected").addEventListener("click", (e) => {
  const a = e.target.closest("[data-open-game], [data-new-game], [data-open-match]");
  if (!a) return;
  const target = a.hasAttribute("data-open-match") ? "fc-partidos" : "juego";
  if (isDirty(target) && !confirm("Tienes cambios sin guardar en ese formulario. ¿Descartarlos?")) {
    e.preventDefault();
    return;
  }
  markClean(document.getElementById(`admin-section-${target}`));
  if (a.hasAttribute("data-open-match")) return fcMatchesEditor.open(a.dataset.openMatch);
  const found = a.hasAttribute("data-new-game") ? null : findGame(a.dataset.openGame);
  gameSelect.value = found ? found.game.id : "";
  if (found) loadGameIntoForm(found);
  else resetGameForm();
});

// "Descartar" de la barra de guardar: vuelve a pintar lo guardado.
registerDiscard({
  pagos: renderDues,
  juego: () => {
    const found = findGame(gameSelect.value);
    if (found) loadGameIntoForm(found);
    else resetGameForm();
  },
  jugadores: fillPlayerForm,
  temporadas: renderSeasonsList,
  calendario: renderSchedule,
  datos: siteEditor.discard,
  "fc-pagos": renderFcDues,
  "fc-partidos": fcMatchesEditor.discard,
  "fc-calendario": renderFcSchedule,
  "fc-jugadores": fcPlayersEditor.discard,
  "fc-datos": fcSiteEditor.discard,
});

initDues({ run });
initFcDues({ run });
enhanceSaveBars();
renderFromData();
resetGameForm();
window.addEventListener("caimanes:data-changed", renderFromData);

// ---- Candado: solo admins ----
const gate = document.getElementById("admin-gate");
const protectedEl = document.getElementById("admin-protected");
let listsLoaded = false;

async function loadRemoteLists() {
  try {
    await Promise.all([
      softbolAccounts.load(),
      fcAccounts.load(),
      fcPlayersEditor.load(),
      fcMatchesEditor.load(),
      siteEditor.load(),
      fcSiteEditor.load(),
    ]);
    listsLoaded = true;
  } catch (err) {
    console.error(err);
    toast(`No se pudieron cargar las cuentas/datos: ${err.message}`, false);
  }
}

function renderGate() {
  const ok = adminSports().length > 0;
  showAdminSection(location.hash.slice(1));
  protectedEl.hidden = !ok;
  gate.hidden = ok;
  if (!DATA_READY) {
    gate.hidden = false;
    gate.textContent = "No se pudieron cargar los datos de la base. Revisa tu conexión y recarga la página.";
  }
  if (ok && !listsLoaded) loadRemoteLists();
}

mountAuthControl(document.getElementById("auth-slot"), { loginVariant: "inline" });
window.addEventListener("caimanes:auth-changed", renderGate);
renderGate();
initAuth();
