// Secciones de CAIMANES FC traídas del sóftbol, con las mismas clases para
// verse iguales: Resumen (#/resumen), Récords (#/records), Historial
// (#/temporadas/<n>), Liguilla (#/liguilla), Power Ranking
// (#/power-ranking), Caimavlogs (#/caimavlogs) y Wallpapers (#/wallpapers).
// Todo sale de js/fc/data.js; las temporadas y la liguilla, de `season` y
// `round` de cada partido.
import { requireSession } from "../auth.js";
import { FC_PLAYERS, FC_MATCHES, FC_STANDINGS, FC_STANDINGS_HISTORY } from "./data.js";
import {
  playedMatches,
  upcomingMatches,
  teamRecord,
  playerStats,
  matchResult,
  matchSeason,
  currentSeason,
  seasonsList,
  currentStreak,
  findPlayer,
  playerName,
  lineIn,
  appearedIn,
  isPlayed,
  fcPowerRanking,
  FC_POWER_WEIGHTS,
} from "./stats.js";
import { matchCardHtml, emptyState, fmtDate, RESULT_LABEL } from "./ui.js";
import { seasonTitle } from "./share.js";
import { heading, escapeHtml, renderAvatar, renderSortableTable, renderGlossary, formatGameTime, youtubeId } from "../ui.js";

const avatar = (p, size) => renderAvatar({ name: p.name, number: p.number, photo: p.photo }, size);
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
const RES_CHIP = { W: ["G", "badge-win"], L: ["P", "badge-loss"], T: ["E", "badge-tie"] };

function sectionHeading(container, icon, text) {
  const h3 = document.createElement("h3");
  h3.innerHTML = `<i class="fa-solid ${icon}"></i> ${text}`;
  container.appendChild(h3);
}

function avatarLink(p, size) {
  return `<a class="avatar-slot" href="#/jugador/${encodeURIComponent(p.id)}">${avatar(p, size)}</a>`;
}

// "12 goles" -> "12 <small>goles</small>" (igual que valueWithUnit del sóftbol).
const withUnit = (v) => String(v).replace(/^([+-]?[\d.,/:°-]+)\s+(\S.*)$/, '$1 <small class="value-unit">$2</small>');

function heroCard(icon, title, mainHtml, bodyHtml = "") {
  return `
    <div class="leader-card leader-card--hero">
      <div class="leader-hero">
        <i class="fa-solid ${icon} leader-hero-watermark" aria-hidden="true"></i>
        <div class="leader-hero-main">
          <h3><i class="fa-solid ${icon}"></i>${title}</h3>
          ${mainHtml}
        </div>
      </div>
      ${bodyHtml ? `<div class="leader-hero-body">${bodyHtml}</div>` : ""}
    </div>`;
}

// Tarjeta de líder: el #1 grande con su foto y el 2º y 3º abajo. `list`:
// filas con playerId y name, ya ordenadas.
function leaderCard({ icon, title, list, valueOf, detailOf, note }) {
  const [first, ...rest] = list;
  if (!first) return heroCard(icon, title, "<p>Sin datos todavía.</p>");
  const p = findPlayer(first.playerId) ?? { id: first.playerId, name: first.name };
  const runners = rest.slice(0, 2);
  return `
    <div class="leader-card leader-card--hero">
      <div class="leader-hero">
        <i class="fa-solid ${icon} leader-hero-watermark" aria-hidden="true"></i>
        <div class="leader-hero-main">
          <h3><i class="fa-solid ${icon}"></i>${title}</h3>
          <span class="leader-hero-value">${withUnit(valueOf(first))}</span>
          <span class="leader-hero-name">${escapeHtml(first.name)}</span>
          ${detailOf ? `<span class="leader-hero-detail">${detailOf(first)}</span>` : ""}
        </div>
        <div class="leader-hero-avatar">${avatarLink(p, 72)}</div>
      </div>
      ${
        runners.length
          ? `<div class="leader-runners">${runners
              .map((r) => {
                const rp = findPlayer(r.playerId) ?? { id: r.playerId, name: r.name };
                return `<div class="leader-runner-row">${avatarLink(rp, 26)}<span class="leader-runner-name">${escapeHtml(r.name)}</span><span class="leader-runner-value">${valueOf(r)}</span></div>`;
              })
              .join("")}</div>`
          : ""
      }
      ${note ? `<p class="leader-note">${note}</p>` : ""}
    </div>`;
}

