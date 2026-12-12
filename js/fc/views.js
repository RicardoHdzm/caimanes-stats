// Vistas de CAIMANES FC (fc.html). Reusan las clases de la portada y de las
// tablas del softbol para que los dos sitios se vean como uno solo.
import { FC_TEAM, FC_PLAYERS, FC_POSITIONS, FC_STANDINGS, FC_MATCHES, FC_SPONSORS } from "./data.js";
import { fitSponsorLogo } from "../sponsors.js";
import { FC_MEDALS, FC_TOTAL_MEDALS, fcMedalsFor, hasMedal, medalHtml } from "./medals.js";
import {
  playedMatches,
  upcomingMatches,
  findMatch,
  findPlayer,
  playerName,
  teamRecord,
  playerStats,
  leaders,
  matchResult,
  matchesOfPlayer,
  isPlayed,
  localToday,
  matchMvp,
  matchSeason,
  appearedIn,
  lineIn,
} from "./stats.js";
import { shareRow, shareNextMatch, shareResult, sharePlayer, shareStandings, shareRoster, seasonTitle } from "./share.js";
import { openVoteMatch, tally, myVote, castFcVote, removeFcVote } from "./votes.js";
import { youtubeId } from "../ui.js";
import { fcLogoHtml, sectionHead, matchCardHtml, emptyState, fmtDate, RESULT_LABEL, rivalInitials } from "./ui.js";
import { escapeHtml, heading, renderSortableTable, renderGlossary, renderAvatar, formatGameTime, ordinalTemporada, twoLineName } from "../ui.js";
import { getCurrentPlayerId, isAdmin, getSession, requireSession } from "../auth.js";
import { mountPushSwitch } from "../push.js";

const POSITION_ORDER = ["POR", "DEF", "MED", "DEL"];

// Avatar: la foto que subió si hay, si no su número (o iniciales).
const avatar = (p, size, opts) => renderAvatar({ name: p.name, number: p.number, photo: p.photo }, size, opts);

function playerLink(id) {
  const p = findPlayer(id);
  if (!p) return escapeHtml(playerName(id));
  return `<a href="#/jugador/${encodeURIComponent(p.id)}">${escapeHtml(p.name)}</a>`;
}

function gameStart(m) {
  const [h, min] = (m.time ?? "20:00").split(":").map(Number);
  const [y, mo, d] = m.date.split("-").map(Number);
  return new Date(y, mo - 1, d, h, min);
}

function countdownText(m) {
  const ms = gameStart(m) - Date.now();
  if (ms <= 0) return "¡En juego!";
  const secs = Math.floor(ms / 1000);
  const d = Math.floor(secs / 86400);
  const h = Math.floor((secs % 86400) / 3600);
  const min = Math.floor((secs % 3600) / 60);
  const s = secs % 60;
  return `${d ? `${d}d ` : ""}${h}h ${min}m ${String(s).padStart(2, "0")}s`;
}

