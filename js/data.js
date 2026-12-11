// Datos del sóftbol. YA NO SE EDITAN AQUÍ: viven en Supabase (tablas
// players, games y site_data, ver supabase/v2.sql) y se editan desde
// admin.html. Este módulo los carga al abrir el sitio (ver js/remote-data.js)
// y los expone con los mismos nombres de siempre, así que el resto del código
// los sigue importando igual (PLAYERS, GAMES, TEAM...).
//
// El `await` de abajo (top-level await) hace que todo módulo que importe este
// archivo espere a que los datos estén listos antes de correr.
//
// ---- Formato (el mismo de antes; útil para el editor de admin.html) ----
//
// TEAM: { name, season, league, seasonsInLeague, seasonsTotal, gamesInSeason,
//   leaguePosition, leagueTeams }. CURRENT_SEASON = TEAM.seasonsTotal.
// SEASONS: [{ year, league }], una por temporada (índice 0 = temporada 1).
//
// PLAYERS: { id: "p1", number, name, position, walkup?, seasons?, bio?,
//   birthdayMonth?, birthdayDay? }
//   number: número o texto ("00" con cero adelante); null = sin número.
//   position: "SS/LF/CF" (hasta 3). Códigos: P, C, 1B, 2B, 3B, SS, LF, CF, RF,
//     DH, UTIL, JC (cortesía, solo batea), JD (designado).
//   walkup: { title, artist, url? }. seasons: temporadas en las que estuvo.
//   position/walkup/bio/cumpleaños también los edita cada jugador desde su
//   perfil (set_my_player_fields en v2.sql).
// ROSTER: los de PLAYERS con CURRENT_SEASON en `seasons`.
//
// DUES_PAID: { [temporada]: { [playerId]: true | false | cantidad } } —
//   quien no aparece cuenta como pagado. "_discount": { [playerId]: 0.5 }
//   dentro de la temporada = ese jugador paga esa fracción de DUES_FEE
//   (ej. mitad de precio; Admin → Pagos, botón ½). Va aquí y no en otra
//   llave para que, igual que los pagos, solo se vea con sesión. DUES_FEE (inscripción por jugador),
//   GAME_COST (costo por juego), LEAGUE_FEE (inscripción a la liga),
//   PAYMENT_ACCOUNT: { bank, name, clabe }.
// INJURED / MANAGERS: ids (medallas "Fragile" y "Manager").
//
// GAMES: un objeto por juego jugado:
//   { id: "g17", season, date: "2026-12-10", time: "19:00", opponent,
//     weCloseBatting: true | false | null, scoreUs, scoreThem,
//     batting: [{ playerId, order, position, AB, H, "2B", "3B", HR, HRC, RBI,
//                 R, BB, SO, SB }],
//     pitching: [{ playerId, IP, H, R, ER, BB, SO, HR, decision: "W"|"L"|"SV" }],
//     fielding: [{ playerId, PO, A, E }],
//     outs: [{ playerId, GO, FO, LO, BO, RO, SAC }],
//     substitutions: [{ inning, type: "bateo"|"campo", playerOut, playerIn, position }],
//     replayUrl?, vlogUrl?, mvp? (MVP oficial; manda sobre el voto) }
//   IP en notación de béisbol: 4.2 = 4 entradas y 2 outs. HR = por la barda,
//   HRC = de campo (independientes). Un error que embasa cuenta como hit.
// PLAYOFFS: [{ season, rounds: [{ name, isFinal?, opponent?, games: [juego] }] }]
//   — los ids de sus juegos siguen la misma secuencia que GAMES.
// SCHEDULE: próximos juegos [{ id: "s6", date, time, opponent }].
// STANDINGS: { updated, teams: [{ pos, team, JJ, JG, JE, JP, CF, CC, us? }] }.
// STANDINGS_HISTORY: { [temporada]: STANDINGS al cierre }.
// SPONSORS: [{ name, logo, url? }] (logo: PNG negro transparente).
import { loadSnapshot, refill } from "./remote-data.js";

export const TEAM = {};
export const SEASONS = [];
export let CURRENT_SEASON = 0;
export const PLAYERS = [];
export const ROSTER = [];
export let DUES_FEE = 0;
export let GAME_COST = 0;
export let LEAGUE_FEE = 0;
export const PAYMENT_ACCOUNT = {};
export const DUES_PAID = {};
export const INJURED = [];
export const MANAGERS = [];
export const GAMES = [];
export const PLAYOFFS = [];
export const SCHEDULE = [];
export const STANDINGS = { updated: null, teams: [] };
export const STANDINGS_HISTORY = {};
export const SPONSORS = [];

// ¿Llegaron los datos? false = ni la base ni copia guardada (sin señal en la
// primera visita).
export let DATA_READY = false;

function apply(snap) {
  const site = snap?.site ?? {};
  refill(TEAM, site.TEAM);
  refill(SEASONS, site.SEASONS);
  CURRENT_SEASON = TEAM.seasonsTotal ?? SEASONS.length;
  refill(PLAYERS, snap?.players);
  refill(
    ROSTER,
    PLAYERS.filter((p) => p.seasons?.includes(CURRENT_SEASON))
  );
  DUES_FEE = site.DUES_FEE ?? 0;
  GAME_COST = site.GAME_COST ?? 0;
  LEAGUE_FEE = site.LEAGUE_FEE ?? 0;
  refill(PAYMENT_ACCOUNT, site.PAYMENT_ACCOUNT);
  refill(DUES_PAID, site.DUES_PAID);
  refill(INJURED, site.INJURED);
  refill(MANAGERS, site.MANAGERS);
  refill(GAMES, snap?.games);
  refill(PLAYOFFS, site.PLAYOFFS);
  refill(SCHEDULE, site.SCHEDULE);
  refill(STANDINGS, site.STANDINGS ?? { updated: null, teams: [] });
  STANDINGS.teams ??= [];
  refill(STANDINGS_HISTORY, site.STANDINGS_HISTORY);
  refill(SPONSORS, site.SPONSORS);
}

// Para admin.html: tras guardar, vuelve a aplicar lo que regrese la base.
export function applySoftbolSnapshot(snap) {
  apply(snap);
  DATA_READY = true;
}

DATA_READY = await loadSnapshot("softbol_snapshot", "caimanes:data:softbol", apply);