// Fila de tarjetas de líderes; las categorías sin nadie arriba de cero no salen.
function leaderRow(container, cards) {
  const shown = cards.map((c) => ({ ...c, list: c.list.filter(c.ok ?? (() => true)) })).filter((c) => c.list.length);
  if (!shown.length) return;
  const row = document.createElement("div");
  row.className = "leaders grid-2 tab-carousel wide-3col";
  row.innerHTML = shown.map(leaderCard).join("");
  container.appendChild(row);
}

const byDesc = (key) => (a, b) => b[key] - a[key] || a.PJ - b.PJ || a.name.localeCompare(b.name);

// ============================== RESUMEN ==============================
// Tarjetas de UNA temporada: la actual (Resumen) o una cerrada (Historial,
// `final`: sin "Próximo partido" y las rachas se leen como finales).
function renderSeasonCards(container, season, { final = false } = {}) {
  const matches = playedMatches(season);
  const regular = matches.filter((m) => !m.round);
  const rec = teamRecord(regular);
  const table = season === currentSeason() ? FC_STANDINGS : FC_STANDINGS_HISTORY[season];
  const us = table?.teams?.find((t) => t.us);

  const cards = document.createElement("div");
  cards.className = "cards tab-carousel";
  cards.innerHTML =
    heroCard("fa-trophy", "Récord", `<span class="leader-hero-value">${rec.G}-${rec.E}-${rec.P}</span><span class="leader-hero-detail">ganados, empatados y perdidos</span>`) +
    heroCard("fa-star", "Puntos", `<span class="leader-hero-value">${rec.PTS}</span>`) +
    heroCard("fa-futbol", "Goles", `<span class="leader-hero-value">${rec.GF}<small class="value-unit">:${rec.GC}</small></span><span class="leader-hero-detail">a favor y en contra</span>`) +
    heroCard(
      "fa-ranking-star",
      `Posición en la liga${table?.teams?.length ? ` (de ${table.teams.length})` : ""}`,
      `<span class="leader-hero-value">${us?.pos ? `${us.pos}°` : "—"}</span>`
    );
  container.appendChild(cards);

  const row = document.createElement("div");
  row.className = "leaders section-gap tab-carousel";
  const next = final ? null : upcomingMatches()[0];
  let html = "";
  if (next) {
    html += heroCard(
      "fa-calendar-day",
      "Próximo partido",
      `<p><span class="leader-hero-value leader-hero-value--text">vs</span> ${escapeHtml(next.opponent ?? "Rival")}</p><p class="next-game-info">${escapeHtml(
        fmtDate(next.date, { weekday: "long", day: "numeric", month: "long" })
      )}${next.time ? ` — ${formatGameTime(next.time)}` : ""}</p>`
    );
  }
  const streak = currentStreak(matches);
  if (streak) {
    const word = { W: "victoria", L: "derrota", T: "empate" }[streak.type];
    html += heroCard(
      { W: "fa-fire", L: "fa-arrow-trend-down", T: "fa-equals" }[streak.type],
      final ? "Racha final" : "Racha actual",
      `<span class="leader-hero-value">${streak.count}</span><span class="leader-hero-detail">${streak.count === 1 ? word : `${word}s`} seguida${streak.count === 1 ? "" : "s"}</span>`
    );
  }
  const recent = [...matches].reverse().slice(-5);
  if (recent.length) {
    html += heroCard(
      "fa-clock-rotate-left",
      final ? "Últimos partidos" : "Racha reciente",
      "",
      `<div class="form-strip">${recent
        .map((m) => {
          const [letter, cls] = RES_CHIP[matchResult(m)];
          return `<a class="badge form-chip ${cls}" href="#/partidos/${encodeURIComponent(m.id)}" title="vs ${escapeHtml(m.opponent ?? "")} · ${m.goalsFor}-${m.goalsAgainst}">${letter}</a>`;
        })
        .join("")}</div>`
    );
  }
  html += heroCard("fa-shield-halved", "Porterías en cero", `<span class="leader-hero-value">${teamRecord(matches).cleanSheets}</span>`);
  row.innerHTML = html;
  container.appendChild(row);

  // ---- Líderes ----
  const stats = playerStats(matches).map((r) => ({ ...r, GA: r.G + r.A }));
  sectionHeading(container, "fa-medal", final ? "Líderes de esa temporada" : "Líderes de la temporada");
  leaderRow(container, [
    { icon: "fa-futbol", title: "Goleador", list: [...stats].sort(byDesc("G")), valueOf: (r) => plural(r.G, "gol", "goles"), ok: (r) => r.G > 0 },
    { icon: "fa-hands-holding", title: "Asistencias", list: [...stats].sort(byDesc("A")), valueOf: (r) => plural(r.A, "asist.", "asist."), ok: (r) => r.A > 0 },
    { icon: "fa-bolt", title: "Goles + asistencias", list: [...stats].sort(byDesc("GA")), valueOf: (r) => `${r.GA} G+A`, ok: (r) => r.GA > 0 },
    { icon: "fa-star", title: "Jugador del partido", list: [...stats].sort(byDesc("MVP")), valueOf: (r) => `${r.MVP} MVP`, ok: (r) => r.MVP > 0 },
    { icon: "fa-shield-halved", title: "Porterías en cero", list: [...stats].sort(byDesc("CS")), valueOf: (r) => plural(r.CS, "partido", "partidos"), ok: (r) => r.CS > 0 },
    { icon: "fa-calendar-check", title: "Más partidos", list: [...stats].sort((a, b) => b.PJ - a.PJ || a.name.localeCompare(b.name)), valueOf: (r) => `${r.PJ} PJ`, ok: (r) => r.PJ > 0 },
  ]);
}

