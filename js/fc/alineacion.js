// Alineación ideal de CAIMANES FC (#/alineacion), acorde a fútbol 8: un
// portero y 7 de campo. La formación (defensas-medios-delanteros) se elige
// según cuántos hay de cada posición en la plantilla (3-3-1 si alcanza, que
// es la más común en fútbol 8), y en cada puesto entran los que mejor rinden
// ahí con los números de la temporada: partidos, goles, asistencias,
// porterías en cero y MVPs. Sin partidos jugados todavía, el capitán y luego
// el número deciden. Arriba se puede elegir otra formación (botones
// 3-3-1, 3-2-2…; se recuerda en este aparato). Se dibuja igual que la del sóftbol (js/views/alineacion.js:
// fotos sobre la cancha y abajo la lista), con una cancha en vez de diamante.
import { FC_PLAYERS, FC_POSITIONS } from "./data.js";
import { playerStats, findPlayer } from "./stats.js";
import { emptyState } from "./ui.js";
import { shareRow, shareLineup } from "./share.js";
import { requireSession } from "../auth.js";
import { heading, renderAvatar, escapeHtml, renderGlossary } from "../ui.js";

// Formaciones de fútbol 8 que se consideran, en orden de preferencia.
export const FORMATIONS = [
  { name: "3-3-1", DEF: 3, MED: 3, DEL: 1 },
  { name: "3-2-2", DEF: 3, MED: 2, DEL: 2 },
  { name: "2-3-2", DEF: 2, MED: 3, DEL: 2 },
  { name: "2-4-1", DEF: 2, MED: 4, DEL: 1 },
];
const FIELD_POSITIONS = ["DEF", "MED", "DEL"];

// Altura (en % de la cancha, el arco propio abajo) de cada línea.
const ROW_Y = { DEL: 17, MED: 42, DEF: 66, POR: 88 };

// Qué tan bien rinde alguien en un puesto con sus números de la temporada.
function fitScore(r, pos) {
  const base = r.PJ + r.MVP * 3 - r.TR * 2 - r.TA * 0.5;
  if (pos === "POR") return base + r.CS * 4;
  if (pos === "DEF") return base + r.CS * 1.5 + r.G + r.A;
  if (pos === "MED") return base + r.G * 1.5 + r.A * 2;
  return base + r.G * 3 + r.A * 1.5;
}

// Desempate: capitán primero, luego el número más bajo y el nombre.
function tieBreak(a, b) {
  return Number(!!b.player.captain) - Number(!!a.player.captain) || (a.player.number || 99) - (b.player.number || 99) || a.player.name.localeCompare(b.player.name);
}

// `players`: con quiénes se arma (toda la plantilla, o en el generador del
// admin solo los que vinieron, con la posición de ese partido). `formationName`
// la fija; sin ella se elige sola.
export function idealLineup(players = FC_PLAYERS, formationName = null) {
  const stats = new Map(playerStats().map((r) => [r.playerId, r]));
  const pool = players.map((p) => ({ player: p, stats: stats.get(p.id) }));
  const best = (list, pos) => [...list].sort((a, b) => fitScore(b.stats, pos) - fitScore(a.stats, pos) || tieBreak(a, b));

  // La formación a la que menos jugadores le falten en su puesto natural.
  const count = (pos) => pool.filter((x) => x.player.position === pos).length;
  const formation = FORMATIONS.find((f) => f.name === formationName) ?? FORMATIONS.map((f) => ({ f, short: FIELD_POSITIONS.reduce((sum, pos) => sum + Math.max(0, f[pos] - count(pos)), 0) })).sort(
    (a, b) => a.short - b.short
  )[0].f;

  const used = new Set();
  const take = (x) => {
    used.add(x.player.id);
    return x;
  };
  const free = () => pool.filter((x) => !used.has(x.player.id));

  // Portero: el mejor portero natural (si no hay, se queda vacío).
  const keeper = best(free().filter((x) => x.player.position === "POR"), "POR")[0];
  const lines = { POR: keeper ? [take(keeper)] : [] };

  // Cada línea primero con los de su posición…
  for (const pos of FIELD_POSITIONS) {
    lines[pos] = best(free().filter((x) => x.player.position === pos), pos)
      .slice(0, formation[pos])
      .map(take);
  }
  // …y lo que falte, con el que mejor rinda ahí de los que sobran (menos
  // porteros, que se quedan de reserva).
  for (const pos of FIELD_POSITIONS) {
    while (lines[pos].length < formation[pos]) {
      const next = best(free().filter((x) => x.player.position !== "POR"), pos)[0];
      if (!next) break;
      lines[pos].push(take(next));
    }
  }

  const order = ["POR", "DEF", "MED", "DEL"];
  const bench = free().sort(
    (a, b) => order.indexOf(a.player.position) - order.indexOf(b.player.position) || fitScore(b.stats, b.player.position) - fitScore(a.stats, a.player.position) || tieBreak(a, b)
  );
  return { formation, lines, bench };
}

