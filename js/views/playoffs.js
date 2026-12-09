import { PLAYOFFS, CURRENT_SEASON } from "../data.js";
import { playoffSeasonStatus, gameResult } from "../stats.js";
import { heading, escapeHtml } from "../ui.js";
import { playoffSeeds } from "./standing.js";

// "2026-09-15" -> "Martes 15 de septiembre". Mismo truco que ya usan
// js/views/resumen.js y js/views/juego.js (T00:00:00 evita que el string
// se interprete como UTC y se recorra un día en husos negativos).
function formatGameDate(dateStr) {
  const date = new Date(`${dateStr}T00:00:00`);
  const text = date.toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const ROUND_STATUS_LABEL = { en_curso: "En curso", ganada: "Ganada", perdida: "Perdida" };

const SEASON_STATUS = {
  en_curso: { label: "En curso", icon: "fa-hourglass-half", cls: "playoff-status--progress" },
  eliminados: { label: "Eliminados", icon: "fa-heart-crack", cls: "playoff-status--out" },
  campeones: { label: "¡Campeones!", icon: "fa-trophy", cls: "playoff-status--champ" },
};

const RESULT_LABEL = { W: "Victoria", L: "Derrota", T: "Empate" };

// Pinta el estatus + las tarjetas de ronda de UNA entrada de PLAYOFFS —
// exportada para que también la use "Temporadas anteriores"
// (js/views/temporadas.js) al mostrar cómo le fue en playoffs a una
// temporada pasada, sin duplicar este bloque.
export function renderPlayoffEntry(container, entry) {
  const seasonStatus = playoffSeasonStatus(entry);
  // Sin badge de "Eliminados" (a petición expresa) — la serie perdida ya
  // lo dice en su tarjeta. "En curso" y "¡Campeones!" sí se muestran.
  if (seasonStatus.status !== "eliminados") {
    const info = SEASON_STATUS[seasonStatus.status];
    const statusEl = document.createElement("div");
    statusEl.className = `playoff-season-status ${info.cls}`;
    statusEl.innerHTML = `<i class="fa-solid ${info.icon}"></i> ${info.label}`;
    container.appendChild(statusEl);
  }

  for (const { round, ourWins, theirWins, status } of seasonStatus.rounds) {
    const games = round.games ?? [];
    const gamesHtml = games.length
      ? games
          .map((g) => {
            const result = gameResult(g);
            const resultLabel = result ? RESULT_LABEL[result] ?? "" : "Pendiente";
            const score = g.scoreUs != null && g.scoreThem != null ? `${g.scoreUs}-${g.scoreThem}` : "";
            return `
              <a class="playoff-game-row" href="#/juegos/${g.id}">
                <span class="playoff-game-date">${formatGameDate(g.date)}</span>
                <span class="playoff-game-score">${score}</span>
                <span class="playoff-game-result">${resultLabel}</span>
              </a>
            `;
          })
          .join("")
      : '<p class="subtitle">Sin juegos capturados todavía.</p>';

    const card = document.createElement("div");
    card.className = "leader-card player-standalone-card playoff-round-card";
    card.innerHTML = `
      <i class="fa-solid fa-trophy leader-hero-watermark" aria-hidden="true"></i>
      <h3>${round.name}${round.isFinal ? ' <span class="badge badge-win">Final</span>' : ""}</h3>
      <p class="subtitle">vs ${round.opponent} · Serie ${ourWins}-${theirWins} · ${ROUND_STATUS_LABEL[status]}</p>
      <div class="playoff-games-list">${gamesHtml}</div>
    `;
    container.appendChild(card);
  }
}

// La llave: los primeros 8 del standing, 1.º vs 8.º, 2.º vs 7.º, 3.º vs 6.º
// y 4.º vs 5.º. Acomodados para que los que se cruzan en semifinal queden
// juntos (1-8 con 4-5, 2-7 con 3-6). Mientras no empiecen los playoffs es
// cómo quedaría si la temporada terminara hoy.
function renderBracket(container, started) {
  const seeds = playoffSeeds();
  if (seeds.length < 2) return;
  const n = seeds.length;
  const pairs = [];
  for (let i = 0; i < Math.floor(n / 2); i++) pairs.push([seeds[i], seeds[n - 1 - i]]);
  // Orden de llave (para 8: 1-8, 4-5, 2-7, 3-6).
  const order = n === 8 ? [0, 3, 1, 2] : pairs.map((_, i) => i);

  // Cada cruce: equipo · VS · equipo, con su lugar en el standing (sin
  // récord: parecía marcador).
  const side = (t) => `
    <div class="po-team${t.us ? " is-us" : ""}">
      <span class="po-seed">${t.pos}.º</span>
      <span class="po-name">${escapeHtml(t.team)}</span>
    </div>`;

  const h3 = document.createElement("h3");
  h3.className = "po-bracket-title";
  h3.innerHTML = `Cuartos de final${started ? "" : ' <span class="badge po-badge">Si terminara hoy</span>'}`;
  container.appendChild(h3);

  const grid = document.createElement("div");
  grid.className = "po-bracket";
  grid.innerHTML = order
    .map((i, k) => {
      const [a, b] = pairs[i];
      return `
        <div class="po-match${a.us || b.us ? " has-us" : ""}">
          <span class="po-match-label">Serie ${k + 1}</span>
          <div class="po-match-teams">${side(a)}<span class="po-vs">VS</span>${side(b)}</div>
        </div>`;
    })
    .join("");
  container.appendChild(grid);
}

export function renderPlayoffs(container) {
  heading(container, "Playoffs");

  // Solo la temporada actual — un playoff de una temporada pasada se ve
  // desde "Temporadas anteriores" (js/views/temporadas.js), no aquí.
  const entry = PLAYOFFS.find((p) => p.season === CURRENT_SEASON);
  const started = !!entry && entry.rounds.length > 0;
  renderBracket(container, started);
  if (!started) {
    const p = document.createElement("p");
    p.className = "subtitle";
    p.textContent = "Todavía no llegamos a playoffs esta temporada… pero ahí vamos.";
    container.appendChild(p);
    return;
  }

  renderPlayoffEntry(container, entry);
}
