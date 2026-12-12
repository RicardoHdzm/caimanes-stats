import { PLAYERS, GAMES, PLAYOFFS, CURRENT_SEASON } from "./data.js";

// Solo los juegos de TEMPORADA REGULAR de la temporada actual — lo que usan
// el récord del equipo y los juegos
// jugados para tener derecho a playoffs. Para stats de jugadores (que SÍ
// cuentan los playoffs) usa seasonStatGames() de abajo. El detalle de un
// juego puntual (link directo por id) y "Temporadas anteriores"
// (js/views/temporadas.js) siguen usando GAMES completo a propósito,
// filtrando por su propio número de temporada.
export function currentSeasonGames(games = GAMES) {
  return games.filter((g) => g.season === CURRENT_SEASON);
}

// Juegos de playoffs de una temporada, aplanados (ronda → juegos). Los
// juegos de PLAYOFFS no traen `season` propio (lo hereda la entrada), así
// que se les pone en una copia para que se comporten como los de GAMES.
export function playoffGamesOf(season) {
  return PLAYOFFS.filter((e) => e.season === season).flatMap((e) =>
    e.rounds.flatMap((r) => (r.games ?? []).map((g) => ({ ...g, season, playoff: true })))
  );
}

// Todos los juegos de todas las temporadas, regulares + playoffs (para
// stats de carrera, como la alineación sugerida de js/lineup.js).
export function allStatGames() {
  const seasons = [...new Set(PLAYOFFS.map((e) => e.season))];
  return [...GAMES, ...seasons.flatMap(playoffGamesOf)];
}

// Temporada regular + playoffs de una temporada (la actual por default) —
// lo que usan las stats de jugadores (Bateo, Pitcheo, Fildeo, perfil,
// medallas, líderes...): los playoffs también cuentan para los números de
// cada jugador, a petición expresa. El récord del equipo NO (ese es el de
// la tabla de la liga) — ver currentSeasonGames() arriba.
export function seasonStatGames(season = CURRENT_SEASON) {
  return [...GAMES.filter((g) => g.season === season), ...playoffGamesOf(season)];
}

// ---- Posiciones que se MUESTRAN de cada jugador ----
//
// A petición expresa, las posiciones que salen en Roster/perfil/Comparar
// ya no son fijas: se actualizan solas con las que MÁS ha jugado cada quien
// en la temporada actual (regular + playoffs), máximo 3. Cada juego cuenta
// una vez por posición, sumando: su `position` en `batting`, "P" si aparece
// en `pitching`, y la posición de una sustitución en la que entró. JD y JC
// cuentan SOLO para lo que se muestra (Roster, perfil, Comparar — a petición
// expresa, si los ha jugado); el motor de alineación (js/lineup.js) los
// ignora porque ahí solo importan las 9 de campo. Empates: primero las del orden
// registrado (data.js / perfil), luego el orden de campo. Sin juegos esta
// temporada (arranque de temporada) se usan los de la temporada anterior
// en la que jugó (ver displayPositions).
const FIELD_POSITIONS = ["P", "C", "1B", "2B", "3B", "SS", "LF", "CF", "RF"];
const SHOWN_POSITIONS = [...FIELD_POSITIONS, "JD", "JC"];
const MAX_SHOWN_POSITIONS = 3;

export function playedPositionCounts(games, { withDH = false } = {}) {
  const allowed = withDH ? SHOWN_POSITIONS : FIELD_POSITIONS;
  const counts = new Map(); // playerId -> Map(posición -> juegos)
  for (const game of games) {
    const seen = new Set();
    const add = (playerId, pos) => {
      if (!playerId || !allowed.includes(pos)) return;
      const key = `${playerId}|${pos}`;
      if (seen.has(key)) return;
      seen.add(key);
      if (!counts.has(playerId)) counts.set(playerId, new Map());
      const m = counts.get(playerId);
      m.set(pos, (m.get(pos) ?? 0) + 1);
    };
    for (const line of game.batting ?? []) add(line.playerId, line.position);
    for (const line of game.pitching ?? []) add(line.playerId, "P");
    for (const sub of game.substitutions ?? []) {
      // Un cambio de bateo solo cuenta si entró como JD/JC (los de campo, siempre).
      if (sub.type === "campo" || (withDH && (sub.position === "JD" || sub.position === "JC"))) add(sub.playerIn, sub.position);
    }
  }
  return counts;
}

// Conteos por temporada, de la actual hacia atrás — se calculan una sola vez
// por carga de página (GAMES no cambia en vivo).
const positionCountsBySeason = new Map();
function positionCountsOf(season, withDH) {
  const key = `${season}|${withDH}`;
  if (!positionCountsBySeason.has(key)) positionCountsBySeason.set(key, playedPositionCounts(seasonStatGames(season), { withDH }));
  return positionCountsBySeason.get(key);
}