export function renderFcResumen(container) {
  heading(container, "Resumen de temporada");
  const season = currentSeason();
  if (!playedMatches(season).length && !upcomingMatches().length) {
    container.insertAdjacentHTML("beforeend", emptyState("fa-chart-line", "El resumen se arma solo en cuanto se juegue el primer partido."));
    return;
  }
  renderSeasonCards(container, season);
}

// ============================== RÉCORDS ==============================
// Récord de un partido, como las tarjetas de récords del sóftbol.
function recordCard({ icon, label, value, detail, note = "", playerId, matchId }) {
  const p = playerId ? findPlayer(playerId) : null;
  const href = p ? `#/jugador/${encodeURIComponent(p.id)}` : matchId ? `#/partidos/${encodeURIComponent(matchId)}` : null;
  return `
    <${href ? `a href="${href}"` : "div"} class="record-card record-card--hero${href ? " record-clickable" : ""}">
      <div class="record-hero">
        <i class="fa-solid ${icon} leader-hero-watermark" aria-hidden="true"></i>
        <div class="record-hero-main">
          <span class="record-label"><i class="fa-solid ${icon}"></i>${label}</span>
          <span class="record-value">${withUnit(value)}</span>
          <span class="record-detail">${detail}</span>
          <span class="record-note">${note}</span>
        </div>
        ${p ? `<div class="record-hero-avatar">${avatar(p, 72)}</div>` : ""}
      </div>
    </${href ? "a" : "div"}>`;
}

const vsLine = (m) => `vs ${escapeHtml(m.opponent ?? "Rival")} · ${escapeHtml(fmtDate(m.date, { day: "numeric", month: "short", year: "numeric" }))}`;

// La racha más larga (en orden de fecha) de partidos que cumplen `ok`.
function longestRun(matches, ok) {
  let best = { count: 0, from: null, to: null };
  let cur = { count: 0, from: null };
  for (const m of matches) {
    if (ok(m)) {
      cur = { count: cur.count + 1, from: cur.from ?? m };
      if (cur.count > best.count) best = { count: cur.count, from: cur.from, to: m };
    } else cur = { count: 0, from: null };
  }
  return best;
}