// Cancha vertical (viewBox 100×130, mismo alto/ancho que .fc-lineup-pitch):
// líneas de banda, media cancha, círculo central y las dos áreas.
export const PITCH_SVG = `
  <svg class="field-lines" viewBox="0 0 100 130" aria-hidden="true">
    <rect class="pitch-grass" x="2" y="2" width="96" height="126" rx="2" />
    <line class="pitch-line" x1="2" y1="65" x2="98" y2="65" />
    <circle class="pitch-line" cx="50" cy="65" r="11" />
    <circle class="pitch-spot" cx="50" cy="65" r="0.9" />
    <rect class="pitch-line" x="26" y="2" width="48" height="17" />
    <rect class="pitch-line" x="38" y="2" width="24" height="6" />
    <rect class="pitch-line pitch-area-own" x="26" y="111" width="48" height="17" />
    <rect class="pitch-line" x="38" y="122" width="24" height="6" />
  </svg>
`;

const avatar = (p, size) => renderAvatar({ name: p.name, number: p.number, photo: p.photo }, size);

// `link`: false en el admin (ahí un #/jugador/... cambiaría de sección).
export function pitchSpot(x, y, pos, entry, link = true) {
  if (!entry) {
    return `<div class="field-spot field-spot--empty" style="left:${x}%;top:${y}%"><span class="field-pos">${pos}</span></div>`;
  }
  const p = entry.player;
  const tag = link ? `a href="#/jugador/${encodeURIComponent(p.id)}"` : "div";
  return `
    <${tag} class="field-spot" style="left:${x}%;top:${y}%">
      ${avatar(p, 84)}
      <span class="field-pos">${pos}</span>
      <span class="field-name">${escapeHtml(p.name)}</span>
    </${link ? "a" : "div"}>`;
}

// Lugar de cada quien en la cancha: [{ x, y, pos, entry }] (del arco rival
// hacia el propio; entry vacío = puesto sin jugador).
export function lineupSpots(formation, lines) {
  const spots = ["DEL", "MED", "DEF"].flatMap((pos) => rowXs(formation[pos]).map((x, i) => ({ x, y: ROW_Y[pos], pos, entry: lines[pos][i] })));
  spots.push({ x: 50, y: ROW_Y.POR, pos: "POR", entry: lines.POR[0] });
  return spots;
}

// x de cada jugador de una línea: repartidos a lo ancho (uno solo, al centro).
function rowXs(n) {
  if (n <= 1) return [50];
  const span = n === 2 ? 40 : n === 3 ? 64 : 76;
  return Array.from({ length: n }, (_, i) => 50 - span / 2 + (span * i) / (n - 1));
}

function statLine({ player, stats: s }, pos) {
  if (!s?.PJ) return `<span class="lineup-stat-empty">Sin partidos esta temporada</span>`;
  const items = [[s.PJ, "PJ"]];
  if (pos === "POR") items.push([s.CS, "en cero"]);
  else items.push([s.G, s.G === 1 ? "gol" : "goles"], [s.A, "asist."]);
  if (s.MVP) items.push([s.MVP, "MVP"]);
  return items.map(([v, l]) => `<span><b>${v}</b> ${l}</span>`).join("");
}