// "2B/CF/SS" para mostrar — `registered` es la cadena registrada (override
// del perfil o la de data.js), que se usa para desempatar y como último
// respaldo. Si el jugador todavía no juega esta temporada (arranque de
// temporada), se toman las más jugadas de la temporada MÁS RECIENTE en la
// que sí jugó; solo si nunca ha jugado un juego capturado se muestra la
// registrada. `withDH`: incluir JD/JC (Roster, perfil, Comparar).
// `fallback: false`: sin juegos en el campo regresa "" en vez de la
// registrada — el motor de alineación lo usa para que alguien que nunca ha
// jugado una posición no se quede con ella solo por tenerla registrada.
export function displayPositions(playerId, registered = "", { withDH = false, fallback = true } = {}) {
  let counts = null;
  for (let season = CURRENT_SEASON; season >= 1 && !counts?.size; season--) {
    counts = positionCountsOf(season, withDH).get(playerId) ?? null;
  }
  if (!counts || counts.size === 0) return fallback ? registered ?? "" : "";
  const regOrder = (registered ?? "").split("/").map((v) => v.trim());
  const tieRank = (pos) => {
    const i = regOrder.indexOf(pos);
    return i >= 0 ? i : 100 + SHOWN_POSITIONS.indexOf(pos);
  };
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || tieRank(a[0]) - tieRank(b[0]))
    .slice(0, MAX_SHOWN_POSITIONS)
    .map(([pos]) => pos)
    .join("/");
}

// ---- helpers de entradas pitcheadas (notación .1 = 1 out, .2 = 2 outs) ----
export function ipToOuts(ip) {
  const whole = Math.floor(ip);
  const frac = Math.round((ip - whole) * 10);
  return whole * 3 + frac;
}

export function outsToIp(outs) {
  const whole = Math.floor(outs / 3);
  const rem = outs % 3;
  return Number(`${whole}.${rem}`);
}

function div(num, den) {
  return den > 0 ? num / den : 0;
}

function fmt3(n) {
  return n.toFixed(3).replace(/^0\./, ".");
}

function emptyBatting() {
  return { G: 0, AB: 0, H: 0, "2B": 0, "3B": 0, HR: 0, HRC: 0, RBI: 0, R: 0, BB: 0, SO: 0, SB: 0 };
}

function emptyPitching() {
  return { G: 0, outs: 0, H: 0, R: 0, ER: 0, BB: 0, SO: 0, HR: 0, W: 0, L: 0, SV: 0 };
}

function emptyFielding() {
  return { G: 0, PO: 0, A: 0, E: 0 };
}

function emptyOuts() {
  return { G: 0, GO: 0, FO: 0, LO: 0, BO: 0, RO: 0, SAC: 0 };
}

export function playerName(playerId) {
  return PLAYERS.find((p) => p.id === playerId)?.name ?? playerId;
}

// Apariciones al plato (AB + BB) mínimas por juego del equipo para entrar a
// los líderes de promedio. Sin un mínimo, quien jugó un solo juego de 2-2
// encabeza la tabla por encima de quien lleva toda la temporada bateando.
// La regla real de las ligas grandes es 3.1 por juego, pero es para partidos
// de 9 entradas — aquí se juega a 7, así que se escala por esa proporción:
// 3.1 × (7/9) ≈ 2.4.
export const PA_PER_GAME_TO_QUALIFY = 2.4;

export function minPlateAppearances(games = GAMES) {
  return Math.ceil(games.length * PA_PER_GAME_TO_QUALIFY);
}

export function battingTotals(games = GAMES) {
  const totals = new Map();
  for (const game of games) {
    for (const line of game.batting ?? []) {
      const t = totals.get(line.playerId) ?? emptyBatting();
      t.G += 1;
      t.AB += line.AB ?? 0;
      t.H += line.H ?? 0;
      t["2B"] += line["2B"] ?? 0;
      t["3B"] += line["3B"] ?? 0;
      t.HR += line.HR ?? 0;
      t.HRC += line.HRC ?? 0;
      t.RBI += line.RBI ?? 0;
      t.R += line.R ?? 0;
      t.BB += line.BB ?? 0;
      t.SO += line.SO ?? 0;
      t.SB += line.SB ?? 0;
      totals.set(line.playerId, t);
    }
  }
  const minPA = minPlateAppearances(games);
  return [...totals.entries()].map(([playerId, t]) => {
    const homers = t.HR + t.HRC; // ambos valen 4 bases, aunque se lideran por separado
    const singles = t.H - t["2B"] - t["3B"] - homers;
    const TB = singles + 2 * t["2B"] + 3 * t["3B"] + 4 * homers;
    const PA = t.AB + t.BB;
    const AVG = div(t.H, t.AB);
    const OBP = div(t.H + t.BB, t.AB + t.BB);
    const SLG = div(TB, t.AB);
    return {
      playerId,
      name: playerName(playerId),
      ...t,
      PA,
      qualified: PA >= minPA,
      AVG: fmt3(AVG),
      OBP: fmt3(OBP),
      SLG: fmt3(SLG),
      OPS: fmt3(OBP + SLG),
    };
  });
}

