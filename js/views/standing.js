import { STANDINGS, TEAM, CURRENT_SEASON } from "../data.js";
import { heading, renderSortableTable, renderGlossary } from "../ui.js";
import { openFlyer, shareButton, standingsFlyer } from "../flyers.js";

function formatDate(dateStr) {
  const date = new Date(`${dateStr}T00:00:00`);
  const text = date.toLocaleDateString("es-MX", { day: "numeric", month: "long", year: "numeric" });
  return text;
}

// Diferencia de carreras (CF - CC) de cada equipo.
function withDiff(teams) {
  return teams.map((t) => ({ ...t, DIF: (Number(t.CF) || 0) - (Number(t.CC) || 0) }));
}

// Orden de la tabla actual (a petición expresa): más juegos ganados, luego
// menos perdidos y, si siguen empatados, la mejor diferencia de carreras
// (después más carreras a favor). El lugar (pos) se vuelve a numerar
// corrido con ese orden. Las tablas finales de temporadas pasadas se
// muestran tal como las publicó la liga.
export function rankedTeams(standings) {
  return withDiff(standings?.teams ?? [])
    .sort((a, b) => b.JG - a.JG || a.JP - b.JP || b.DIF - a.DIF || b.CF - a.CF || a.pos - b.pos)
    .map((t, i) => ({ ...t, pos: i + 1 }));
}

// Lugar de Caimanes en la temporada en curso: de la tabla (ya ordenada) si
// está capturada; si no, el que se puso a mano en TEAM.
export function currentLeaguePosition() {
  const teams = rankedTeams(STANDINGS);
  const us = teams.find((t) => t.us);
  return us ? { pos: us.pos, teams: teams.length } : { pos: TEAM.leaguePosition, teams: TEAM.leagueTeams };
}

// Cuántos clasifican a playoffs: los primeros 8 del standing (TEAM.playoffTeams
// en Datos si algún día cambia). Ver la llave en js/views/playoffs.js.
export const playoffTeamsCount = () => Number(TEAM.playoffTeams) || 8;

// Los clasificados de la temporada en curso, en orden (1.º, 2.º...).
export function playoffSeeds() {
  return rankedTeams(STANDINGS).slice(0, playoffTeamsCount());
}

const signed = (n) => (n > 0 ? `+${n}` : String(n));

// La tabla en sí, sin el <h2> — exportada para que "Temporadas anteriores"
// (js/views/temporadas.js) también la use con STANDINGS_HISTORY[n] en vez
// de STANDINGS (la de la temporada actual, ver js/data.js). `emptyMessage`
// es distinto en cada caso: aquí siempre es "todavía no se ha capturado"
// (puede llegar en cualquier momento); en una temporada ya cerrada el
// mensaje correcto es otro (esa tabla ya no va a llegar).
// `rank`: reordenar con rankedTeams (solo la temporada en curso).
export function renderStandingsTable(container, standings, emptyMessage = "Todavía no se ha capturado la tabla de posiciones.", { rank = false } = {}) {
  const teams = rank ? rankedTeams(standings) : withDiff(standings?.teams ?? []);

  if (teams.length === 0) {
    const p = document.createElement("p");
    p.className = "subtitle";
    p.textContent = emptyMessage;
    container.appendChild(p);
    return;
  }

  if (standings.updated) {
    const p = document.createElement("p");
    p.className = "subtitle";
    p.textContent = rank ? `Actualizada al ${formatDate(standings.updated)}.` : `Como la publicó la liga al ${formatDate(standings.updated)}.`;
    container.appendChild(p);
  }

  // Compartir la tabla como imagen (solo la de la temporada en curso, ver
  // standingsFlyer en js/flyers.js).
  if (rank) {
    const dateLabel = standings.updated ? `al ${formatDate(standings.updated).replace(/ de \d{4}$/, "")}` : "";
    const shareRow = document.createElement("div");
    shareRow.className = "share-flyer-row";
    shareRow.appendChild(
      shareButton(() =>
        openFlyer(
          (format, color) => standingsFlyer({ dateLabel, teams }, format, color),
          `standing-temporada-${CURRENT_SEASON}${standings.updated ? `-${standings.updated}` : ""}`,
          "Tabla de posiciones — Caimanes de Villas"
        )
      )
    );
    container.appendChild(shareRow);
  }

  const columns = [
    { key: "pos", label: "#", full: "Lugar en la tabla", numeric: true, sticky: true },
    { key: "team", label: "Equipo", sticky: true },
    { key: "JJ", label: "JJ", full: "Juegos jugados", numeric: true },
    { key: "JG", label: "JG", full: "Juegos ganados", numeric: true },
    { key: "JE", label: "JE", full: "Juegos empatados", numeric: true },
    { key: "JP", label: "JP", full: "Juegos perdidos", numeric: true },
    { key: "CF", label: "CF", full: "Carreras a favor", numeric: true },
    { key: "CC", label: "CC", full: "Carreras en contra", numeric: true },
    { key: "DIF", label: "DIF", full: "Diferencia de carreras (CF - CC)", numeric: true, render: (v) => signed(v) },
  ];

  const tableEl = document.createElement("div");
  container.appendChild(tableEl);

  // Temporada en curso: los que hoy clasifican a playoffs llevan una barra
  // verde y una línea punteada debajo del último (ver .standings-in).
  const cut = rank && teams.length > playoffTeamsCount() ? playoffTeamsCount() : 0;
  renderSortableTable(tableEl, {
    columns,
    rows: teams,
    defaultSort: "pos",
    defaultDir: 1,
    rowClass: (row) =>
      [row.us ? "standings-us" : "", cut && row.pos <= cut ? "standings-in" : "", cut && row.pos === cut ? "standings-cutoff" : ""].filter(Boolean).join(" "),
  });
  if (cut) {
    container.insertAdjacentHTML(
      "beforeend",
      `<p class="standings-legend"><span class="standings-legend-mark" aria-hidden="true"></span> Clasifican a playoffs (los primeros ${cut})</p>`
    );
  }

  renderGlossary(container, columns);
}

export function renderStanding(container) {
  heading(container, "Tabla de posiciones");
  renderStandingsTable(container, STANDINGS, undefined, { rank: true });
}
