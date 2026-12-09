// =====================================================================
// CAIMANES FC — fútbol. YA NO SE EDITA AQUÍ: los datos viven en Supabase
// (tablas fc_players, fc_matches y las llaves FC_* de site_data, ver
// supabase/v2.sql) y se editan desde admin.html → Fútbol. Este módulo los
// carga al abrir fc.html (ver js/remote-data.js) con los nombres de siempre.
//
// ---- Formato ----
// FC_TEAM: { name, sport, city, league, season, logo, logoWhite, instagram,
//   seasonStart? ("AAAA-MM-DD": arranque de la temporada, cuenta regresiva
//   del hero mientras no haya partidos capturados) }
// FC_POSITIONS: { POR: "Portero", DEF: "Defensa", MED: "Medio", DEL: "Delantero" }
// FC_PLAYERS: { id (sin espacios, sale en la URL), name, number, position
//   (POR/DEF/MED/DEL), photo, softbolId? (su id del sóftbol: medalla
//   "Two-Way"), captain?, seasons? }. Sin `photo` se le asigna solo el
//   siguiente personaje libre de FREE_CHARACTERS (abajo).
// FC_MATCHES: { id, date, time, opponent, venue, matchday, goalsFor,
//   goalsAgainst (null los dos = próximo), goals: [{ player, assist?, minute? }]
//   (player "og" = autogol del rival), cards: [{ player, type: "yellow"|"red" }],
//   lineup: [ids], positions?: { [id]: "POR"|"DEF"|"MED"|"DEL" } (en qué
//   jugó ese partido; sin dato, la de su perfil), mvp?, season? (número de
//   temporada; sin dato = 1ª), round? (liguilla: "Cuartos de final",
//   "Semifinal", "Final"), vlogUrl? (video de YouTube: sale en Caimavlogs) }
// FC_SPONSORS: [{ name, logo, url? }]
// FC_STANDINGS: { updated, teams: [{ pos, team, PJ, PG, PE, PP, GF, GC, PTS, us? }] }
//   (la de la temporada en curso). FC_STANDINGS_HISTORY: { [temporada]:
//   { updated, teams } } — la tabla final de cada temporada ya cerrada.
// FC_DUES_FEE: cuota por jugador. FC_DUES_PAID: { [FC_TEAM.season]: {
//   [id]: true | false | cantidad } } — independiente del sóftbol; quien no
//   aparece cuenta como pendiente. Se edita en admin.html → Fútbol → Pagos.
// =====================================================================
import { loadSnapshot, refill } from "../remote-data.js";

export const FC_TEAM = {};
export const FC_POSITIONS = {};
export const FC_PLAYERS = [];
export const FC_MATCHES = [];
export const FC_SPONSORS = [];
export const FC_STANDINGS = { updated: null, teams: [] };
export const FC_STANDINGS_HISTORY = {};
export const FC_DUES_PAID = {};
export let FC_DUES_FEE = 0;
export let FC_DATA_READY = false;

// Fotos de perfil del fútbol: personajes de Blue Lock, recortados en
// cuadrado en assets/players/fc/personajes/<personaje>.jpg. Son distintas a
// las del sóftbol a propósito, aunque el jugador juegue los dos deportes.
export const fcPhoto = (character) => `assets/players/fc/personajes/${character}.jpg`;

// Personajes libres para los jugadores que se vayan agregando, en un orden al
// azar ya fijo: quien no tenga `photo` toma solo el siguiente libre. Fuera de
// la lista: ego-jinpachi y teieri-anri (no son jugadores; quedan por si hay
// entrenador o mánager).
export const FREE_CHARACTERS = [
  "adam-blake",
  "itoshi-rin",
  "yukimiya-kenyu",
  "wanima-keisuke",
  "isagi-yoichi",
  "wanima-junichi",
  "barou-shouei",
  "nagi-seishiro",
  "tsurugi-zantetsu",
  "chigiri-hyoma",
  "kira-ryosuke",
  "kiyora-jin",
  "itoshi-sae",
  "aryu-jyubei",
  "kurona-ranze",
  "tokimitsu-aoshi",
  "shidou-ryusei",
  "hiori-yo",
  "ohkawa-hibiki",
  "otoya-eita",
  "bachira-meguru",
  "imamura-yudai",
  "gagamaru-gin",
  "nanase-nijiro",
  "pablo-cavazos",
  "dada-silva",
  "sendou-shuto",
  "julien-loki",
];

function apply(snap) {
  const site = snap?.site ?? {};
  refill(FC_TEAM, site.FC_TEAM);
  refill(FC_POSITIONS, site.FC_POSITIONS);
  refill(FC_PLAYERS, snap?.players);
  refill(FC_MATCHES, snap?.matches);
  refill(FC_SPONSORS, site.FC_SPONSORS);
  refill(FC_STANDINGS, site.FC_STANDINGS ?? { updated: null, teams: [] });
  FC_STANDINGS.teams ??= [];
  refill(FC_STANDINGS_HISTORY, site.FC_STANDINGS_HISTORY);
  refill(FC_DUES_PAID, site.FC_DUES_PAID);
  FC_DUES_FEE = site.FC_DUES_FEE ?? 0;

  // Jugadores sin foto: el siguiente personaje libre, sin repetir.
  const taken = new Set(FC_PLAYERS.map((p) => p.photo).filter(Boolean));
  const free = FREE_CHARACTERS.map(fcPhoto).filter((f) => !taken.has(f));
  for (const p of FC_PLAYERS) if (!p.photo && free.length) p.photo = free.shift();
}

export function applyFcSnapshot(snap) {
  apply(snap);
  FC_DATA_READY = true;
}

FC_DATA_READY = await loadSnapshot("fc_snapshot", "caimanes:data:futbol", apply);