// innings por juego usadas para escalar la efectividad (softbol = 7)
export function pitchingTotals(games = GAMES, inningsPerGame = 7) {
  const totals = new Map();
  for (const game of games) {
    for (const line of game.pitching ?? []) {
      const t = totals.get(line.playerId) ?? emptyPitching();
      t.G += 1;
      t.outs += ipToOuts(line.IP ?? 0);
      t.H += line.H ?? 0;
      t.R += line.R ?? 0;
      t.ER += line.ER ?? 0;
      t.BB += line.BB ?? 0;
      t.SO += line.SO ?? 0;
      t.HR += line.HR ?? 0;
      if (line.decision === "W") t.W += 1;
      if (line.decision === "L") t.L += 1;
      if (line.decision === "SV") t.SV += 1;
      totals.set(line.playerId, t);
    }
  }
  return [...totals.entries()].map(([playerId, t]) => {
    const ip = outsToIp(t.outs);
    const ipReal = t.outs / 3;
    const ERA = ipReal > 0 ? (t.ER * inningsPerGame) / ipReal : 0;
    const WHIP = ipReal > 0 ? (t.BB + t.H) / ipReal : 0;
    return {
      playerId,
      name: playerName(playerId),
      ...t,
      IP: ip.toFixed(1),
      ERA: ERA.toFixed(2),
      WHIP: WHIP.toFixed(2),
    };
  });
}

export function fieldingTotals(games = GAMES) {
  const totals = new Map();
  for (const game of games) {
    for (const line of game.fielding ?? []) {
      const t = totals.get(line.playerId) ?? emptyFielding();
      t.G += 1;
      t.PO += line.PO ?? 0;
      t.A += line.A ?? 0;
      t.E += line.E ?? 0;
      totals.set(line.playerId, t);
    }
  }
  return [...totals.entries()].map(([playerId, t]) => {
    const chances = t.PO + t.A + t.E;
    const FPCT = div(t.PO + t.A, chances);
    return {
      playerId,
      name: playerName(playerId),
      ...t,
      FPCT: fmt3(FPCT),
    };
  });
}

// Cómo lo sacaron, más allá del ponche (SO, que ya vive en battingTotals) —
// tabla propia (ver `outs` en cada juego de js/data.js) porque no todo out
// es al bat: BO (out en base) y RO (out de regla) pueden pasar sin turno de
// por medio. `TOTAL` suma los 6 tipos de esta tabla; para "cuántas veces lo
// sacaron en total" hay que sumarle además el SO de battingTotals.
export function outsTotals(games = GAMES) {
  const totals = new Map();
  for (const game of games) {
    for (const line of game.outs ?? []) {
      const t = totals.get(line.playerId) ?? emptyOuts();
      t.G += 1;
      t.GO += line.GO ?? 0;
      t.FO += line.FO ?? 0;
      t.LO += line.LO ?? 0;
      t.BO += line.BO ?? 0;
      t.RO += line.RO ?? 0;
      t.SAC += line.SAC ?? 0;
      totals.set(line.playerId, t);
    }
  }
  return [...totals.entries()].map(([playerId, t]) => ({
    playerId,
    name: playerName(playerId),
    ...t,
    TOTAL: t.GO + t.FO + t.LO + t.BO + t.RO + t.SAC,
  }));
}

// Un juego puede no tener marcador todavía (scoreUs/scoreThem null) si ya
// sabemos si ganamos o perdimos pero no el número exacto; en ese caso se usa
// el campo `result` ("W"/"L"/"T") y no se suma a carreras a favor/en contra.
// En qué lugar del equipo va un jugador en una estadística, dentro de una
// lista ya calculada (battingTotals/pitchingTotals/fieldingTotals). Usado
// en su propio perfil para mostrarle su posición entre sus compañeros (ver
// js/views/jugador.js) — nunca en el de alguien más, así cada quien solo ve
// la suya. `dir` "desc" = más alto es mejor (default, ej. HR); "asc" = más
// bajo es mejor (ej. ERA, errores). Empates comparten lugar (1, 2, 2, 4...).
// null si el jugador no está en la lista o si es el único (un "#1 de 1" no
// dice nada).
export function rankAmong(list, playerId, key, dir = "desc") {
  if (list.length <= 1) return null;
  const mine = list.find((row) => row.playerId === playerId);
  if (!mine) return null;
  const myValue = Number(mine[key]);
  const isBetter = dir === "asc" ? (v) => v < myValue : (v) => v > myValue;
  const place = list.filter((row) => isBetter(Number(row[key]))).length + 1;
  return { place, of: list.length };
}