// ============================== INICIO ==============================
export function renderFcHome(container) {
  const next = upcomingMatches()[0] ?? null;
  const played = playedMatches();
  const last = next ? null : played[0] ?? null;
  const lastRes = last ? matchResult(last) : null;
  const rec = teamRecord(played);
  // "Liga Colegio Sinaloa · 1ra Temporada" (sin FC_TEAM.season, la
  // temporada sale de los partidos, ver seasonTitle en js/fc/share.js).
  const leagueLine = FC_TEAM.league ? `${FC_TEAM.league} · ${FC_TEAM.season || seasonTitle()}` : "";
  const gameDay = next?.date === localToday();
  // Sin partido próximo capturado y antes del arranque de la temporada
  // (FC_TEAM.seasonStart, "AAAA-MM-DD"; si no está, el 1 de enero de 2027):
  // el hero cuenta los días que faltan.
  const seasonStart = { date: FC_TEAM.seasonStart || "2027-01-01", time: "00:00" };
  const preseason = !next && gameStart(seasonStart) > Date.now();

  const root = document.createElement("div");
  root.className = "home fc-home";
  root.innerHTML = `
    <section class="home-hero home-hero--fc">
      <div class="fc-pitch" aria-hidden="true"></div>
      <!-- assets/hero-futbol.mp4 = copia ligera de assets/soccer-hero.mp4 (720p,
           24 fps, sin audio, ~4.9 MB en vez de 99 MB), igual que el del softbol. -->
      <video class="home-hero-video" src="assets/hero-futbol.mp4" poster="assets/hero-futbol-poster.jpg" autoplay muted loop playsinline preload="auto" aria-hidden="true"></video>
      <div class="home-hero-bg" aria-hidden="true"></div>
      <div class="home-hero-content">
        ${fcLogoHtml(220, "home-hero-logo fc-hero-logo")}
        <h1 class="home-hero-name">CF Caimanes</h1>
        <!-- Subtítulo: el patrocinador principal. -->
        <p class="home-hero-tag">Jerseyhub</p>
        ${leagueLine ? `<p class="home-hero-league">${escapeHtml(leagueLine)}</p>` : ""}
        <div class="home-hero-ctas">
          <a href="#/plantilla" class="home-btn home-btn--solid">Conoce al equipo</a>
          <a href="#/partidos" class="home-btn home-btn--ghost">${next ? "Próximos partidos" : "Partidos"}</a>
        </div>
      </div>
      ${
        preseason
          ? `
        <div class="home-next home-next--season">
          <span class="home-next-label">Cuenta regresiva</span>
          <span class="home-next-match">Arranca la <em>temporada</em> ${seasonStart.date.slice(0, 4)}</span>
          ${FC_TEAM.seasonStart ? `<span class="home-next-when">${escapeHtml(fmtDate(seasonStart.date, { weekday: "long", day: "numeric", month: "long", year: "numeric" }))}</span>` : ""}
          <span class="home-next-countdown" id="fc-countdown">${countdownText(seasonStart)}</span>
        </div>`
          : next
          ? `
        <div class="home-next${gameDay ? " home-next--gameday" : ""}">
          <a class="home-next-link" href="#/partidos/${encodeURIComponent(next.id)}" aria-label="Ver partido"></a>
          <span class="home-next-label">${gameDay ? "Hoy · Día de partido" : "Próximo partido"}</span>
          <span class="home-next-match">Caimanes <em>vs</em> ${escapeHtml(next.opponent ?? "Rival")}</span>
          <span class="home-next-when">${escapeHtml(fmtDate(next.date, { weekday: "long", day: "numeric", month: "long" }))}${next.time ? ` · ${formatGameTime(next.time)}` : ""}</span>
          <span class="home-next-countdown" id="fc-countdown">${countdownText(next)}</span>
        </div>`
          : last
            ? `
        <div class="home-next home-next--last home-next--${lastRes}">
          <a class="home-next-link" href="#/partidos/${encodeURIComponent(last.id)}" aria-label="Ver partido"></a>
          <span class="home-next-label">Último partido · ${RESULT_LABEL[lastRes]}</span>
          <span class="home-next-match">Caimanes <em>vs</em> ${escapeHtml(last.opponent ?? "Rival")}</span>
          <span class="home-next-when">${escapeHtml(fmtDate(last.date, { weekday: "long", day: "numeric", month: "long" }))}</span>
          <span class="home-next-countdown home-next-score">${last.goalsFor}<small>–</small>${last.goalsAgainst}</span>
        </div>`
            : ""
      }
    </section>

    <section class="home-stats">
      <div class="home-stat"><b>${rec.PJ}</b><span>Partidos jugados</span></div>
      <div class="home-stat"><b>${rec.G}</b><span>Victorias</span></div>
      <div class="home-stat"><b>${rec.GF}</b><span>Goles a favor</span></div>
      <div class="home-stat"><b>${rec.cleanSheets}</b><span>Porterías en cero</span></div>
    </section>

    <div class="home-marquee" aria-hidden="true">
      <div class="home-marquee-track">
        ${Array.from({ length: 8 }, () => `<span>CF Caimanes</span><span class="home-marquee-accent">#CaimaGol</span><span>Fútbol</span><span class="home-marquee-accent">#Caimanation</span>`).join("")}
      </div>
    </div>
  `;

  // ---- Partidos: próximos + últimos 4 ----
  const cards = [...upcomingMatches(), ...played.slice(0, 4)].map(matchCardHtml);
  const games = document.createElement("section");
  games.className = "home-section";
  games.innerHTML = `
    ${sectionHead("Nuestros", "partidos", "PARTIDOS")}
    ${cards.length ? `<div class="home-match-grid">${cards.join("")}</div>` : emptyState("fa-futbol", "La temporada está por comenzar.")}
  `;
  root.appendChild(games);

  // ---- La temporada en números ----
  if (played.length) {
    const rankRow = (i, r, value, unit) => {
      const p = findPlayer(r.playerId) ?? { name: r.name };
      return `
            <li class="home-rank${i === 0 ? " home-rank--first" : ""}">
              <b class="home-rank-n">${i + 1}</b>
              <span class="home-rank-photo">${avatar(p, 34)}</span>
              <span class="home-rank-name"><a href="#/jugador/${encodeURIComponent(r.playerId)}">${escapeHtml(r.name)}</a></span>
              <span class="home-rank-val">${value}<small>${unit}</small></span>
            </li>`;
    };
    const list = (rows, key, one, many) =>
      rows.map((r, i) => rankRow(i, r, r[key], r[key] === 1 ? one : many)).join("") || '<li class="home-rank-empty">Sin datos todavía.</li>';
    const diffClass = rec.DIF > 0 ? "up" : rec.DIF < 0 ? "down" : "even";
    const nums = document.createElement("section");
    nums.className = "home-section";
    nums.innerHTML = `
      ${sectionHead("La temporada", "en números", "STATS")}
      <div class="home-cards">
        <article class="home-card">
          <i class="fa-solid fa-trophy leader-hero-watermark" aria-hidden="true"></i>
          <span class="home-card-kicker">Récord · G-E-P</span>
          <b class="home-card-big">${rec.G}-${rec.E}-${rec.P}</b>
          <div class="home-card-stats">
            <span><b>${rec.GF}</b><small>Goles a favor</small></span>
            <span><b>${rec.GC}</b><small>En contra</small></span>
            <span class="home-card-diff home-card-diff--${diffClass}"><b>${rec.DIF > 0 ? "+" : ""}${rec.DIF}</b><small>Diferencia</small></span>
          </div>
          <ul class="home-card-lines">
            <li><i class="fa-solid fa-star"></i> ${rec.PTS} puntos</li>
            ${(() => {
              const us = FC_STANDINGS.teams.find((t) => t.us);
              return us ? `<li><i class="fa-solid fa-ranking-star"></i> ${us.pos}° lugar de ${FC_STANDINGS.teams.length} en la tabla</li>` : "";
            })()}
          </ul>
          <a class="home-card-link" href="#/tabla">Ver tabla →</a>
        </article>
        <article class="home-card">
          <i class="fa-solid fa-futbol leader-hero-watermark" aria-hidden="true"></i>
          <span class="home-card-kicker">Goles</span>
          <h3 class="home-card-title">Goleadores</h3>
          <ul class="home-rank-list">${list(leaders("G", 3), "G", "gol", "goles")}</ul>
          <a class="home-card-link" href="#/estadisticas">Ver estadísticas →</a>
        </article>
        <article class="home-card">
          <i class="fa-solid fa-hands-holding leader-hero-watermark" aria-hidden="true"></i>
          <span class="home-card-kicker">Asistencias</span>
          <h3 class="home-card-title">Asistidores</h3>
          <ul class="home-rank-list">${list(leaders("A", 3), "A", "asist.", "asist.")}</ul>
          <a class="home-card-link" href="#/estadisticas">Ver estadísticas →</a>
        </article>
      </div>
    `;
    root.appendChild(nums);
  }

  // ---- Plantilla ----
  const squad = document.createElement("section");
  squad.className = "home-section";
  squad.innerHTML = `
    ${sectionHead("Somos", "Caimanes", "PLANTILLA")}
    ${FC_PLAYERS.length ? `<div class="home-roster">${sortedSquad().slice(0, 8).map(playerCardHtml).join("")}</div>
    <a class="home-btn home-btn--ghost home-center" href="#/plantilla">Ver plantilla completa →</a>` : emptyState("fa-users", "La plantilla todavía no está capturada.")}
  `;
  root.appendChild(squad);

  // ---- Patrocinadores (mismas tarjetas que la portada del softbol) ----
  if (FC_SPONSORS.length) {
    const sponsors = document.createElement("section");
    sponsors.className = "home-section";
    sponsors.innerHTML = `
      ${sectionHead("Nuestros", "patrocinadores", "SPONSORS")}
      <div class="home-sponsors">
        ${FC_SPONSORS.map((s) => {
          const logo = `<img class="home-sponsor-logo" src="${s.logo}" alt="${escapeHtml(s.name)}" loading="lazy">`;
          return s.url
            ? `<a class="home-sponsor-card" href="${s.url}" target="_blank" rel="noopener noreferrer">${logo}</a>`
            : `<div class="home-sponsor-card">${logo}</div>`;
        }).join("")}
        <a class="home-sponsor-card home-sponsor-cta" href="https://ig.me/m/caimanes.team" target="_blank" rel="noopener noreferrer">
          <i class="fa-brands fa-instagram" aria-hidden="true"></i>
          <b>¿Quieres apoyar al equipo?</b>
          <span>Escríbenos</span>
        </a>
      </div>
    `;
    root.appendChild(sponsors);
    for (const img of sponsors.querySelectorAll("img")) {
      if (img.complete && img.naturalWidth) fitSponsorLogo(img);
      else img.addEventListener("load", () => fitSponsorLogo(img), { once: true });
    }
  }

  container.appendChild(root);

  // Compartir el próximo partido (o el último resultado) como imagen.
  const heroCard = root.querySelector(".home-next:not(.home-next--season)");
  if (heroCard) {
    const btn = shareRow(() => (next ? shareNextMatch(next) : shareResult(last))).querySelector("button");
    btn.textContent = "Compartir";
    btn.classList.add("home-next-share");
    heroCard.appendChild(btn);
  }

  const countdownTo = next ?? (preseason ? seasonStart : null);
  if (countdownTo) {
    const el = root.querySelector("#fc-countdown");
    const timer = setInterval(() => {
      if (!el.isConnected) return clearInterval(timer);
      el.textContent = countdownText(countdownTo);
    }, 1000);
  }
}

function sortedSquad() {
  return [...FC_PLAYERS].sort(
    (a, b) =>
      POSITION_ORDER.indexOf(a.position) - POSITION_ORDER.indexOf(b.position) || (a.number ?? 99) - (b.number ?? 99) || a.name.localeCompare(b.name)
  );
}

function playerCardHtml(p) {
  return `
        <a class="home-player" href="#/jugador/${encodeURIComponent(p.id)}">
          <span class="home-player-photo">
            ${avatar(p, 220, { jerseyInitials: true })}
            ${p.number ? `<span class="home-player-num">${p.number}</span>` : ""}
          </span>
          <span class="home-player-info">
            <span class="home-player-name">${escapeHtml(p.name)}</span>
            <span class="home-player-pos">${escapeHtml(FC_POSITIONS[p.position] ?? p.position ?? "")}</span>
          </span>
        </a>`;
}

// ============================== PARTIDOS ==============================
export function renderFcPartidos(container) {
  heading(container, "Partidos");
  const upcoming = upcomingMatches();
  const played = playedMatches();
  // Ya pasó la fecha pero todavía no se captura el marcador.
  const pending = FC_MATCHES.filter((m) => !isPlayed(m) && m.date < localToday()).sort((a, b) => b.date.localeCompare(a.date));
  if (!upcoming.length && !played.length && !pending.length) {
    container.insertAdjacentHTML("beforeend", emptyState("fa-futbol", "La temporada está por comenzar."));
    return;
  }
  const block = (title, list) =>
    list.length ? `<h3>${title}</h3><div class="home-match-grid fc-match-grid">${list.map(matchCardHtml).join("")}</div>` : "";
  container.insertAdjacentHTML("beforeend", block("Próximos", upcoming) + block("Sin resultado capturado", pending) + block("Resultados", played));
}

export function renderFcPartido(container, id) {
  const m = findMatch(id);
  if (!m) {
    renderFcNotFound(container);
    return;
  }
  const played = isPlayed(m);
  const r = matchResult(m);
  const when = `${fmtDate(m.date, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}${m.time ? ` · ${formatGameTime(m.time)}` : ""}`;

  const goals = [...(m.goals ?? [])].sort((a, b) => (a.minute ?? 999) - (b.minute ?? 999));
  const cards = m.cards ?? [];
  // Posición en ESE partido (m.positions) o la de su perfil; por línea.
  const posIn = (p) => m.positions?.[p.id] ?? p.position;
  const lineup = (m.lineup ?? [])
    .map(findPlayer)
    .filter(Boolean)
    .sort((a, b) => (POSITION_ORDER.indexOf(posIn(a)) + 1 || 9) - (POSITION_ORDER.indexOf(posIn(b)) + 1 || 9));

  container.innerHTML = `
    <a class="fc-back" href="#/partidos"><i class="fa-solid fa-arrow-left"></i> Partidos</a>
    <section class="fc-match-hero fc-match-hero--${r ?? "next"}">
      <span class="fc-match-status">${played ? RESULT_LABEL[r] : "Próximo"}</span>
      <div class="fc-match-score">
        <div class="fc-match-team">${fcLogoHtml(72)}<span>${escapeHtml(FC_TEAM.name)}</span></div>
        <div class="fc-match-goals">${played ? `<b>${m.goalsFor}</b><i>–</i><b>${m.goalsAgainst}</b>` : `<i>vs</i>`}</div>
        <div class="fc-match-team"><span class="fc-rival-badge">${escapeHtml(rivalInitials(m.opponent))}</span><span>${escapeHtml(m.opponent ?? "Rival")}</span></div>
      </div>
      <p class="fc-match-meta">${m.round ? `<b class="fc-round-tag"><i class="fa-solid fa-trophy"></i> Liguilla · ${escapeHtml(m.round)}</b> · ` : ""}${escapeHtml(when)}${m.venue ? ` · ${escapeHtml(m.venue)}` : ""}${m.matchday ? ` · Jornada ${m.matchday}` : ""}</p>
    </section>
    <div data-fc-share></div>
    ${
      youtubeId(m.vlogUrl)
        ? `<div class="vlog-card fc-match-vlog"><div class="vlog-card-video"><iframe src="https://www.youtube-nocookie.com/embed/${youtubeId(m.vlogUrl)}" title="Video del partido" loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" referrerpolicy="strict-origin-when-cross-origin" allowfullscreen></iframe></div></div>`
        : ""
    }
    ${
      played
        ? `
    <div class="fc-match-cols">
      <section class="home-card fc-panel">
        <span class="home-card-kicker">Goles</span>
        ${
          goals.length
            ? `<ul class="fc-events">${goals
                .map(
                  (g) =>
                    `<li><i class="fa-solid fa-futbol"></i><span>${playerLink(g.player)}${g.assist ? ` <small>asist. ${playerLink(g.assist)}</small>` : ""}</span>${g.minute != null ? `<b>${g.minute}'</b>` : ""}</li>`
                )
                .join("")}</ul>`
            : `<p class="home-empty">${m.goalsFor ? "Sin detalle de goleadores." : "Sin goles."}</p>`
        }
      </section>
      <section class="home-card fc-panel">
        <span class="home-card-kicker">Tarjetas</span>
        ${
          cards.length
            ? `<ul class="fc-events">${cards
                .map((c) => `<li><i class="fc-card fc-card--${c.type === "red" ? "red" : "yellow"}"></i><span>${playerLink(c.player)}</span>${c.minute != null ? `<b>${c.minute}'</b>` : ""}</li>`)
                .join("")}</ul>`
            : `<p class="home-empty">Sin tarjetas.</p>`
        }
        ${matchMvp(m) ? `<span class="home-card-kicker fc-mvp-kicker">Jugador del partido</span><p class="fc-mvp"><i class="fa-solid fa-star"></i> ${playerLink(matchMvp(m))}</p>` : ""}
      </section>
    </div>
    ${
      lineup.length && getSession()
        ? `<h3>Alineación</h3><div class="fc-lineup">${lineup
            .map((p) => `<a href="#/jugador/${encodeURIComponent(p.id)}">${avatar(p, 36)}<span>${escapeHtml(p.name)}</span><small>${escapeHtml(FC_POSITIONS[posIn(p)] ?? posIn(p) ?? "")}</small></a>`)
            .join("")}</div>`
        : ""
    }`
        : ""
    }
  `;
  container.querySelector("[data-fc-share]").replaceWith(shareRow(() => (played ? shareResult(m) : shareNextMatch(m))));
  // Jugador del partido: solo con sesión (a petición expresa).
  if (played && getSession()) renderFcMvpVote(container, m);
}

// ---- Voto del Jugador del partido (ver js/fc/votes.js) ----
// Tarjetas de quienes jugaron, con lo que hizo cada uno en el partido. Votan
// (tocando una tarjeta) los jugadores con cuenta que jugaron, solo en el
// partido más reciente; el ganador se revela al cerrar la votación.
function renderFcMvpVote(container, m) {
  const ids = [...appearedIn(m)].filter((id) => findPlayer(id));
  if (ids.length < 2) return;
  const open = openVoteMatch() === m;
  if (!open && !matchMvp(m) && !tally(m).counts.size) return;

  const h3 = document.createElement("h3");
  h3.innerHTML = `<i class="fa-solid fa-star"></i> Jugador del partido`;
  container.appendChild(h3);
  const hint = document.createElement("p");
  hint.className = "subtitle";
  container.appendChild(hint);
  const grid = document.createElement("div");
  grid.className = "mvp-vote-grid";
  container.appendChild(grid);

  const score = (id) => {
    const l = lineIn(m, id);
    return l.G * 3 + l.A * 2 + l.CS * 2;
  };
  ids.sort((a, b) => score(b) - score(a) || playerName(a).localeCompare(playerName(b)));

  function draw() {
    const me = getCurrentPlayerId();
    const canVote = open && !!me && ids.includes(me);
    const { counts } = tally(m);
    const mineVote = myVote(m);
    const winner = open ? null : matchMvp(m);
    // Como en el sóftbol: el aviso solo sale cuando la votación ya cerró.
    hint.hidden = open;
    hint.textContent = "La votación de este partido ya cerró.";
    grid.innerHTML = ids
      .map((id) => {
        const p = findPlayer(id);
        const l = lineIn(m, id);
        const mine = mineVote === id;
        const interactive = canVote && id !== me;
        const tag = interactive ? "button" : "div";
        const badge =
          winner === id
            ? `<span class="mvp-vote-count mvp-vote-count--leader" title="Jugador del partido"><i class="fa-solid fa-star"></i></span>`
            : counts.get(id)
              ? `<span class="mvp-vote-count">${counts.get(id)}</span>`
              : "";
        const stats = [
          [l.G, "G"],
          [l.A, "A"],
          ...(l.CS ? [[1, "PC"]] : []),
          ...(l.TA || l.TR ? [[l.TA + l.TR, "TJ"]] : []),
        ];
        return `
          <${tag} class="mvp-vote-card${mine ? " active" : ""}"${interactive ? ` type="button" data-vote-for="${escapeHtml(id)}"` : ""}>
            ${badge}
            <span class="mvp-vote-avatar">${avatar(p, 52)}</span>
            <span class="mvp-vote-name">${escapeHtml(p.name)}</span>
            ${getSession() ? `<div class="mvp-vote-stats">${stats.map(([v, k]) => `<span class="mvp-vote-stat"><b>${v}</b><small>${k}</small></span>`).join("")}</div>` : ""}
          </${tag}>`;
      })
      .join("");
  }

  grid.addEventListener("click", async (e) => {
    const card = e.target.closest("[data-vote-for]");
    if (!card || card.disabled) return;
    card.disabled = true;
    try {
      if (card.classList.contains("active")) {
        await removeFcVote(m.id);
      } else {
        await castFcVote(m.id, card.dataset.voteFor);
      }
    } catch {
      // Error de red: se puede volver a intentar.
    }
    draw();
  });
  draw();
}

// ============================== TABLA ==============================
export function renderFcTabla(container) {
  heading(container, "Tabla de posiciones");
  const teams = FC_STANDINGS.teams ?? [];
  if (!teams.length) {
    container.insertAdjacentHTML("beforeend", emptyState("fa-ranking-star", "Todavía no se ha capturado la tabla de posiciones."));
    return;
  }
  if (FC_STANDINGS.updated) {
    const p = document.createElement("p");
    p.className = "subtitle";
    p.textContent = `Como la publicó la liga al ${fmtDate(FC_STANDINGS.updated, { day: "numeric", month: "long", year: "numeric" })}.`;
    container.appendChild(p);
  }
  const rows = teams.map((t) => ({ ...t, DIF: t.DIF ?? (t.GF ?? 0) - (t.GC ?? 0) }));

  // Compartir la tabla como imagen (mismo diseño que el Standing del sóftbol).
  container.appendChild(shareRow(() => shareStandings(rows)));
  const columns = [
    { key: "pos", label: "#", full: "Lugar en la tabla", numeric: true, sticky: true },
    { key: "team", label: "Equipo", sticky: true },
    { key: "PJ", label: "PJ", full: "Partidos jugados", numeric: true },
    { key: "PG", label: "PG", full: "Partidos ganados", numeric: true },
    { key: "PE", label: "PE", full: "Partidos empatados", numeric: true },
    { key: "PP", label: "PP", full: "Partidos perdidos", numeric: true },
    { key: "GF", label: "GF", full: "Goles a favor", numeric: true },
    { key: "GC", label: "GC", full: "Goles en contra", numeric: true },
    { key: "DIF", label: "DIF", full: "Diferencia de goles", numeric: true },
    { key: "PTS", label: "PTS", full: "Puntos", numeric: true },
  ];
  const tableEl = document.createElement("div");
  container.appendChild(tableEl);
  renderSortableTable(tableEl, { columns, rows, defaultSort: "pos", defaultDir: 1, rowClass: (row) => (row.us ? "standings-us" : "") });
  renderGlossary(container, columns);
}

// ============================== PLANTILLA ==============================
// ---- Plantilla: el mismo diseño que el Roster del softbol (js/views/roster.js) ----
// Tarjeta tipo barajita: al frente la foto con posición, número y nombre; al
// tocarla se voltea y atrás trae 6 números de la temporada y "Ver perfil".
// Mismas clases (.roster-card…, .pos-filter-chip…) para verse idéntica.
const FC_POSITION_GROUPS = [
  { id: "ALL", label: "Todos" },
  { id: "POR", label: "Porteros" },
  { id: "DEF", label: "Defensas" },
  { id: "MED", label: "Medios" },
  { id: "DEL", label: "Delanteros" },
];

const SEASON_ORDINALS = ["Primera", "Segunda", "Tercera", "Cuarta", "Quinta", "Sexta", "Séptima", "Octava", "Novena", "Décima"];

// Temporadas del jugador con el equipo (`seasons` en js/fc/data.js; sin
// dato, es la primera — el equipo es de 2026).
function fcSeasonLabel(p) {
  const n = p.seasons ?? 1;
  return `${SEASON_ORDINALS[n - 1] ?? `${n}ª`} Temporada`;
}

function fcRosterCard(p, s) {
  const stat = (value, label) => `<span class="roster-card-stat"><b>${value}</b><span>${label}</span></span>`;
  const tile = (value, label) => `<span class="roster-back-tile"><b>${value}</b><span>${label}</span></span>`;
  const tiles = [
    tile(s.PJ, "Partidos"),
    tile(s.G, "Goles"),
    tile(s.A, "Asistencias"),
    p.position === "POR" ? tile(s.CS, "En cero") : tile(s.MVP, "MVP"),
    tile(s.TA, "Amarillas"),
    tile(s.TR, "Rojas"),
  ];
  return `
    <div class="roster-card" data-player="${escapeHtml(p.id)}">
      <div class="roster-card-inner">
        <div class="roster-card-face roster-card-front" role="button" tabindex="0" aria-label="Ver los números de ${escapeHtml(p.name)}">
          <span class="roster-card-photo">
            <span class="roster-card-img">${avatar(p, 280, { jerseyInitials: true })}</span>
            <span class="roster-card-positions">${p.position ? `<span>${escapeHtml(p.position)}</span>` : ""}</span>
            ${p.number ? `<span class="roster-card-number">${p.number}</span>` : ""}
            <span class="roster-card-who">
              <span class="roster-card-name">${twoLineName(p.name)}</span>
              <span class="roster-card-seasons">${fcSeasonLabel(p)}</span>
            </span>
            <span class="roster-card-flip-hint" aria-hidden="true"><i class="fa-solid fa-rotate"></i></span>
          </span>
          <span class="roster-card-stats">
            ${stat(s.PJ, "Partidos")}
            ${stat(s.G, "Goles")}
          </span>
        </div>
        <div class="roster-card-face roster-card-back" aria-hidden="true">
          <div class="roster-back-head">
            ${p.number ? `<span class="roster-back-number">${p.number}</span>` : ""}
            <span class="roster-back-who">
              <span class="roster-back-name">${twoLineName(p.name)}</span>
              <span class="roster-back-season">${escapeHtml(FC_TEAM.season || fcSeasonLabel(p))}</span>
            </span>
          </div>
          <div class="roster-back-grid">${tiles.join("")}</div>
          <a class="roster-back-link" href="#/jugador/${encodeURIComponent(p.id)}" tabindex="-1">Ver perfil <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></a>
        </div>
      </div>
    </div>`;
}

export function renderFcPlantilla(container) {
  heading(container, "Plantilla");
  if (!FC_PLAYERS.length) {
    container.insertAdjacentHTML("beforeend", emptyState("fa-users", "La plantilla todavía no está capturada."));
    return;
  }

  const statsById = new Map(playerStats().map((r) => [r.playerId, r]));
  // Por número; los que todavía no tienen van al final (por nombre).
  const rows = [...FC_PLAYERS].sort((a, b) => (a.number || Infinity) - (b.number || Infinity) || a.name.localeCompare(b.name));

  // Compartir la plantilla como imagen (lo que está a la vista, con filtro).
  // El botón va en el renglón de los filtros, junto al conteo.
  const shareBtn = shareRow(() => {
      const list = activeGroup === "ALL" ? rows : rows.filter((p) => p.position === activeGroup);
      const label = activeGroup === "ALL" ? "" : FC_POSITION_GROUPS.find((g) => g.id === activeGroup)?.label ?? "";
      shareRoster(list.map((p) => ({ number: p.number, name: p.name, positions: FC_POSITION_GROUPS.some((g) => g.id !== "ALL" && g.id === p.position) ? p.position : "" })), label);
  }).querySelector("button");

  const filterRow = document.createElement("div");
  filterRow.className = "pos-filter-row";
  filterRow.innerHTML = FC_POSITION_GROUPS.map(
    (g) => `<button type="button" class="pos-filter-chip${g.id === "ALL" ? " active" : ""}" data-group="${g.id}">${g.label}</button>`
  ).join("");
  const countEl = document.createElement("span");
  countEl.className = "roster-count";
  filterRow.appendChild(countEl);
  filterRow.appendChild(shareBtn);
  container.appendChild(filterRow);

  const gridEl = document.createElement("div");
  gridEl.className = "roster-grid";
  container.appendChild(gridEl);

  let activeGroup = "ALL";
  function draw() {
    const filtered = activeGroup === "ALL" ? rows : rows.filter((p) => p.position === activeGroup);
    countEl.textContent =
      activeGroup === "ALL" ? `${rows.length} jugador${rows.length === 1 ? "" : "es"}` : `${filtered.length} de ${rows.length} jugadores`;
    gridEl.innerHTML = filtered.length
      ? filtered.map((p) => fcRosterCard(p, statsById.get(p.id))).join("")
      : `<p class="home-empty">Nadie en esta posición todavía.</p>`;
  }

  // Voltear: tocar la tarjeta (o Enter/espacio) la gira; "Ver perfil" de
  // atrás sí navega. Solo una volteada a la vez.
  function setFlipped(card, flipped) {
    card.classList.toggle("is-flipped", flipped);
    card.querySelector(".roster-card-back").setAttribute("aria-hidden", String(!flipped));
    card.querySelector(".roster-back-link").tabIndex = flipped ? 0 : -1;
  }
  function flip(card) {
    const flipped = !card.classList.contains("is-flipped");
    for (const other of gridEl.querySelectorAll(".roster-card.is-flipped")) if (other !== card) setFlipped(other, false);
    setFlipped(card, flipped);
  }
  gridEl.addEventListener("click", (e) => {
    if (e.target.closest(".roster-back-link")) return;
    const card = e.target.closest(".roster-card");
    if (card) flip(card);
  });
  gridEl.addEventListener("keydown", (e) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    const front = e.target.closest(".roster-card-front");
    if (!front) return;
    e.preventDefault();
    flip(front.closest(".roster-card"));
  });

  filterRow.addEventListener("click", (e) => {
    const btn = e.target.closest(".pos-filter-chip");
    if (!btn) return;
    for (const chip of filterRow.querySelectorAll(".pos-filter-chip")) chip.classList.toggle("active", chip === btn);
    activeGroup = btn.dataset.group;
    draw();
  });

  draw();
}

// ---- Perfil de jugador: el mismo diseño que el del sóftbol (js/views/jugador.js) ----
// Hero con el número gigante de fondo, foto grande, nombre en dos tonos
// (apellido en rojo), posición, barra de partidos jugados y los 4 números
// clave; abajo el último partido y dos pestañas: Temporada (fichas) y
// Partido por partido (tabla). Mismas clases (.profile-hero…, .stat-sheet…).
const FC_PROFILE_AVATAR_SIZE = 190;
// Mismos colores de insignia que las posiciones del sóftbol.
const FC_POSITION_BADGE = { POR: "pos-badge-p", DEF: "pos-badge-c", MED: "pos-badge-if", DEL: "pos-badge-of" };

export function renderFcJugador(container, id) {
  const p = findPlayer(id);
  if (!p) {
    renderFcNotFound(container);
    return;
  }

  const back = document.createElement("a");
  back.href = "#/plantilla";
  back.className = "back-link";
  back.innerHTML = `<i class="fa-solid fa-arrow-left"></i> Volver a la plantilla`;
  container.appendChild(back);

  const s = playerStats().find((r) => r.playerId === p.id);
  const played = playedMatches();
  const log = matchesOfPlayer(p.id);
  const pct = played.length ? Math.min(100, Math.round((s.PJ / played.length) * 100)) : 0;
  const nameWords = p.name.split(" ");
  const lastName = nameWords.length > 1 ? nameWords.pop() : "";
  const seasons = p.seasons ?? 1;
  const isKeeper = p.position === "POR";

  const hero = document.createElement("div");
  hero.className = "profile-hero";
  hero.innerHTML = `
    ${p.number ? `<div class="profile-hero-ghost" aria-hidden="true"><span>${p.number}</span></div>` : ""}
    <div id="profile-debut-badge">
      <div class="debut-badge"><i class="fa-solid fa-calendar-check"></i> ${ordinalTemporada(seasons)} temporada en el equipo</div>
    </div>
    <div class="profile-hero-top">
      <div class="profile-avatar-col">
        <div class="profile-avatar-wrap">
          <span>${avatar(p, FC_PROFILE_AVATAR_SIZE)}</span>
        </div>
        ${
          getCurrentPlayerId() === p.id
            ? `<div class="profile-edit-slot"><a href="#/editar-perfil" class="walkup-edit-btn"><i class="fa-solid fa-pen"></i> Editar perfil</a></div>`
            : isAdmin()
              ? `<div class="profile-edit-slot"><a href="#/editar-perfil/${encodeURIComponent(p.id)}" class="walkup-edit-btn"><i class="fa-solid fa-pen"></i> Editar perfil</a></div>`
              : ""
        }
      </div>
      <div class="profile-hero-info">
        <div class="profile-hero-kicker">
          ${p.number ? `<span class="profile-hero-number">${p.number}</span>` : ""}
        </div>
        <div class="profile-hero-name">${escapeHtml(nameWords.join(" "))}${lastName ? ` <span>${escapeHtml(lastName)}</span>` : ""}</div>
        <div class="profile-hero-name-positions">${
          p.position
            ? `<span class="pos-badge ${FC_POSITION_BADGE[p.position] ?? ""}">${escapeHtml(FC_POSITIONS[p.position] ?? p.position)}</span>`
            : ""
        }</div>
        <div class="profile-attendance">
          <div class="profile-attendance-label">
            <span>${s.PJ}/${played.length} partidos jugados</span>
          </div>
          <div class="profile-attendance-bar"><div class="profile-attendance-fill" style="width:${pct}%"></div></div>
        </div>
      </div>
    </div>
    <div class="profile-keystats">
      ${[
        [s.PJ, "Partidos"],
        [s.G, "Goles"],
        [s.A, "Asistencias"],
        isKeeper ? [s.CS, "En cero"] : [s.MVP, "MVP"],
      ]
        .map(([v, l]) => `<div class="profile-keystat"><b>${v}</b><span>${l}</span></div>`)
        .join("")}
    </div>
  `;
  container.appendChild(hero);
  // Tu propio perfil: el switch de notificaciones (js/push.js).
  if (getCurrentPlayerId() === p.id) mountPushSwitch(hero.querySelector(".profile-edit-slot"));
  if (s.PJ) container.appendChild(shareRow(() => sharePlayer(p, s)));

  // ---- Último partido en que jugó ----
  const last = log[0];
  if (last) {
    const goals = (last.goals ?? []).filter((g) => g.player === p.id).length;
    const assists = (last.goals ?? []).filter((g) => g.assist === p.id).length;
    const cards = (last.cards ?? []).filter((c) => c.player === p.id);
    const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
    const line = [
      goals ? plural(goals, "gol", "goles") : "",
      assists ? plural(assists, "asistencia", "asistencias") : "",
      matchMvp(last) === p.id ? "Jugador del partido" : "",
      cards.some((c) => c.type === "red") ? "Roja" : cards.length ? "Amarilla" : "",
    ]
      .filter(Boolean)
      .join(" · ");
    const r = matchResult(last);
    const lastEl = document.createElement("a");
    lastEl.className = "profile-last-game";
    lastEl.href = `#/partidos/${encodeURIComponent(last.id)}`;
    lastEl.innerHTML = `
      <span class="profile-last-label">Último partido</span>
      <span class="profile-last-match">vs ${escapeHtml(last.opponent ?? "")} · <b class="profile-last-result profile-last-result--${r}">${RESULT_LABEL[r]} ${last.goalsFor}-${last.goalsAgainst}</b> · ${escapeHtml(fmtDate(last.date))}</span>
      ${line ? `<span class="profile-last-line">${escapeHtml(line)}</span>` : ""}
      <span class="profile-last-cta">Ver partido <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></span>`;
    container.appendChild(lastEl);
  }

  // ---- Medallas al frente (las primeras 8), como en el sóftbol; el
  // medallero completo vive en la pestaña "Medallas" ----
  const medals = fcMedalsFor(p);
  const medalStrip = document.createElement("div");
  medalStrip.className = "profile-medal-strip";
  // Medallas solo con sesión iniciada (a petición expresa).
  medalStrip.hidden = medals.length === 0 || !getSession();
  if (!medalStrip.hidden) {
    const shown = medals.slice(0, 8);
    const more = medals.length - shown.length;
    medalStrip.innerHTML = `
      <span class="profile-medal-strip-title">Medallas <b>${medals.length}</b></span>
      <div class="profile-medal-strip-row">${shown.map(medalHtml).join("")}${more > 0 ? `<span class="profile-medal-more">+${more}</span>` : ""}</div>
      <button type="button" class="profile-medal-all">Ver todas <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></button>`;
  }
  container.appendChild(medalStrip);

  // ---- Pestañas: Temporada | Partido por partido | Medallas ----
  // Sin sesión no hay pestañas de Partido por partido ni Medallas (solo las
  // ven los jugadores); con una sola pestaña, la barra tampoco sale.
  const PANES = [
    { id: "temporada", label: "Temporada" },
    ...(getSession()
      ? [
          { id: "partidos", label: "Partido por partido" },
          { id: "medallas", label: "Medallas" },
        ]
      : []),
  ];
  const tabsBar = document.createElement("div");
  tabsBar.className = "profile-tabs";
  tabsBar.setAttribute("role", "tablist");
  tabsBar.innerHTML = PANES.map(
    (t, i) => `<button type="button" class="profile-tab${i === 0 ? " active" : ""}" role="tab" data-pane="${t.id}" aria-selected="${i === 0}">${t.label}</button>`
  ).join("");
  tabsBar.hidden = PANES.length < 2;
  container.appendChild(tabsBar);
  const panes = Object.fromEntries(
    PANES.map((t, i) => {
      const el = document.createElement("div");
      el.className = "profile-pane";
      el.dataset.pane = t.id;
      el.setAttribute("role", "tabpanel");
      el.hidden = i !== 0;
      container.appendChild(el);
      return [t.id, el];
    })
  );
  panes.partidos ??= document.createElement("div");
  function showPane(id) {
    for (const b of tabsBar.querySelectorAll(".profile-tab")) {
      const on = b.dataset.pane === id;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", String(on));
    }
    for (const [pid, el] of Object.entries(panes)) el.hidden = pid !== id;
  }
  tabsBar.addEventListener("click", (e) => {
    const btn = e.target.closest(".profile-tab");
    if (btn) showPane(btn.dataset.pane);
  });
  medalStrip.querySelector(".profile-medal-all")?.addEventListener("click", () => {
    showPane("medallas");
    tabsBar.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  // Medallero: misma tarjeta que el del sóftbol (.medallero-card), con su
  // botón a la guía de medallas de fútbol (#/medallas/<id>).
  const guideBtn = `<a href="#/medallas/${encodeURIComponent(p.id)}" class="medallero-guide-btn">Guía de medallas</a>`;
  if (!getSession()) {
    // Sin pestaña de Medallas: nada que pintar.
  } else if (medals.length) {
    const card = document.createElement("div");
    card.className = "leader-card player-standalone-card medallero-card";
    card.innerHTML = `
      <h3><i class="fa-solid fa-medal"></i><span>Medallero <span class="medallero-count">${medals.length}/${FC_TOTAL_MEDALS}</span></span></h3>
      <div class="achievements-grid">${medals.map(medalHtml).join("")}</div>
      ${guideBtn}`;
    panes.medallas.appendChild(card);
  } else {
    const none = document.createElement("p");
    none.className = "subtitle";
    none.innerHTML = `Todavía no gana medallas. <a href="#/medallas/${encodeURIComponent(p.id)}">Ver la guía de medallas</a>`;
    panes.medallas.appendChild(none);
  }

  const empty = (pane) => {
    const el = document.createElement("p");
    el.className = "subtitle";
    el.textContent = "Todavía no pisa la cancha esta temporada.";
    pane.appendChild(el);
  };

  if (!log.length) {
    empty(panes.temporada);
    empty(panes.partidos);
    return;
  }

  // Temporada: fichas de números.
  const cell = (v, l) => `<div class="sheet-cell"><span class="sheet-value">${v}</span><span class="sheet-label">${l}</span></div>`;
  const h3 = document.createElement("h3");
  h3.textContent = "Temporada";
  panes.temporada.appendChild(h3);
  const sheet = document.createElement("div");
  sheet.className = "stat-sheet";
  sheet.innerHTML = [
    cell(s.PJ, "Partidos"),
    cell(s.G, "Goles"),
    cell(s.A, "Asistencias"),
    cell(s.G + s.A, "Goles + asist."),
    cell(s.MVP, "Jugador del partido"),
    isKeeper ? cell(s.CS, "Porterías en cero") : "",
    cell(s.TA, "Amarillas"),
    cell(s.TR, "Rojas"),
  ].join("");
  panes.temporada.appendChild(sheet);

  // Partido por partido: tabla (clic en un renglón abre el partido).
  const RES = { W: "G", L: "P", T: "E" };
  const rows = log.map((m) => {
    const myCards = (m.cards ?? []).filter((c) => c.player === p.id);
    return {
      id: m.id,
      date: m.date,
      opponent: m.opponent ?? "",
      result: `${RES[matchResult(m)]} ${m.goalsFor}-${m.goalsAgainst}`,
      G: (m.goals ?? []).filter((g) => g.player === p.id).length,
      A: (m.goals ?? []).filter((g) => g.assist === p.id).length,
      TA: myCards.filter((c) => c.type !== "red").length,
      TR: myCards.filter((c) => c.type === "red").length,
      MVP: matchMvp(m) === p.id ? 1 : 0,
    };
  });
  const columns = [
    { key: "date", label: "Fecha", sticky: true },
    { key: "opponent", label: "Rival" },
    { key: "result", label: "Res", full: "Resultado (G = ganado, P = perdido, E = empate)" },
    { key: "G", label: "G", full: "Goles", numeric: true },
    { key: "A", label: "A", full: "Asistencias", numeric: true },
    { key: "TA", label: "TA", full: "Tarjetas amarillas", numeric: true },
    { key: "TR", label: "TR", full: "Tarjetas rojas", numeric: true },
    { key: "MVP", label: "MVP", full: "Jugador del partido", numeric: true },
  ];
  const h3g = document.createElement("h3");
  h3g.textContent = "Partido por partido";
  panes.partidos.appendChild(h3g);
  const tableEl = document.createElement("div");
  panes.partidos.appendChild(tableEl);
  renderSortableTable(tableEl, {
    columns,
    rows,
    defaultSort: "date",
    onRowClick: (row) => (location.hash = `#/partidos/${encodeURIComponent(row.id)}`),
  });
  renderGlossary(panes.partidos, columns);
}

// ============================== GUÍA DE MEDALLAS ==============================
// Igual que la del sóftbol (js/views/medallas.js): todas las medallas que
// existen, cómo se gana cada una y si el jugador de origen ya la tiene. Aquí
// no hay sesión, así que "¿La tiene?" es sobre el perfil desde el que se
// llegó (#/medallas/<id>); sin id, la columna no sale.
export function renderFcMedallas(container, fromId) {
  const from = fromId ? findPlayer(fromId) : null;
  const back = document.createElement("a");
  back.href = from ? `#/jugador/${encodeURIComponent(from.id)}` : "#/plantilla";
  back.className = "back-link back-link--spaced";
  back.innerHTML = `<i class="fa-solid fa-arrow-left"></i> Volver ${from ? "al perfil" : "a la plantilla"}`;
  container.appendChild(back);

  heading(container, "Guía de medallas");
  if (requireSession(container)) return;
  const chips = from ? fcMedalsFor(from) : [];
  const status = (m) =>
    hasMedal(chips, m)
      ? `<span class="stat-green"><i class="fa-solid fa-check"></i> Sí</span>`
      : `<span class="medalla-status-pending">No</span>`;
  const wrap = document.createElement("div");
  wrap.className = "table-wrap section-gap";
  wrap.innerHTML = `
    <table class="stats-table not-sortable medallas-table">
      <thead>
        <tr>
          <th>Medalla</th>
          <th>Nombre</th>
          <th>Cómo se obtiene</th>
          ${from ? `<th>¿${escapeHtml(from.name.split(" ")[0])} la tiene?</th>` : ""}
        </tr>
      </thead>
      <tbody>
        ${FC_MEDALS.map(
          (m) => `
        <tr>
          <td>
            <div class="achievement-medal achievement-medal--${m.kind}">
              <div class="achievement-medal-icon"><i class="${m.icon}"></i></div>
            </div>
          </td>
          <td>${escapeHtml(m.name)}</td>
          <td>${escapeHtml(m.how)}</td>
          ${from ? `<td>${status(m)}</td>` : ""}
        </tr>`
        ).join("")}
      </tbody>
    </table>`;
  container.appendChild(wrap);
}

// ============================== ESTADÍSTICAS ==============================
export function renderFcEstadisticas(container) {
  heading(container, "Estadísticas");
  if (!FC_PLAYERS.length) {
    container.insertAdjacentHTML("beforeend", emptyState("fa-chart-simple", "Las estadísticas aparecen en cuanto se capture la plantilla y los partidos."));
    return;
  }
  const columns = [
    { key: "name", label: "Jugador", sticky: true },
    { key: "position", label: "Pos", full: "Posición" },
    { key: "PJ", label: "PJ", full: "Partidos jugados", numeric: true },
    { key: "G", label: "G", full: "Goles", numeric: true },
    { key: "A", label: "A", full: "Asistencias", numeric: true },
    { key: "GA", label: "G+A", full: "Goles + asistencias", numeric: true },
    { key: "MVP", label: "MVP", full: "Jugador del partido", numeric: true },
    { key: "CS", label: "PC", full: "Porterías en cero (porteros)", numeric: true },
    { key: "TA", label: "TA", full: "Tarjetas amarillas", numeric: true },
    { key: "TR", label: "TR", full: "Tarjetas rojas", numeric: true },
  ];
  const rows = playerStats().map((r) => ({ ...r, GA: r.G + r.A }));
  const tableEl = document.createElement("div");
  container.appendChild(tableEl);
  renderSortableTable(tableEl, { columns, rows, defaultSort: "G", onRowClick: (row) => (location.hash = `#/jugador/${encodeURIComponent(row.playerId)}`) });
  renderGlossary(container, columns);
}

export function renderFcNotFound(container) {
  container.innerHTML = `
    <div class="not-found">
      ${fcLogoHtml(140, "not-found-logo")}
      <h2 class="page-title">Fuera de lugar</h2>
      <p>Esta página no existe (o ya no).</p>
      <a href="#/" class="home-btn home-btn--solid">Volver al inicio</a>
    </div>`;
}
