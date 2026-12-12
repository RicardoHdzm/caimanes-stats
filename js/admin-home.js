// admin.html → Hoy: lo pendiente de cada deporte en tarjetas, cada una con
// su acción (capturar el último juego, aprobar cuentas, ver pagos...). Los
// botones llevan data-open-game / data-new-game / data-open-match y
// js/admin.js se encarga de abrir el formulario correspondiente. Los de
// data-mvp-close / data-mvp-reopen cierran o reabren la votación de MVP del
// último juego (también en js/admin.js).
import { SCHEDULE, ROSTER } from "./data.js";
import { FC_MATCHES, FC_PLAYERS, FC_TEAM, FC_DUES_PAID } from "./fc/data.js";
import { getDuesDetail } from "./db.js";
import { gameHasMvp } from "./stats.js";
import { playedMatches } from "./fc/stats.js";
import { escapeHtml, formatGameTime } from "./ui.js";

// Fecha de hoy en Mazatlán (AAAA-MM-DD), igual que el resto del sitio.
const today = () => new Date().toLocaleDateString("en-CA", { timeZone: "America/Mazatlan" });

const dayLabel = (iso) =>
  iso ? new Date(`${iso}T12:00:00`).toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short" }) : "";
const when = (date, time) => [dayLabel(date), formatGameTime(time)].filter(Boolean).join(" · ");
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// Una tarjeta: icono, etiqueta, valor grande, detalle y acción.
function card({ icon, label, value, detail = "", action = "", tone = "" }) {
  return `
    <article class="admin-home-card${tone ? ` is-${tone}` : ""}">
      <span class="admin-home-label"><i class="fa-solid ${icon}" aria-hidden="true"></i> ${label}</span>
      <strong class="admin-home-value">${value}</strong>
      ${detail ? `<span class="admin-home-detail">${detail}</span>` : ""}
      ${action}
    </article>`;
}
const link = (href, text, attrs = "") => `<a class="admin-home-action" href="${href}"${attrs}>${text} <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></a>`;
const primary = (href, text, attrs = "") => `<a class="admin-home-action is-primary" href="${href}"${attrs}>${text}</a>`;

// Votación de MVP del último juego/partido: abierta (botón para cerrarla) o
// cerrada a mano (botón para reabrirla). `sport`: "softbol" | "futbol".
function mvpCard(game, sport) {
  if (!game || game.mvp) return "";
  const vs = `vs ${escapeHtml(game.opponent ?? "?")}`;
  const attrs = `data-sport="${sport}" data-id="${escapeHtml(game.id)}"`;
  // "Ver votos": quién votó por quién (js/admin-mvp-votes.js, desde admin.js).
  const votes = `<button type="button" class="admin-home-action" data-mvp-votes ${attrs} aria-expanded="false">Ver votos <i class="fa-solid fa-chevron-down" aria-hidden="true"></i></button>
        <div class="admin-mvp-votes" hidden></div>`;
  return game.mvpClosed
    ? card({
        icon: "fa-star",
        label: "Votación MVP",
        value: "Cerrada",
        detail: `${vs} · ${dayLabel(game.date)}`,
        action: `<button type="button" class="admin-home-action" data-mvp-reopen ${attrs}>Reabrir votación <i class="fa-solid fa-rotate-left" aria-hidden="true"></i></button>${votes}`,
      })
    : card({
        icon: "fa-star",
        label: "Votación MVP",
        value: "Abierta",
        detail: `${vs} · ${dayLabel(game.date)}`,
        action: `<button type="button" class="admin-home-action is-primary" data-mvp-close ${attrs}>Cerrar votación</button>${votes}`,
      });
}

// El juego más reciente (mismo orden que isLatestGame en js/views/juego.js:
// fecha y luego número del id).
const latestOf = (games) =>
  [...games].sort((a, b) => String(a.date).localeCompare(String(b.date)) || Number(String(a.id).replace(/^g/, "")) - Number(String(b.id).replace(/^g/, ""))).at(-1);