// MVP de un juego: el oficial de data.js (`mvp`) — pero un juego PERDIDO
// no tiene MVP (a petición expresa): ni se muestra ni cuenta para "MVP x
// N", Starboy o los MVPs de la temporada. El dato se queda en data.js tal
// cual; solo no se usa. null si no hay.
export function gameMvp(g) {
  if (!g?.mvp || gameResult(g) === "L") return null;
  return g.mvp;
}

// Un juego perdido no lleva sección de MVP (ni votación).
export function gameHasMvp(g) {
  return gameResult(g) !== "L";
}

export function gameResult(g) {
  if (g.scoreUs != null && g.scoreThem != null) {
    if (g.scoreUs > g.scoreThem) return "W";
    if (g.scoreUs < g.scoreThem) return "L";
    return "T";
  }
  return g.result ?? null;
}

// Estado de una serie de playoffs (mejor de 3, ver PLAYOFFS en data.js):
// cuenta victorias/derrotas de round.games con gameResult() de arriba.
// "ganada"/"perdida" en cuanto alguien llega a 2 — un empate no cuenta para
// ninguno de los dos lados (no debería pasar en un playoff, pero por si
// las dudas no se cuenta como victoria de nadie).
export function playoffStatus(round) {
  const games = round.games ?? [];
  let ourWins = 0;
  let theirWins = 0;
  for (const g of games) {
    const result = gameResult(g);
    if (result === "W") ourWins++;
    else if (result === "L") theirWins++;
  }
  const status = ourWins >= 2 ? "ganada" : theirWins >= 2 ? "perdida" : "en_curso";
  return { ourWins, theirWins, status };
}

// Estado de playoffs de una temporada completa (una entrada de PLAYOFFS):
// recorre sus rondas en orden — la primera que se pierde termina la
// temporada ("eliminados"); si la última ronda (o la marcada `isFinal`) se
// gana, la temporada queda "campeones". Sin ronda perdida ni final ganada
// todavía: "en_curso" (avanzando ronda a ronda conforme se juega). Todo
// derivado en vivo de los juegos capturados — nada que declarar a mano
// aparte de `isFinal` en la ronda que corresponda.
export function playoffSeasonStatus(entry) {
  const rounds = entry?.rounds ?? [];
  const roundStatuses = rounds.map((round) => ({ round, ...playoffStatus(round) }));
  const lost = roundStatuses.find((r) => r.status === "perdida");
  if (lost) return { status: "eliminados", rounds: roundStatuses };
  const wonFinal = roundStatuses.find((r) => r.round.isFinal && r.status === "ganada");
  if (wonFinal) return { status: "campeones", rounds: roundStatuses };
  return { status: "en_curso", rounds: roundStatuses };
}

// Racha activa: cuántos juegos seguidos (contando desde el más reciente hacia
// atrás) tienen el mismo resultado. null si no hay juegos con resultado.
export function currentStreak(games = GAMES) {
  const known = [...games].filter((g) => gameResult(g) != null).sort((a, b) => a.date.localeCompare(b.date));
  if (known.length === 0) return null;
  const lastResult = gameResult(known[known.length - 1]);
  let count = 0;
  for (let i = known.length - 1; i >= 0; i--) {
    if (gameResult(known[i]) !== lastResult) break;
    count++;
  }
  return { type: lastResult, count };
}

// Cuántos juegos de la temporada jugó cada jugador (aparece en bateo,
// pitcheo o fildeo de ese juego), sin contar dos veces el mismo juego.
export function gamesPlayedByPlayer(games = GAMES) {
  const counts = new Map();
  for (const game of games) {
    const ids = new Set([
      ...(game.batting ?? []).map((l) => l.playerId),
      ...(game.pitching ?? []).map((l) => l.playerId),
      ...(game.fielding ?? []).map((l) => l.playerId),
    ]);
    for (const id of ids) {
      counts.set(id, (counts.get(id) ?? 0) + 1);
    }
  }
  return counts;
}

// Racha de juegos SEGUIDOS jugados (medalla "Ironman", ver js/views/
// jugador.js) — a diferencia de hitStreaks(), aquí no hay "juego sin turnos
// que no cuenta ni a favor ni en contra": CADA juego de la temporada es un
// checkpoint (apareció en bateo/pitcheo/fildeo, o no), así que faltar a uno
// corta la racha aunque haya jugado antes y después.
export function attendanceStreaks(games = GAMES) {
  const ordered = [...games].sort((a, b) => a.date.localeCompare(b.date));
  const gameRosters = ordered.map(
    (game) =>
      new Set([
        ...(game.batting ?? []).map((l) => l.playerId),
        ...(game.pitching ?? []).map((l) => l.playerId),
        ...(game.fielding ?? []).map((l) => l.playerId),
      ])
  );
  const result = [];
  for (const player of PLAYERS) {
    let current = 0;
    let longest = 0;
    for (const roster of gameRosters) {
      if (roster.has(player.id)) {
        current += 1;
        longest = Math.max(longest, current);
      } else {
        current = 0;
      }
    }
    if (longest > 0) {
      result.push({ playerId: player.id, name: playerName(player.id), longest, current, active: current === longest && current > 0 });
    }
  }
  return result;
}