export function listRow(entry, pos, link = true) {
  const p = entry.player;
  return `
    <li>
      <${link ? `a href="#/jugador/${encodeURIComponent(p.id)}"` : "div"} class="lineup-order-row">
        ${avatar(p, 42)}
        <span class="lineup-order-info">
          <span class="lineup-order-name">${escapeHtml(p.name)}${p.number ? ` <small>#${p.number}</small>` : ""}</span>
          <span class="lineup-order-stats">${statLine(entry, pos)}</span>
        </span>
        <span class="lineup-order-pos">${escapeHtml(FC_POSITIONS[pos] ?? pos ?? "")}</span>
      </${link ? "a" : "div"}>
    </li>`;
}

const GLOSSARY = [
  { label: "PJ", full: "Partidos jugados" },
  { label: "En cero", full: "Partidos sin recibir gol (porteros)" },
  { label: "MVP", full: "Veces elegido el mejor del partido" },
];

export function renderFcAlineacion(container, compareLeft, compareRight) {
  heading(container, "Alineación ideal");
  if (requireSession(container)) return;
  if (!FC_PLAYERS.length) {
    container.insertAdjacentHTML("beforeend", emptyState("fa-clipboard-list", "Todavía no hay jugadores en la plantilla."));
    return;
  }

  // Formación: la que se eligió en los botones (guardada en este aparato)
  // o, si no, la que se elige sola.
  let chosen = null;
  try {
    chosen = localStorage.getItem(FORMATION_KEY);
  } catch {
    // Sin localStorage: siempre la automática.
  }
  if (!FORMATIONS.some((f) => f.name === chosen)) chosen = null;

  const picker = document.createElement("div");
  picker.className = "pos-filter-row fc-formation-row";
  picker.setAttribute("role", "group");
  picker.setAttribute("aria-label", "Formación");
  picker.innerHTML =
    `<span class="fc-lineup-formation">Fútbol 8</span>` +
    FORMATIONS.map((f) => `<button type="button" class="pos-filter-chip" data-formation="${f.name}">${f.name}</button>`).join("");
  container.appendChild(picker);

  const body = document.createElement("div");
  container.appendChild(body);
  const paint = () => {
    const lineup = idealLineup(FC_PLAYERS, chosen);
    for (const btn of picker.querySelectorAll("[data-formation]")) {
      const on = btn.dataset.formation === lineup.formation.name;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", String(on));
    }
    body.innerHTML = "";
    renderLineupBody(body, lineup);
  };
  picker.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-formation]");
    if (!btn) return;
    chosen = btn.dataset.formation;
    try {
      localStorage.setItem(FORMATION_KEY, chosen);
    } catch {
      // Igual cambia; solo no se recuerda.
    }
    paint();
  });
  paint();

  const glossaryHeading = document.createElement("h3");
  glossaryHeading.textContent = "Glosario";
  container.appendChild(glossaryHeading);
  renderGlossary(container, GLOSSARY);

  renderFcComparar(container, compareLeft, compareRight);
}

const FORMATION_KEY = "caimanes-fc-formation";

// Cancha, titulares y reservas de una formación (se repinta al cambiarla).
function renderLineupBody(container, { formation, lines, bench }) {
  const spots = lineupSpots(formation, lines);
  container.appendChild(shareRow(() => shareLineup(formation.name, spots.map((s) => ({ ...s, player: s.entry?.player })))));

  const pitch = document.createElement("section");
  pitch.className = "lineup-field fc-lineup-pitch";
  pitch.innerHTML = PITCH_SVG + spots.map((s) => pitchSpot(s.x, s.y, s.pos, s.entry)).join("");
  container.appendChild(pitch);

  const startersHeading = document.createElement("h3");
  startersHeading.textContent = "Titulares";
  container.appendChild(startersHeading);
  const starters = document.createElement("ul");
  starters.className = "lineup-order";
  starters.innerHTML = ["POR", "DEF", "MED", "DEL"].flatMap((pos) => lines[pos].map((e) => listRow(e, pos))).join("");
  container.appendChild(starters);

  if (bench.length) {
    const benchHeading = document.createElement("h3");
    benchHeading.textContent = "Reservas";
    container.appendChild(benchHeading);
    const benchEl = document.createElement("ul");
    benchEl.className = "lineup-order";
    benchEl.innerHTML = bench.map((e) => listRow(e, e.player.position)).join("");
    container.appendChild(benchEl);
  }
}

// ---- Comparar jugadores (como el del sóftbol, js/views/comparar.js) ----
// Dos selectores y los números de la temporada lado a lado; gana (en verde)
// el mejor de cada renglón. Los dos van en la URL (#/alineacion/a/b) para
// poder compartir la comparación.
const COMPARE_ROWS = [
  { key: "PJ", label: "Partidos", dir: 1 },
  { key: "G", label: "Goles", dir: 1 },
  { key: "A", label: "Asistencias", dir: 1 },
  { key: "GA", label: "Goles + asistencias", dir: 1 },
  { key: "GPJ", label: "Goles por partido", dir: 1, decimals: true },
  { key: "MVP", label: "Jugador del partido", dir: 1 },
  { key: "CS", label: "Porterías en cero", dir: 1 },
  { key: "TA", label: "Amarillas", dir: -1 },
  { key: "TR", label: "Rojas", dir: -1 },
];

function compareRow(row, l, r) {
  const a = l[row.key];
  const b = r[row.key];
  let ca = "";
  let cb = "";
  if (a !== b) {
    const leftWins = row.dir === 1 ? a > b : a < b;
    ca = leftWins ? "compare-win" : "compare-lose";
    cb = leftWins ? "compare-lose" : "compare-win";
  }
  const fmt = (v) => (row.decimals ? v.toFixed(2) : v);
  return `
    <div class="compare-row">
      <span class="compare-value ${ca}">${fmt(a)}</span>
      <span class="compare-label">${row.label}</span>
      <span class="compare-value ${cb}">${fmt(b)}</span>
    </div>`;
}

function compareHead(p, s) {
  return `
    <div class="compare-player">
      ${avatar(p, 72)}
      <span class="compare-name">${escapeHtml(p.name)}</span>
      <span class="compare-number">#${p.number || "-"}</span>
      <span class="compare-positions">${p.position ? `<span class="pos-badge">${escapeHtml(p.position)}</span>` : ""}</span>
      <span class="compare-games">${s.PJ} partido${s.PJ === 1 ? "" : "s"}</span>
    </div>`;
}

function renderFcComparar(container, leftId, rightId) {
  if (FC_PLAYERS.length < 2) return;
  const h3 = document.createElement("h3");
  h3.textContent = "Comparar jugadores";
  container.appendChild(h3);
  const wrap = document.createElement("div");
  container.appendChild(wrap);

  const roster = [...FC_PLAYERS].sort((a, b) => (Number(a.number) || 999) - (Number(b.number) || 999) || a.name.localeCompare(b.name));
  const stats = new Map(playerStats().map((r) => [r.playerId, { ...r, GA: r.G + r.A, GPJ: r.PJ ? r.G / r.PJ : 0 }]));
  const select = (id, selected) =>
    `<select class="compare-select" id="${id}">${roster
      .map((p) => `<option value="${escapeHtml(p.id)}"${p.id === selected ? " selected" : ""}>${p.number ? `#${p.number} · ` : ""}${escapeHtml(p.name)}</option>`)
      .join("")}</select>`;

  function draw(wantLeft, wantRight) {
    const left = findPlayer(wantLeft) ?? roster[0];
    const right = (wantRight !== left.id && findPlayer(wantRight)) || roster.find((p) => p.id !== left.id);
    const l = stats.get(left.id);
    const r = stats.get(right.id);
    wrap.innerHTML = `
      <div class="compare-picker">
        ${select("fc-compare-left", left.id)}
        <span class="compare-vs">VS</span>
        ${select("fc-compare-right", right.id)}
      </div>
      <div class="compare-heads">${compareHead(left, l)}${compareHead(right, r)}</div>
      <div class="compare-block">${COMPARE_ROWS.map((row) => compareRow(row, l, r)).join("")}</div>`;
    const onChange = () => {
      const a = wrap.querySelector("#fc-compare-left").value;
      const b = wrap.querySelector("#fc-compare-right").value;
      history.replaceState(null, "", `#/alineacion/${encodeURIComponent(a)}/${encodeURIComponent(b)}`);
      draw(a, b);
    };
    wrap.querySelector("#fc-compare-left").addEventListener("change", onChange);
    wrap.querySelector("#fc-compare-right").addEventListener("change", onChange);
  }
  draw(leftId, rightId);
}