export function renderFcRecords(container) {
  heading(container, "Récords");
  if (requireSession(container)) return;
  const all = playedMatches(null);
  if (!all.length) {
    container.insertAdjacentHTML("beforeend", emptyState("fa-crown", "Los récords aparecen en cuanto se jueguen los primeros partidos."));
    return;
  }
  const asc = [...all].reverse();

  // ---- En un partido ----
  sectionHeading(container, "fa-bolt", "En un partido");
  const records = [];
  const wins = all.filter((m) => matchResult(m) === "W");
  const bigWin = [...wins].sort((a, b) => b.goalsFor - b.goalsAgainst - (a.goalsFor - a.goalsAgainst) || b.goalsFor - a.goalsFor)[0];
  if (bigWin) records.push({ icon: "fa-trophy", label: "Mayor goleada", value: `${bigWin.goalsFor}-${bigWin.goalsAgainst}`, detail: vsLine(bigWin), matchId: bigWin.id });
  const mostGoals = [...all].sort((a, b) => b.goalsFor - a.goalsFor)[0];
  if (mostGoals?.goalsFor) records.push({ icon: "fa-futbol", label: "Más goles del equipo", value: plural(mostGoals.goalsFor, "gol", "goles"), detail: vsLine(mostGoals), matchId: mostGoals.id });
  const perMatch = all.flatMap((m) => [...appearedIn(m)].filter((id) => findPlayer(id)).map((id) => ({ m, id, ...lineIn(m, id) })));
  const topG = [...perMatch].sort((a, b) => b.G - a.G)[0];
  if (topG?.G) records.push({ icon: "fa-fire", label: "Más goles de un jugador", value: plural(topG.G, "gol", "goles"), detail: escapeHtml(playerName(topG.id)), note: vsLine(topG.m), playerId: topG.id });
  const topA = [...perMatch].sort((a, b) => b.A - a.A)[0];
  if (topA?.A) records.push({ icon: "fa-hands-holding", label: "Más asistencias de un jugador", value: plural(topA.A, "asist.", "asist."), detail: escapeHtml(playerName(topA.id)), note: vsLine(topA.m), playerId: topA.id });
  const grid = document.createElement("div");
  grid.className = "records-grid tab-carousel wide-3col";
  grid.innerHTML = records.map(recordCard).join("");
  container.appendChild(grid);

  // ---- Rachas del equipo ----
  const runs = [
    { icon: "fa-fire", label: "Racha de victorias", run: longestRun(asc, (m) => matchResult(m) === "W"), unit: ["victoria", "victorias"] },
    { icon: "fa-shield", label: "Racha sin perder", run: longestRun(asc, (m) => matchResult(m) !== "L"), unit: ["partido", "partidos"] },
    { icon: "fa-shield-halved", label: "Porterías en cero seguidas", run: longestRun(asc, (m) => m.goalsAgainst === 0), unit: ["partido", "partidos"] },
    { icon: "fa-bullseye", label: "Partidos seguidos anotando", run: longestRun(asc, (m) => m.goalsFor > 0), unit: ["partido", "partidos"] },
  ].filter((r) => r.run.count > 0);
  if (runs.length) {
    sectionHeading(container, "fa-arrow-trend-up", "Rachas del equipo");
    const runGrid = document.createElement("div");
    runGrid.className = "records-grid tab-carousel wide-3col";
    runGrid.innerHTML = runs
      .map((r) =>
        recordCard({
          icon: r.icon,
          label: r.label,
          value: plural(r.run.count, ...r.unit),
          detail:
            r.run.count > 1
              ? `del ${escapeHtml(fmtDate(r.run.from.date, { day: "numeric", month: "short", ...(r.run.from.date.slice(0, 4) !== r.run.to.date.slice(0, 4) ? { year: "numeric" } : {}) }))} al ${escapeHtml(fmtDate(r.run.to.date, { day: "numeric", month: "short", year: "numeric" }))}`
              : vsLine(r.run.to),
        })
      )
      .join("");
    container.appendChild(runGrid);
  }

  // ---- En una temporada ----
  const seasonRows = seasonsList().flatMap((season) => playerStats(playedMatches(season)).map((r) => ({ ...r, season })));
  const inSeason = (r) => seasonTitle(r.season);
  sectionHeading(container, "fa-calendar-days", "En una temporada");
  leaderRow(container, [
    { icon: "fa-futbol", title: "Más goles", list: [...seasonRows].sort(byDesc("G")), valueOf: (r) => plural(r.G, "gol", "goles"), detailOf: inSeason, ok: (r) => r.G > 0 },
    { icon: "fa-hands-holding", title: "Más asistencias", list: [...seasonRows].sort(byDesc("A")), valueOf: (r) => plural(r.A, "asist.", "asist."), detailOf: inSeason, ok: (r) => r.A > 0 },
    { icon: "fa-star", title: "Más veces jugador del partido", list: [...seasonRows].sort(byDesc("MVP")), valueOf: (r) => `${r.MVP} MVP`, detailOf: inSeason, ok: (r) => r.MVP > 0 },
  ]);

  // ---- En la carrera ----
  const career = playerStats(all).map((r) => ({ ...r, GA: r.G + r.A }));
  sectionHeading(container, "fa-crown", "En la carrera");
  leaderRow(container, [
    { icon: "fa-calendar-check", title: "Más partidos", list: [...career].sort((a, b) => b.PJ - a.PJ || a.name.localeCompare(b.name)), valueOf: (r) => `${r.PJ} PJ`, ok: (r) => r.PJ > 0 },
    { icon: "fa-futbol", title: "Más goles", list: [...career].sort(byDesc("G")), valueOf: (r) => plural(r.G, "gol", "goles"), ok: (r) => r.G > 0 },
    { icon: "fa-hands-holding", title: "Más asistencias", list: [...career].sort(byDesc("A")), valueOf: (r) => plural(r.A, "asist.", "asist."), ok: (r) => r.A > 0 },
    { icon: "fa-star", title: "Más veces jugador del partido", list: [...career].sort(byDesc("MVP")), valueOf: (r) => `${r.MVP} MVP`, ok: (r) => r.MVP > 0 },
    { icon: "fa-shield-halved", title: "Más porterías en cero", list: [...career].sort(byDesc("CS")), valueOf: (r) => plural(r.CS, "partido", "partidos"), ok: (r) => r.CS > 0 },
  ]);
}

