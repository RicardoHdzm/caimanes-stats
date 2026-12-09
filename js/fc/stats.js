// Cálculos de CAIMANES FC a partir de js/fc/data.js.
import { FC_PLAYERS, FC_MATCHES } from "./data.js";

// "2026-11-17" de hoy en la hora local (no UTC).
export function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export const isPlayed = (m) => m.goalsFor != null && m.goalsAgainst != null;

// Temporada de un partido (`season` en js/fc/data.js); sin dato es la 1ª.
export const matchSeason = (m) => Number(m.season) || 1;

// La temporada en curso: la más alta que tenga partidos capturados.
export function currentSeason() {
  return Math.max(1, ...FC_MATCHES.map(matchSeason));
}

// Temporadas con al menos un partido, de la más nueva a la más vieja.
export function seasonsList() {
  return [...new Set([currentSeason(), ...FC_MATCHES.map(matchSeason)])].sort((a, b) => b - a);
}

// Partido de liguilla: trae `round` ("Cuartos de final", "Semifinal", "Final").
export const isLiguilla = (m) => !!m.round;

// Jugador del partido: el que puso el admin (`mvp`) o, si no, el que ganó
// la votación ya cerrada (`votedMvp`, lo pone js/fc/votes.js).
export const matchMvp = (m) => m.mvp || m.votedMvp || null;

// Quién jugó un partido: alineación + quien anotó, asistió o vio tarjeta.
export function appearedIn(m) {
  const ids = new Set(m.lineup ?? []);
  for (const g of m.goals ?? []) {
    if (g.player && g.player !== "og") ids.add(g.player);
    if (g.assist) ids.add(g.assist);
  }
  for (const c of m.cards ?? []) ids.add(c.player);
  return ids;
}

export function matchResult(m) {
  if (!isPlayed(m)) return null;
  return m.goalsFor > m.goalsAgainst ? "W" : m.goalsFor < m.goalsAgainst ? "L" : "T";
}

// Partidos jugados de una temporada (la actual si no se dice; `null` = de
// todas), del más reciente al más viejo.
export function playedMatches(season = currentSeason()) {
  return FC_MATCHES.filter((m) => isPlayed(m) && (season == null || matchSeason(m) === season)).sort(
    (a, b) => b.date.localeCompare(a.date) || (b.time ?? "").localeCompare(a.time ?? "")
  );
}

export function upcomingMatches() {
  const today = localToday();
  return FC_MATCHES.filter((m) => !isPlayed(m) && m.date >= today).sort(
    (a, b) => a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? "")
  );
}

export function findMatch(id) {
  return FC_MATCHES.find((m) => m.id === id) ?? null;
}

export function findPlayer(id) {
  return FC_PLAYERS.find((p) => p.id === id) ?? null;
}

export function playerName(id) {
  if (id === "og") return "Autogol";
  return findPlayer(id)?.name ?? id ?? "";
}

// Récord del equipo: PJ, G, E, P, GF, GC, DIF, PTS (3 por victoria, 1 por empate).
export function teamRecord(matches = playedMatches()) {
  const r = { PJ: 0, G: 0, E: 0, P: 0, GF: 0, GC: 0 };
  for (const m of matches) {
    if (!isPlayed(m)) continue;
    r.PJ++;
    r.GF += m.goalsFor;
    r.GC += m.goalsAgainst;
    const res = matchResult(m);
    if (res === "W") r.G++;
    else if (res === "L") r.P++;
    else r.E++;
  }
  r.DIF = r.GF - r.GC;
  r.PTS = r.G * 3 + r.E;
  r.cleanSheets = matches.filter((m) => isPlayed(m) && m.goalsAgainst === 0).length;
  return r;
}

// Números por jugador: PJ, goles, asistencias, tarjetas, MVPs y (porteros)
// porterías en cero.
export function playerStats(matches = playedMatches()) {
  const rows = new Map(
    FC_PLAYERS.map((p) => [
      p.id,
      { playerId: p.id, name: p.name, number: p.number, position: p.position, PJ: 0, G: 0, A: 0, TA: 0, TR: 0, MVP: 0, CS: 0 },
    ])
  );
  const row = (id) => rows.get(id);
  for (const m of matches) {
    if (!isPlayed(m)) continue;
    for (const id of appearedIn(m)) {
      const r = row(id);
      if (!r) continue;
      r.PJ++;
      // Portero en ESE partido (positions) o, si no se capturó, por su perfil.
      if (m.goalsAgainst === 0 && (m.positions?.[id] ?? r.position) === "POR") r.CS++;
    }
    for (const g of m.goals ?? []) {
      if (row(g.player)) row(g.player).G++;
      if (g.assist && row(g.assist)) row(g.assist).A++;
    }
    for (const c of m.cards ?? []) {
      const r = row(c.player);
      if (!r) continue;
      if (c.type === "red") r.TR++;
      else r.TA++;
    }
    const mvp = matchMvp(m);
    if (mvp && row(mvp)) row(mvp).MVP++;
  }
  return [...rows.values()];
}