// ---- récords de temporada ----

// Mejor marca individual en un solo juego. Devuelve TODOS los que empatan en
// la marca, no el primero que se encontró: si dos jugadores tienen el récord,
// los dos lo tienen.
//
// `refine` (opcional) afina el empate quedándose con los de menor valor según
// esa función — ej. a mismos hits, gana quien los hizo en menos turnos. Los
// que sobreviven están empatados de verdad.
function bestInGame(games, listKey, valueFn, refine) {
  let best = 0;
  let entries = [];
  for (const game of games) {
    for (const line of game[listKey] ?? []) {
      const value = valueFn(line);
      if (value <= 0) continue;
      if (value > best) {
        best = value;
        entries = [];
      }
      if (value === best) {
        entries.push({ playerId: line.playerId, name: playerName(line.playerId), line, game });
      }
    }
  }
  if (entries.length === 0) return null;
  if (refine && entries.length > 1) {
    const bestRefined = Math.min(...entries.map(refine));
    entries = entries.filter((e) => refine(e) === bestRefined);
  }
  return { value: best, entries };
}

// 2do/3er lugar de una métrica por juego, para el mismo tipo de tarjeta que
// bestInGame arriba pero excluyendo a quien ya es dueño del récord
// (`excludeIds`). Un jugador aparece una sola vez, con su mejor marca en un
// solo juego (si hizo 3 en un juego y 2 en otro, solo cuenta el de 3) —
// mismo criterio de "un renglón por jugador" que ya usan battingTotals /
// pitchingTotals para los líderes de temporada.
function runnersUpInGame(games, listKey, valueFn, excludeIds, limit = 2) {
  const bestByPlayer = new Map();
  for (const game of games) {
    for (const line of game[listKey] ?? []) {
      const value = valueFn(line);
      if (value <= 0 || excludeIds.has(line.playerId)) continue;
      const current = bestByPlayer.get(line.playerId);
      if (!current || value > current.value) {
        bestByPlayer.set(line.playerId, { playerId: line.playerId, name: playerName(line.playerId), value });
      }
    }
  }
  return [...bestByPlayer.values()].sort((a, b) => b.value - a.value).slice(0, limit);
}

// Todos los que comparten el récord, por nombre: "Fulano, Mengano y Zutano".
// Nadie se queda en un "y N más" — si empataron, aparecen.
function namesLabel(entries) {
  const names = entries.map((e) => e.name);
  if (names.length === 1) return names[0];
  return `${names.slice(0, -1).join(", ")} y ${names[names.length - 1]}`;
}

// Racha de juegos seguidos con al menos un hit. Solo cuentan los juegos en
// que el jugador tuvo turnos: si no bateó, la racha no se corta ni avanza.
// `active` = la racha sigue viva (llega hasta su último juego con turnos).
export function hitStreaks(games = GAMES) {
  const ordered = [...games].sort((a, b) => a.date.localeCompare(b.date));
  const byPlayer = new Map();

  for (const game of ordered) {
    for (const line of game.batting ?? []) {
      if ((line.AB ?? 0) <= 0) continue;
      const state = byPlayer.get(line.playerId) ?? { current: 0, longest: 0 };
      if ((line.H ?? 0) > 0) {
        state.current += 1;
        state.longest = Math.max(state.longest, state.current);
      } else {
        state.current = 0;
      }
      byPlayer.set(line.playerId, state);
    }
  }

  return [...byPlayer.entries()]
    .filter(([, s]) => s.longest > 0)
    .map(([playerId, s]) => ({
      playerId,
      name: playerName(playerId),
      longest: s.longest,
      current: s.current,
      active: s.current === s.longest && s.current > 0,
    }));
}

