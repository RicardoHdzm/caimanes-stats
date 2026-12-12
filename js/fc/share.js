// Imágenes para compartir de CAIMANES FC: arma los datos y abre la ventanita
// de js/flyers.js (fcNextMatchFlyer, fcResultFlyer, fcLineupFlyer,
// fcPlayerFlyer, standingsFlyer). Ese módulo se carga hasta que se toca un
// botón: también trae los datos del sóftbol y aquí no hacen falta para nada
// más.
import { FC_TEAM, FC_SPONSORS, FC_STANDINGS } from "./data.js";
import { matchSeason, matchMvp, lineIn, findPlayer, currentSeason } from "./stats.js";
import { fmtDate } from "./ui.js";
import { ordinalTemporada } from "../ui.js";

export const fcBrand = () => ({ key: "fc", logo: FC_TEAM.logo || "assets/logo-futbol.png", sponsors: FC_SPONSORS });

export const seasonTitle = (n = currentSeason()) => `${ordinalTemporada(n)} Temporada`;
const league = () => (FC_TEAM.league ?? "").toUpperCase();

const slug = (str) =>
  String(str ?? "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

// Botón "Compartir" (mismo que shareButton de js/flyers.js, sin cargarlo).
export function shareRow(onClick, label = "Compartir") {
  const row = document.createElement("div");
  row.className = "share-flyer-row";
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "share-flyer-btn";
  btn.innerHTML = `<i class="fa-solid fa-share-nodes"></i> ${label}`;
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    e.preventDefault();
    onClick();
  });
  row.appendChild(btn);
  return row;
}

async function open(makerName, data, filename, shareText) {
  const flyers = await import("../flyers.js");
  flyers.openFlyer((format, color) => flyers[makerName](data, format, color), filename, shareText);
}

// "JORNADA 3 · 1RA TEMPORADA" / "SEMIFINAL · 1RA TEMPORADA".
function matchTitle(m) {
  const what = m.round ? m.round : m.matchday ? `Jornada ${m.matchday}` : "C.F. Caimanes";
  return `${what} · ${seasonTitle(matchSeason(m))}`.toUpperCase();
}

export function shareNextMatch(m) {
  return open(
    "fcNextMatchFlyer",
    {
      brand: fcBrand(),
      header: { title: matchTitle(m), league: league() },
      opponent: m.opponent,
      date: m.date,
      time: m.time,
      venue: m.venue,
    },
    `proximo-partido-caimanes-fc-${m.date}`,
    `Próximo partido: C.F. Caimanes vs ${m.opponent ?? "Rival"}`
  );
}

export function shareResult(m) {
  const counts = new Map();
  for (const g of m.goals ?? []) {
    const name = g.player === "og" ? "Autogol" : findPlayer(g.player)?.name ?? g.player;
    counts.set(name, (counts.get(name) ?? 0) + 1);
  }
  const scorers = [...counts.entries()].map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count);
  const mvpId = matchMvp(m);
  const mvpPlayer = mvpId ? findPlayer(mvpId) : null;
  let mvp = null;
  if (mvpPlayer) {
    const l = lineIn(m, mvpPlayer.id);
    const tiles = [
      { value: l.G, label: l.G === 1 ? "GOL" : "GOLES" },
      { value: l.A, label: "ASISTENCIAS" },
    ];
    if (l.CS) tiles.push({ value: "✓", label: "EN CERO" });
    mvp = { name: mvpPlayer.name, photo: mvpPlayer.photo, tiles: tiles.filter((t) => t.value) };
  }
  const cards = m.cards ?? [];
  return open(
    "fcResultFlyer",
    {
      brand: fcBrand(),
      header: {
        title: matchTitle(m),
        sub: fmtDate(m.date, { weekday: "long", day: "numeric", month: "long" }).toUpperCase(),
        league: league(),
      },
      goalsFor: m.goalsFor,
      goalsAgainst: m.goalsAgainst,
      opponent: m.opponent,
      scorers,
      mvp,
      team: [
        { value: m.goalsFor, label: "GOLES A FAVOR" },
        { value: m.goalsAgainst, label: "GOLES EN CONTRA" },
        { value: cards.filter((c) => c.type !== "red").length, label: "AMARILLAS" },
        { value: cards.filter((c) => c.type === "red").length, label: "ROJAS" },
      ],
    },
    `resultado-caimanes-fc-vs-${slug(m.opponent)}-${m.date}`,
    `C.F. Caimanes ${m.goalsFor}-${m.goalsAgainst} ${m.opponent ?? ""}`
  );
}