// ============================== LIGUILLA ==============================
const ROUND_ORDER = ["dieciseisavos", "octavos", "cuartos", "semifinal", "tercer", "final"];
const roundRank = (name) => {
  const i = ROUND_ORDER.findIndex((k) => name.toLowerCase().includes(k));
  return i < 0 ? 99 : i;
};

// Rondas de liguilla de una temporada, en orden (octavos → final).
function liguillaRounds(season) {
  const byRound = new Map();
  for (const m of FC_MATCHES.filter((x) => x.round && matchSeason(x) === season).sort((a, b) => a.date.localeCompare(b.date))) {
    if (!byRound.has(m.round)) byRound.set(m.round, []);
    byRound.get(m.round).push(m);
  }
  return [...byRound.entries()].sort((a, b) => roundRank(a[0]) - roundRank(b[0]) || a[1][0].date.localeCompare(b[1][0].date));
}

function renderLiguillaRounds(container, season) {
  const rounds = liguillaRounds(season);
  const final = rounds.find(([name]) => /final/i.test(name) && !/semi|cuartos|octavos/i.test(name));
  const finalDone = final?.[1].filter(isPlayed) ?? [];
  if (finalDone.length && finalDone.reduce((s, m) => s + m.goalsFor - m.goalsAgainst, 0) > 0) {
    container.insertAdjacentHTML("beforeend", `<div class="playoff-season-status playoff-status--champ"><i class="fa-solid fa-trophy"></i> ¡Campeones!</div>`);
  }
  for (const [name, matches] of rounds) {
    const played = matches.filter(isPlayed);
    const gf = played.reduce((s, m) => s + m.goalsFor, 0);
    const gc = played.reduce((s, m) => s + m.goalsAgainst, 0);
    const card = document.createElement("div");
    card.className = "leader-card player-standalone-card playoff-round-card";
    card.innerHTML = `
      <i class="fa-solid fa-trophy leader-hero-watermark" aria-hidden="true"></i>
      <h3>${escapeHtml(name)}</h3>
      <p class="subtitle">vs ${escapeHtml(matches[0].opponent ?? "Rival")}${played.length > 1 ? ` · Global ${gf}-${gc}` : ""}</p>
      <div class="playoff-games-list">${matches
        .map((m) => {
          const r = matchResult(m);
          return `
          <a class="playoff-game-row" href="#/partidos/${encodeURIComponent(m.id)}">
            <span class="playoff-game-date">${escapeHtml(fmtDate(m.date, { weekday: "long", day: "numeric", month: "long" }))}</span>
            <span class="playoff-game-score">${r ? `${m.goalsFor}-${m.goalsAgainst}` : ""}</span>
            <span class="playoff-game-result">${r ? RESULT_LABEL[r] : "Pendiente"}</span>
          </a>`;
        })
        .join("")}</div>`;
    container.appendChild(card);
  }
}