// Récords de la temporada, ya formateados para pintarse como tarjetas.
// Solo se incluye `playerId`/`gameId` cuando hay un único dueño del récord;
// con empate la tarjeta no lleva a ningún lado porque no hay a quién
// apuntar, pero `playerIds` sigue trayendo a todos los empatados (sin
// duplicados) para poder mostrar sus fotos aunque no haya un solo dueño —
// vacío en los récords de equipo, que no son de ningún jugador en
// particular. `runnersUp` trae hasta 2 renglones de 2do/3er lugar
// ({ playerId?, name, value }) — sin `playerId` en los récords de equipo,
// donde el 2do/3er lugar es otro juego, no otro jugador.
// `final: true` (temporada ya cerrada): ninguna racha "sigue activa".
export function seasonRecords(games = GAMES, { final = false } = {}) {
  const records = [];
  const gameLabel = (g) => `vs ${g.opponent} · ${g.date}`;

  function pushRecord({ icon, label, unit, listKey, valueFn, refine, detailSuffix }) {
    const best = bestInGame(games, listKey, valueFn, refine);
    if (!best) return;
    const solo = best.entries.length === 1 ? best.entries[0] : null;
    const excludeIds = new Set(best.entries.map((e) => e.playerId));
    const runnersUp = runnersUpInGame(games, listKey, valueFn, excludeIds).map((e) => ({
      playerId: e.playerId,
      name: e.name,
      value: `${e.value} ${unit}`,
    }));
    records.push({
      icon,
      label,
      value: `${best.value} ${unit}`,
      detail: namesLabel(best.entries) + (solo && detailSuffix ? detailSuffix(solo) : ""),
      note: solo ? gameLabel(solo.game) : `${best.entries.length} jugadores empatados`,
      playerId: solo?.playerId,
      playerIds: [...excludeIds],
      runnersUp,
    });
  }

  pushRecord({
    icon: "fa-baseball-bat-ball",
    label: "Más hits en un juego",
    unit: "H",
    listKey: "batting",
    valueFn: (l) => l.H ?? 0,
    // A mismos hits, gana quien necesitó menos turnos.
    refine: (e) => e.line.AB ?? 0,
    detailSuffix: (e) => ` — ${e.line.H} de ${e.line.AB ?? 0}`,
  });

  pushRecord({
    icon: "fa-tornado",
    label: "Más impulsadas en un juego",
    unit: "RBI",
    listKey: "batting",
    valueFn: (l) => l.RBI ?? 0,
  });

  pushRecord({
    icon: "fa-bomb",
    label: "Más home runs en un juego",
    unit: "HR",
    listKey: "batting",
    // Los dos tipos valen lo mismo aquí: cuatro bases es cuatro bases.
    valueFn: (l) => (l.HR ?? 0) + (l.HRC ?? 0),
    detailSuffix: (e) => (e.line.HRC ? ` (${e.line.HRC} de campo)` : ""),
  });

  pushRecord({
    icon: "fa-person-running",
    label: "Más robos en un juego",
    unit: "SB",
    listKey: "batting",
    valueFn: (l) => l.SB ?? 0,
  });

  pushRecord({
    icon: "fa-baseball",
    label: "Más ponches en un juego",
    unit: "K",
    listKey: "pitching",
    valueFn: (l) => l.SO ?? 0,
    detailSuffix: (e) => ` — ${e.line.IP ?? 0} IP`,
  });

  const streaks = hitStreaks(games);
  if (streaks.length > 0) {
    const longest = Math.max(...streaks.map((s) => s.longest));
    const tied = streaks.filter((s) => s.longest === longest);
    const solo = tied.length === 1 ? tied[0] : null;
    const anyActive = tied.some((s) => s.active);
    const runnersUp = streaks
      .filter((s) => s.longest !== longest)
      .sort((a, b) => b.longest - a.longest)
      .slice(0, 2)
      .map((s) => ({ playerId: s.playerId, name: s.name, value: `${s.longest} juego${s.longest === 1 ? "" : "s"}` }));
    records.push({
      icon: "fa-fire",
      label: "Racha de hits más larga",
      value: `${longest} juego${longest === 1 ? "" : "s"}`,
      detail: namesLabel(tied),
      note: solo
        ? solo.active && !final
          ? "Sigue activa"
          : "Ya terminó"
        : `${tied.length} empatados${anyActive && !final ? ", sigue activa" : ""}`,
      playerId: solo?.playerId,
      playerIds: tied.map((s) => s.playerId),
      runnersUp,
    });
  }

  // Récords del equipo, no de un jugador: la mejor marca del marcador en un
  // solo juego. `pick` decide si gana el número más alto o el más bajo.
  // Los juegos sin marcador capturado quedan fuera; si no, un null contaría
  // como cero y sería siempre el mínimo.
  function pushTeamRecord({ icon, label, unit, key, pick }) {
    const scored = games.filter((g) => g[key] != null);
    if (scored.length === 0) return;
    const values = scored.map((g) => g[key]);
    const best = pick === "min" ? Math.min(...values) : Math.max(...values);
    const tied = scored.filter((g) => g[key] === best);
    const solo = tied.length === 1 ? tied[0] : null;
    // Sin jugador que retratar (es un récord de equipo): el 2do/3er lugar
    // es el siguiente mejor/peor juego, no otro jugador.
    const rest = scored
      .filter((g) => g[key] !== best)
      .sort((a, b) => (pick === "min" ? a[key] - b[key] : b[key] - a[key]));
    const runnersUp = rest.slice(0, 2).map((g) => ({ name: `vs ${g.opponent}`, value: `${g[key]} ${unit}` }));
    records.push({
      icon,
      label,
      value: `${best} ${unit}`,
      detail: solo ? `vs ${solo.opponent}` : `${tied.length} juegos empatados`,
      note: solo ? solo.date : tied.map((g) => g.opponent).join(", "),
      gameId: solo?.id,
      runnersUp,
    });
  }

  pushTeamRecord({ icon: "fa-bolt", label: "Más carreras del equipo", unit: "C", key: "scoreUs", pick: "max" });
  pushTeamRecord({ icon: "fa-shield-halved", label: "Menos carreras permitidas", unit: "C", key: "scoreThem", pick: "min" });

  return records;
}