// ---- Sóftbol ----
// `games`: todos los juegos (regulares y de playoffs), `accountsPending`:
// cuentas por ligar (null mientras cargan).
export function renderSoftbolHome(el, { games, accountsPending }) {
  const now = today();
  const cards = [];

  // ¿Ya se jugó el que estaba en el calendario? Entonces toca capturarlo.
  const upcoming = [...SCHEDULE].sort((a, b) => `${a.date} ${a.time ?? ""}`.localeCompare(`${b.date} ${b.time ?? ""}`));
  const due = upcoming.find((s) => s.date <= now && !games.some((g) => g.date === s.date));
  const next = upcoming.find((s) => s.date >= now && s !== due);
  if (due) {
    cards.push(
      card({
        icon: "fa-baseball-bat-ball",
        label: "Por capturar",
        value: `vs ${escapeHtml(due.opponent)}`,
        detail: when(due.date, due.time),
        action: primary("#juego", "Capturar resultado", " data-new-game"),
        tone: "alert",
      })
    );
  }

  const last = [...games].sort((a, b) => String(b.date).localeCompare(String(a.date)))[0];
  if (last) {
    const noScore = last.scoreUs == null && !last.result;
    const noStats = !(last.batting ?? []).length;
    const status = noScore ? "Falta el marcador" : noStats ? "Faltan las stats" : "Completo";
    const score = noScore ? "" : last.scoreUs != null ? ` · ${last.scoreUs}–${last.scoreThem}` : "";
    cards.push(
      card({
        icon: "fa-clipboard-check",
        label: "Último juego",
        value: `vs ${escapeHtml(last.opponent)}`,
        detail: `${dayLabel(last.date)}${score} · ${status}`,
        action: noScore || noStats ? primary("#juego", "Capturar", ` data-open-game="${escapeHtml(last.id)}"`) : link("#juego", "Editar", ` data-open-game="${escapeHtml(last.id)}"`),
        tone: noScore || noStats ? "alert" : "",
      })
    );
  }

  cards.push(
    card({
      icon: "fa-calendar-days",
      label: "Próximo juego",
      value: next ? `vs ${escapeHtml(next.opponent)}` : "Sin fecha",
      detail: next ? when(next.date, next.time) : "No hay juegos en el calendario",
      action: link("#calendario", next ? "Calendario" : "Agregar juego"),
    })
  );

  const latest = latestOf(games);
  if (latest && gameHasMvp(latest)) cards.push(mvpCard(latest, "softbol"));

  cards.push(accountsCard(accountsPending, "#cuentas"));

  const detail = getDuesDetail(ROSTER.map((p) => p.id));
  const pending = [...detail.values()].filter((d) => d.status === false).length;
  const partial = [...detail.values()].filter((d) => d.status === "saldo").length;
  cards.push(duesCard(pending, partial, "#pagos"));

  el.innerHTML = cards.join("");
}

// ---- Fútbol ----
export function renderFcHome(el, { accountsPending }) {
  const now = today();
  const cards = [];
  const played = (m) => m.goalsFor != null && m.goalsAgainst != null;
  const byDate = [...FC_MATCHES].sort((a, b) => `${a.date} ${a.time ?? ""}`.localeCompare(`${b.date} ${b.time ?? ""}`));

  // Partido de fecha pasada sin marcador: hay que capturarlo.
  const due = byDate.find((m) => !played(m) && m.date && m.date <= now);
  if (due) {
    cards.push(
      card({
        icon: "fa-futbol",
        label: "Por capturar",
        value: `vs ${escapeHtml(due.opponent ?? "?")}`,
        detail: when(due.date, due.time),
        action: primary("#fc-partidos", "Capturar resultado", ` data-open-match="${escapeHtml(due.id)}"`),
        tone: "alert",
      })
    );
  }

  const last = [...byDate].reverse().find(played);
  if (last) {
    const noLineup = !(last.lineup ?? []).length;
    cards.push(
      card({
        icon: "fa-clipboard-check",
        label: "Último partido",
        value: `vs ${escapeHtml(last.opponent ?? "?")}`,
        detail: `${dayLabel(last.date)} · ${last.goalsFor}–${last.goalsAgainst}${noLineup ? " · Falta la alineación" : ""}`,
        action: noLineup
          ? primary("#fc-partidos", "Capturar", ` data-open-match="${escapeHtml(last.id)}"`)
          : link("#fc-partidos", "Editar", ` data-open-match="${escapeHtml(last.id)}"`),
        tone: noLineup ? "alert" : "",
      })
    );
  }

  const next = byDate.find((m) => !played(m) && m.date >= now && m !== due);
  cards.push(
    card({
      icon: "fa-calendar-days",
      label: "Próximo partido",
      value: next ? `vs ${escapeHtml(next.opponent ?? "?")}` : "Sin fecha",
      detail: next ? when(next.date, next.time) : "No hay partidos por jugar",
      action: link("#fc-calendario", next ? "Calendario" : "Agregar partido"),
    })
  );

  cards.push(mvpCard(playedMatches(null)[0], "futbol"));

  cards.push(accountsCard(accountsPending, "#fc-cuentas"));

  const season = FC_DUES_PAID[String(FC_TEAM.season ?? "1")] ?? {};
  const raw = FC_PLAYERS.map((p) => season[p.id]);
  const partial = raw.filter((v) => typeof v === "number" && v > 0).length;
  const pending = raw.filter((v) => v !== true && !(typeof v === "number" && v > 0)).length;
  cards.push(duesCard(pending, partial, "#fc-pagos"));

  el.innerHTML = cards.join("");
}

function accountsCard(n, href) {
  return card({
    icon: "fa-user-check",
    label: "Cuentas por aprobar",
    value: n == null ? "…" : String(n),
    detail: n == null ? "" : n ? "Ligar cada cuenta a su jugador" : "Todo al día",
    action: link(href, n ? "Revisar" : "Ver cuentas"),
    tone: n ? "alert" : "",
  });
}

function duesCard(pending, partial, href) {
  return card({
    icon: "fa-sack-dollar",
    label: "Pagos pendientes",
    value: String(pending),
    detail: partial ? plural(partial, "abonando", "abonando") : pending ? "" : "Todos pagaron",
    action: link(href, "Ver pagos"),
  });
}