export function renderFcLiguilla(container) {
  heading(container, "Liguilla");
  const season = currentSeason();
  if (!liguillaRounds(season).length) {
    container.insertAdjacentHTML("beforeend", emptyState("fa-trophy", "Todavía no llegamos a la liguilla esta temporada… pero ahí vamos."));
    return;
  }
  renderLiguillaRounds(container, season);
}

// ============================== HISTORIAL ==============================
export function renderFcTemporadas(container, seasonParam, tabParam) {
  heading(container, "Historial");
  const seasons = seasonsList();
  const season = seasons.includes(Number(seasonParam)) ? Number(seasonParam) : seasons[0];
  const isCurrent = season === currentSeason();

  const picker = document.createElement("div");
  picker.className = "temporada-picker";
  picker.innerHTML = `
    <label for="fc-temporada-select">Temporada</label>
    <select id="fc-temporada-select" class="temporada-select">${seasons
      .map((n) => `<option value="${n}"${n === season ? " selected" : ""}>${seasonTitle(n)}${n === currentSeason() ? " (actual)" : ""}</option>`)
      .join("")}</select>`;
  picker.querySelector("select").addEventListener("change", (e) => (location.hash = `#/temporadas/${e.target.value}`));
  container.appendChild(picker);

  const matches = playedMatches(season);
  if (!matches.length) {
    container.insertAdjacentHTML("beforeend", emptyState("fa-clock-rotate-left", "Esta temporada todavía no tiene partidos jugados."));
    return;
  }

  const TABS = [
    { id: "resumen", label: "Resumen", icon: "fa-chart-line" },
    { id: "liga", label: "Liga", icon: "fa-ranking-star" },
    { id: "stats", label: "Estadísticas", icon: "fa-chart-simple" },
    { id: "partidos", label: "Partidos", icon: "fa-futbol" },
  ];
  const switcher = document.createElement("div");
  switcher.className = "stats-switcher temporada-tabs";
  switcher.innerHTML = TABS.map(
    (t) => `<button type="button" class="stats-switcher-btn" data-tab="${t.id}"><span class="stats-switcher-icon"><i class="fa-solid ${t.icon}"></i></span><span>${t.label}</span></button>`
  ).join("");
  container.appendChild(switcher);
  const panels = Object.fromEntries(
    TABS.map((t) => {
      const el = document.createElement("div");
      el.className = "temporada-panel";
      container.appendChild(el);
      return [t.id, el];
    })
  );
  const showTab = (id) => {
    history.replaceState(null, "", `#/temporadas/${season}/${id}`);
    for (const b of switcher.querySelectorAll(".stats-switcher-btn")) b.classList.toggle("active", b.dataset.tab === id);
    for (const t of TABS) panels[t.id].hidden = t.id !== id;
  };
  switcher.addEventListener("click", (e) => {
    const b = e.target.closest(".stats-switcher-btn");
    if (b) showTab(b.dataset.tab);
  });

  renderSeasonCards(panels.resumen, season, { final: !isCurrent });

  // Liga: liguilla (si hubo) y la tabla (la actual o la final guardada).
  if (liguillaRounds(season).length) {
    sectionHeading(panels.liga, "fa-trophy", "Liguilla");
    renderLiguillaRounds(panels.liga, season);
  }
  sectionHeading(panels.liga, "fa-ranking-star", "Tabla de posiciones");
  const table = isCurrent ? FC_STANDINGS : FC_STANDINGS_HISTORY[season];
  if (table?.teams?.length) {
    const tableEl = document.createElement("div");
    panels.liga.appendChild(tableEl);
    const cols = ["PJ", "PG", "PE", "PP", "GF", "GC", "DIF", "PTS"].map((k) => ({ key: k, label: k, numeric: true }));
    renderSortableTable(tableEl, {
      columns: [{ key: "pos", label: "#", numeric: true, sticky: true }, { key: "team", label: "Equipo", sticky: true }, ...cols],
      rows: table.teams.map((t) => ({ ...t, DIF: t.DIF ?? (t.GF ?? 0) - (t.GC ?? 0) })),
      defaultSort: "pos",
      defaultDir: 1,
      rowClass: (r) => (r.us ? "standings-us" : ""),
    });
  } else {
    panels.liga.insertAdjacentHTML("beforeend", `<p class="subtitle">No se guardó la tabla de esta temporada.</p>`);
  }

  // Estadísticas de esa temporada.
  const columns = [
    { key: "name", label: "Jugador", sticky: true },
    { key: "PJ", label: "PJ", full: "Partidos jugados", numeric: true },
    { key: "G", label: "G", full: "Goles", numeric: true },
    { key: "A", label: "A", full: "Asistencias", numeric: true },
    { key: "MVP", label: "MVP", full: "Jugador del partido", numeric: true },
    { key: "CS", label: "PC", full: "Porterías en cero (porteros)", numeric: true },
    { key: "TA", label: "TA", full: "Tarjetas amarillas", numeric: true },
    { key: "TR", label: "TR", full: "Tarjetas rojas", numeric: true },
  ];
  const statsEl = document.createElement("div");
  panels.stats.appendChild(statsEl);
  renderSortableTable(statsEl, {
    columns,
    rows: playerStats(matches).filter((r) => r.PJ > 0),
    defaultSort: "G",
    onRowClick: (row) => (location.hash = `#/jugador/${encodeURIComponent(row.playerId)}`),
  });
  renderGlossary(panels.stats, columns);

  panels.partidos.innerHTML = `<div class="home-match-grid fc-match-grid">${matches.map(matchCardHtml).join("")}</div>`;

  showTab(TABS.some((t) => t.id === tabParam) ? tabParam : "resumen");
}