// `spots`: [{ x, y, pos, player }] (ver js/fc/alineacion.js).
// `ideal`: false para la del generador del admin (la de un partido).
export function shareLineup(formation, spots, ideal = true) {
  return open(
    "fcLineupFlyer",
    {
      brand: fcBrand(),
      header: { title: seasonTitle().toUpperCase(), sub: ideal ? "ALINEACIÓN IDEAL" : "ALINEACIÓN", league: league() },
      formation,
      spots: spots.map((s) => ({ x: s.x, y: s.y, pos: s.pos, name: s.player?.name ?? "", number: s.player?.number ?? "" })),
    },
    `alineacion${ideal ? "-ideal" : ""}-caimanes-fc-${formation}`,
    `Alineación${ideal ? " ideal" : ""} del C.F. Caimanes (${formation})`
  );
}

// `s`: su fila de playerStats (js/fc/stats.js) de la temporada.
export function sharePlayer(p, s) {
  const keeper = p.position === "POR";
  const tiles = [
    { value: s.G, label: "GOLES" },
    { value: s.A, label: "ASISTENCIAS" },
    { value: s.G + s.A, label: "GOLES + ASIST." },
    { value: s.MVP, label: "MVP" },
  ];
  const second = [
    ...(keeper ? [{ value: s.CS, label: "EN CERO" }] : []),
    { value: s.TA, label: "AMARILLAS" },
    { value: s.TR, label: "ROJAS" },
  ];
  return open(
    "fcPlayerFlyer",
    {
      brand: fcBrand(),
      header: { title: "ESTADÍSTICAS", sub: seasonTitle().toUpperCase(), league: league() },
      player: { name: p.name, number: p.number, photo: p.photo },
      bandText: `${s.PJ} ${s.PJ === 1 ? "PARTIDO JUGADO" : "PARTIDOS JUGADOS"}`,
      sections: [
        { label: "ATAQUE", tiles },
        { label: keeper ? "PORTERÍA Y DISCIPLINA" : "DISCIPLINA", tiles: second },
      ],
    },
    `stats-${slug(p.name)}-caimanes-fc`,
    `${p.name} — ${seasonTitle()} del C.F. Caimanes`
  );
}

// Plantilla: `players` ya en orden; `groupLabel` si hay un filtro puesto.
export function shareRoster(players, groupLabel = "") {
  return open(
    "rosterFlyer",
    {
      title: seasonTitle().toUpperCase(),
      league: league(),
      sub: groupLabel,
      bigTitle: "PLANTILLA",
      players,
      brand: fcBrand(),
    },
    `plantilla-caimanes-fc${groupLabel ? `-${slug(groupLabel)}` : ""}`,
    "Plantilla del C.F. Caimanes"
  );
}

export function shareStandings(rows) {
  const dateLabel = FC_STANDINGS.updated ? `al ${fmtDate(FC_STANDINGS.updated, { day: "numeric", month: "long" })}` : "";
  return open(
    "standingsFlyer",
    {
      title: seasonTitle().toUpperCase(),
      league: league(),
      dateLabel,
      teams: [...rows].sort((a, b) => (a.pos ?? 99) - (b.pos ?? 99)),
      columns: [
        { key: "PJ" },
        { key: "PG" },
        { key: "PE" },
        { key: "PP" },
        { key: "GF" },
        { key: "GC" },
        { key: "DIF", diff: true },
        { key: "PTS", strong: true },
      ],
      brand: fcBrand(),
    },
    `tabla-caimanes-fc${FC_STANDINGS.updated ? `-${FC_STANDINGS.updated}` : ""}`,
    "Tabla de posiciones — C.F. Caimanes"
  );
}