// Top N por una llave (G, A, MVP...), sin los que traen 0.
export function leaders(key, n = 5, matches) {
  return playerStats(matches)
    .filter((r) => r[key] > 0)
    .sort((a, b) => b[key] - a[key] || a.PJ - b.PJ || a.name.localeCompare(b.name))
    .slice(0, n);
}

// Partidos en los que apareció un jugador (para su perfil), de la temporada
// actual (o la que se pida; `null` = de todas).
export function matchesOfPlayer(id, season) {
  return playedMatches(season).filter((m) => appearedIn(m).has(id));
}

// Lo que hizo un jugador en un partido.
export function lineIn(m, id) {
  const cards = (m.cards ?? []).filter((c) => c.player === id);
  return {
    G: (m.goals ?? []).filter((g) => g.player === id).length,
    A: (m.goals ?? []).filter((g) => g.assist === id).length,
    TA: cards.filter((c) => c.type !== "red").length,
    TR: cards.filter((c) => c.type === "red").length,
    MVP: matchMvp(m) === id ? 1 : 0,
    CS: m.goalsAgainst === 0 && (m.positions?.[id] ?? findPlayer(id)?.position) === "POR" ? 1 : 0,
  };
}

// Racha vigente del equipo (W/L/T seguidos desde el último partido).
export function currentStreak(matches = playedMatches()) {
  const list = [...matches].sort((a, b) => b.date.localeCompare(a.date));
  if (!list.length) return null;
  const type = matchResult(list[0]);
  let count = 0;
  for (const m of list) {
    if (matchResult(m) !== type) break;
    count++;
  }
  return { type, count };
}

// ---- Power Ranking: quién viene más fuerte ahora ----
// Mismo esquema que el del sóftbol (powerRanking en js/stats.js): puntos por
// partido, 60% forma (últimos 4, el más reciente pesa más), 30% promedio de
// la temporada y 10% asistencia; con menos de la mitad de los partidos, 20%
// de descuento. La flecha compara contra el ranking antes del último partido.
export const FC_POWER_WEIGHTS = { form: 0.6, season: 0.3, attendance: 0.1 };
const FORM_WEIGHTS = [0.4, 0.3, 0.2, 0.1];

export function matchImpact(m) {
  const pts = new Map();
  const won = matchResult(m) === "W";
  const tied = matchResult(m) === "T";
  for (const id of appearedIn(m)) {
    const l = lineIn(m, id);
    pts.set(id, 1 + l.G * 3 + l.A * 2 + l.MVP * 2 + l.CS * 3 + (won ? 1 : tied ? 0.5 : 0) - l.TA * 0.5 - l.TR * 2);
  }
  return pts;
}

function rankFromMatches(matches) {
  const ordered = [...matches].sort((a, b) => a.date.localeCompare(b.date));
  const perPlayer = new Map();
  for (const m of ordered) {
    for (const [id, pts] of matchImpact(m)) {
      if (!perPlayer.has(id)) perPlayer.set(id, []);
      perPlayer.get(id).push({ match: m, pts });
    }
  }
  const rows = [];
  for (const [playerId, list] of perPlayer) {
    if (!findPlayer(playerId)) continue;
    const recent = list.slice(-4).reverse();
    const used = FORM_WEIGHTS.slice(0, recent.length);
    const form = recent.reduce((sum, r, i) => sum + r.pts * used[i], 0) / used.reduce((a, b) => a + b, 0);
    const seasonAvg = list.reduce((sum, r) => sum + r.pts, 0) / list.length;
    rows.push({ playerId, name: playerName(playerId), games: list.length, form, seasonAvg, last: list[list.length - 1] });
  }
  const maxForm = Math.max(0.0001, ...rows.map((r) => r.form));
  const maxSeason = Math.max(0.0001, ...rows.map((r) => r.seasonAvg));
  for (const r of rows) {
    const attendance = ordered.length ? r.games / ordered.length : 0;
    const raw =
      100 *
      (FC_POWER_WEIGHTS.form * (Math.max(0, r.form) / maxForm) +
        FC_POWER_WEIGHTS.season * (Math.max(0, r.seasonAvg) / maxSeason) +
        FC_POWER_WEIGHTS.attendance * attendance);
    r.score = Math.round(attendance < 0.5 ? raw * 0.8 : raw);
  }
  rows.sort((a, b) => b.score - a.score || b.form - a.form || a.name.localeCompare(b.name));
  rows.forEach((r, i) => (r.rank = i + 1));
  return rows;
}

export function fcPowerRanking(season = currentSeason()) {
  const matches = playedMatches(season).reverse();
  const now = rankFromMatches(matches);
  const prev = matches.length > 1 ? rankFromMatches(matches.slice(0, -1)) : [];
  const prevRank = new Map(prev.map((r) => [r.playerId, r.rank]));
  for (const r of now) {
    r.prevRank = prevRank.get(r.playerId) ?? null;
    r.move = r.prevRank == null ? null : r.prevRank - r.rank;
  }
  return { rows: now, matchesCount: matches.length, early: matches.length < 4 };
}