// ============================== POWER RANKING ==============================
function prLine(row) {
  const m = row.last?.match;
  if (!m) return "";
  const l = lineIn(m, row.playerId);
  const parts = [
    l.G ? plural(l.G, "gol", "goles") : "",
    l.A ? plural(l.A, "asistencia", "asistencias") : "",
    l.CS ? "portería en cero" : "",
    l.MVP ? "jugador del partido" : "",
  ].filter(Boolean);
  return `vs ${m.opponent ?? "Rival"}${parts.length ? `: ${parts.join(" · ")}` : ""}`;
}

function prMove(row) {
  if (row.move == null) return '<span class="pr-move pr-move--new">Nuevo</span>';
  if (row.move > 0) return `<span class="pr-move pr-move--up" title="Subió ${row.move}"><i class="fa-solid fa-caret-up"></i>${row.move}</span>`;
  if (row.move < 0) return `<span class="pr-move pr-move--down" title="Bajó ${-row.move}"><i class="fa-solid fa-caret-down"></i>${-row.move}</span>`;
  return '<span class="pr-move pr-move--same" title="Sin cambio">=</span>';
}

export function renderFcPowerRanking(container) {
  heading(container, "Power Ranking");
  // Solo con sesión iniciada (a petición expresa).
  if (requireSession(container, "Power Ranking")) return;
  const { rows, matchesCount, early } = fcPowerRanking();
  const meta = document.createElement("p");
  meta.className = "pr-meta";
  meta.innerHTML = `${seasonTitle()} · después de ${plural(matchesCount, "partido", "partidos")}${
    early && matchesCount ? ' <span class="pr-early">Temporada temprana: el ranking se mueve mucho</span>' : ""
  }`;
  if (matchesCount) container.appendChild(meta);

  const list = document.createElement("div");
  list.className = "pr-list";
  list.innerHTML = rows.length
    ? rows
        .map((row) => {
          const p = findPlayer(row.playerId);
          return `
      <a class="pr-row${row.rank <= 3 ? ` pr-row--top pr-row--${row.rank}` : ""}" href="#/jugador/${encodeURIComponent(row.playerId)}">
        <span class="pr-rank">${row.rank}</span>
        ${prMove(row)}
        <span class="pr-photo">${avatar(p, 56)}</span>
        <span class="pr-who">
          <span class="pr-name">${escapeHtml(row.name)}</span>
          <span class="pr-line">${escapeHtml(prLine(row))}</span>
        </span>
        <span class="pr-score"><b>${row.score}</b><span class="pr-bar"><span style="width:${row.score}%"></span></span></span>
      </a>`;
        })
        .join("")
    : '<p class="subtitle">Todavía no hay partidos esta temporada. El caimán está calentando.</p>';
  container.appendChild(list);

  const pct = (n) => `${Math.round(n * 100)}%`;
  const how = document.createElement("details");
  how.className = "pr-how";
  how.innerHTML = `
    <summary>¿Cómo se calcula?</summary>
    <p>Cada partido suma puntos por lo que hizo cada jugador:</p>
    <ul>
      <li><b>Jugar:</b> +1, y +1 si ganamos (+0.5 si empatamos).</li>
      <li><b>Gol:</b> +3. <b>Asistencia:</b> +2. <b>Jugador del partido:</b> +2.</li>
      <li><b>Portería en cero</b> (porteros): +3.</li>
      <li><b>Amarilla:</b> −0.5. <b>Roja:</b> −2.</li>
    </ul>
    <p>La puntuación (0 a 100) es <b>${pct(FC_POWER_WEIGHTS.form)}</b> forma reciente (sus últimos 4 partidos, el más reciente pesa más), <b>${pct(
      FC_POWER_WEIGHTS.season
    )}</b> su promedio de toda la temporada y <b>${pct(FC_POWER_WEIGHTS.attendance)}</b> asistencia. Quien lleva menos de la mitad de los partidos recibe un 20% de descuento. La flecha compara contra el ranking antes del último partido.</p>`;
  container.appendChild(how);
}