export function teamRecord(games = GAMES) {
  let W = 0, L = 0, T = 0, RF = 0, RA = 0;
  for (const g of games) {
    if (g.scoreUs != null && g.scoreThem != null) {
      RF += g.scoreUs;
      RA += g.scoreThem;
    }
    const result = gameResult(g);
    if (result === "W") W += 1;
    else if (result === "L") L += 1;
    else if (result === "T") T += 1;
  }
  return { W, L, T, RF, RA, G: games.length };
}

// Stats del equipo completo (todas las líneas juntas, no por jugador).
export function teamBattingTotals(games = GAMES) {
  let AB = 0, H = 0, B2 = 0, B3 = 0, HR = 0, HRC = 0, RBI = 0, R = 0, BB = 0, SO = 0, SB = 0;
  for (const game of games) {
    for (const line of game.batting ?? []) {
      AB += line.AB ?? 0;
      H += line.H ?? 0;
      B2 += line["2B"] ?? 0;
      B3 += line["3B"] ?? 0;
      HR += line.HR ?? 0;
      HRC += line.HRC ?? 0;
      RBI += line.RBI ?? 0;
      R += line.R ?? 0;
      BB += line.BB ?? 0;
      SO += line.SO ?? 0;
      SB += line.SB ?? 0;
    }
  }
  const homers = HR + HRC;
  const singles = H - B2 - B3 - homers;
  const TB = singles + 2 * B2 + 3 * B3 + 4 * homers;
  const AVG = div(H, AB);
  const OBP = div(H + BB, AB + BB);
  const SLG = div(TB, AB);
  return {
    AB, H, "2B": B2, "3B": B3, HR, HRC, RBI, R, BB, SO, SB,
    AVG: fmt3(AVG), OBP: fmt3(OBP), SLG: fmt3(SLG), OPS: fmt3(OBP + SLG),
  };
}

export function teamPitchingTotals(games = GAMES, inningsPerGame = 7) {
  let outs = 0, H = 0, R = 0, ER = 0, BB = 0, SO = 0, HR = 0;
  for (const game of games) {
    for (const line of game.pitching ?? []) {
      outs += ipToOuts(line.IP ?? 0);
      H += line.H ?? 0;
      R += line.R ?? 0;
      ER += line.ER ?? 0;
      BB += line.BB ?? 0;
      SO += line.SO ?? 0;
      HR += line.HR ?? 0;
    }
  }
  const ipReal = outs / 3;
  const ERA = ipReal > 0 ? (ER * inningsPerGame) / ipReal : 0;
  const WHIP = ipReal > 0 ? (BB + H) / ipReal : 0;
  return { IP: outsToIp(outs).toFixed(1), H, R, ER, BB, SO, HR, ERA: ERA.toFixed(2), WHIP: WHIP.toFixed(2) };
}

export function teamFieldingTotals(games = GAMES) {
  let PO = 0, A = 0, E = 0;
  for (const game of games) {
    for (const line of game.fielding ?? []) {
      PO += line.PO ?? 0;
      A += line.A ?? 0;
      E += line.E ?? 0;
    }
  }
  const chances = PO + A + E;
  return { PO, A, E, FPCT: fmt3(div(PO + A, chances)) };
}

// ---- Power Ranking ----
//
// Quién viene más fuerte AHORA (a petición expresa) — no quién tiene las
// mejores stats acumuladas (para eso están Líderes y Récords). Se recalcula
// solo con cada juego capturado.
//
// 1) Aporte por juego (gameImpact): bateo — hit +1, doble +1 extra, triple
//    +2 extra, HR (o HR de campo) +3 extra, impulsada +1, carrera / robada /
//    base por bolas +0.5, ponche −0.5; fildeo — out hecho (PO) +0.15,
//    asistencia +0.25, error −0.5 (antes −1 y sin contar outs; a petición
//    expresa);
//    pitcheo — +0.5 por entrada, victoria +2, salvamento +1, carrera limpia
//    −0.5; MVP oficial del juego +2.
// 2) Puntuación 0-100: 60% forma reciente (promedio de sus últimos 4 juegos,
//    el más reciente pesa 40/30/20/10) + 30% su promedio de toda la
//    temporada — los dos escalados contra el mejor del equipo — + 10%
//    asistencia (juegos jugados de los capturados).
// 3) Entran todos los que han jugado al menos un juego (antes se pedían 2;
//    a petición expresa, dejaba fuera a muchos al inicio). Quien lleva menos
//    de la mitad de los juegos recibe un 20% de descuento, para que un solo
//    buen partido no lo ponga arriba de alguien constante.
// El movimiento (▲/▼) compara contra el ranking SIN el último juego.
export const POWER_WEIGHTS = { form: 0.6, season: 0.3, attendance: 0.1 };
const FORM_WEIGHTS = [0.4, 0.3, 0.2, 0.1];