// ============================== CAIMAVLOGS ==============================
// Todo partido con `vlogUrl` (link de YouTube) es un vlog, numerado por fecha.
export function renderFcVlogs(container) {
  const title = document.createElement("h2");
  title.className = "page-title";
  title.innerHTML = 'Caima<span class="page-title-accent">vlogs</span> <i class="page-title-slashes" aria-hidden="true">///</i>';
  container.appendChild(title);

  const vlogs = FC_MATCHES.filter((m) => youtubeId(m.vlogUrl))
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? ""))
    .map((m, i) => ({ m, n: String(i + 1).padStart(3, "0"), id: youtubeId(m.vlogUrl) }))
    .reverse();
  const grid = document.createElement("div");
  grid.className = "vlog-grid";
  grid.innerHTML = vlogs.length
    ? vlogs
        .map(({ m, n, id }) => {
          const r = matchResult(m);
          return `
      <article class="vlog-card">
        <div class="vlog-card-video">
          <iframe src="https://www.youtube-nocookie.com/embed/${id}" title="Vlog #${n} vs ${escapeHtml(m.opponent ?? "")}" loading="lazy"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
            referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe>
        </div>
        <div class="vlog-card-body">
          <span class="vlog-card-number">Vlog #${n}</span>
          <h3 class="vlog-card-title">vs ${escapeHtml(m.opponent ?? "Rival")}</h3>
          <p class="vlog-card-meta">${escapeHtml(fmtDate(m.date, { day: "numeric", month: "long", year: "numeric" }))}${
            r ? ` · <span class="vlog-card-result vlog-card-result--${r}">${RESULT_LABEL[r]} ${m.goalsFor}-${m.goalsAgainst}</span>` : ""
          }</p>
          <a class="vlog-card-link" href="#/partidos/${encodeURIComponent(m.id)}">Ver partido <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></a>
        </div>
      </article>`;
        })
        .join("")
    : '<p class="subtitle">Todavía no hay vlogs. Pronto, desde la banca.</p>';
  container.appendChild(grid);
}

// ============================== WALLPAPERS ==============================
// El mismo armador del sóftbol (js/views/fanzone.js) con los jugadores y el
// escudo de FC. Se carga hasta que se abre (trae el dibujo de los flyers).
const FC_WALL_STYLES = [
  { id: "clasico", label: "Clásico", bg: "#111827", fg: "#ffffff", numberFg: "#d31245", logoSrc: "assets/logos/caimanes-fc-white.png", logoScale: 0.82, shadow: true, skin: 0.55 },
  { id: "moderno", label: "Moderno", bg: "#101012", fg: "#d31245", numberFg: "#ffffff", logoSrc: "assets/logo-futbol.png", logoScale: 0.82, logoSkin: 0.35, shadow: false, skin: 0.8 },
];

export function renderFcWallpapers(container) {
  import("../views/fanzone.js").then(({ renderFanzone }) => {
    if (!container.isConnected) return;
    renderFanzone(container, {
      players: FC_PLAYERS.map((p) => ({ id: p.id, name: p.name, number: p.number || null })),
      styles: FC_WALL_STYLES,
      storageKey: "caimanes-fc-wallpaper",
      filePrefix: "wallpaper-caimanes-fc",
      shareText: "Mi wallpaper de Caimanes F.C.",
    });
  });
}