const byGameDate = (a, b) => a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? "");

// Aporte de cada jugador en un juego → Map(playerId → puntos). Solo
// aparecen quienes jugaron (bateo, pitcheo o fildeo).
export function gameImpact(game) {
  const pts = new Map();
  const add = (id, n) => pts.set(id, (pts.get(id) ?? 0) + n);
  for (const b of game.batting ?? []) {
    const hr = (b.HR ?? 0) + (b.HRC ?? 0);
    add(
      b.playerId,
      (b.H ?? 0) + (b["2B"] ?? 0) + 2 * (b["3B"] ?? 0) + 3 * hr + (b.RBI ?? 0) + 0.5 * ((b.R ?? 0) + (b.SB ?? 0) + (b.BB ?? 0)) - 0.5 * (b.SO ?? 0)
    );
  }
  for (const f of game.fielding ?? []) add(f.playerId, 0.15 * (f.PO ?? 0) + 0.25 * (f.A ?? 0) - 0.5 * (f.E ?? 0));
  for (const p of game.pitching ?? []) {
    const decision = p.decision === "W" ? 2 : p.decision === "SV" ? 1 : 0;
    add(p.playerId, 0.5 * (ipToOuts(p.IP ?? 0) / 3) + decision - 0.5 * (p.ER ?? 0));
  }
  const mvp = gameMvp(game);
  if (mvp && pts.has(mvp)) add(mvp, 2);
  return pts;
}

function rankFromGames(games) {
  const ordered = [...games].sort(byGameDate);
  const perPlayer = new Map(); // id → [{ game, pts }] en orden
  for (const g of ordered) {
    for (const [id, pts] of gameImpact(g)) {
      if (!perPlayer.has(id)) perPlayer.set(id, []);
      perPlayer.get(id).push({ game: g, pts });
    }
  }
  const rows = [];
  for (const [playerId, list] of perPlayer) {
    if (!PLAYERS.some((p) => p.id === playerId)) continue;
    const recent = list.slice(-4).reverse();
    const used = FORM_WEIGHTS.slice(0, recent.length);
    const form = recent.reduce((sum, r, i) => sum + r.pts * used[i], 0) / used.reduce((a, b) => a + b, 0);
    const seasonAvg = list.reduce((sum, r) => sum + r.pts, 0) / list.length;
    rows.push({ playerId, name: playerName(playerId), games: list.length, form, seasonAvg, last: list[list.length - 1] });
  }
  const maxForm = Math.max(0.0001, ...rows.map((r) => r.form));
  const maxSeason = Math.max(0.0001, ...rows.map((r) => r.seasonAvg));
  for (const r of rows) {
    const formPct = Math.max(0, r.form) / maxForm;
    const seasonPct = Math.max(0, r.seasonAvg) / maxSeason;
    const attendance = ordered.length ? r.games / ordered.length : 0;
    const raw = 100 * (POWER_WEIGHTS.form * formPct + POWER_WEIGHTS.season * seasonPct + POWER_WEIGHTS.attendance * attendance);
    r.score = Math.round(attendance < 0.5 ? raw * 0.8 : raw);
  }
  rows.sort((a, b) => b.score - a.score || b.form - a.form || a.name.localeCompare(b.name));
  rows.forEach((r, i) => (r.rank = i + 1));
  return rows;
}

// Ranking de la temporada (regular + playoffs). Cada fila: { playerId, name,
// rank, score (0-100), games, form, seasonAvg, last: { game, pts }, prevRank
// (null si no estaba), move (lugares que subió; negativo = bajó) }.
// `early`: true si van menos de 4 juegos (el ranking todavía brinca mucho).
export function powerRanking(season = CURRENT_SEASON) {
  const games = seasonStatGames(season).filter((g) => g.date);
  const now = rankFromGames(games);
  const ordered = [...games].sort(byGameDate);
  const prev = ordered.length > 1 ? rankFromGames(ordered.slice(0, -1)) : [];
  const prevRank = new Map(prev.map((r) => [r.playerId, r.rank]));
  for (const r of now) {
    r.prevRank = prevRank.get(r.playerId) ?? null;
    r.move = r.prevRank == null ? null : r.prevRank - r.rank;
  }
  return { rows: now, gamesCount: ordered.length, lastGame: ordered[ordered.length - 1] ?? null, early: ordered.length < 4 };
}
