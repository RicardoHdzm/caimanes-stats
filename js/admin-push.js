// Notificaciones desde el admin (Sóftbol). Al guardar el calendario, un
// juego o el standing, se arman los avisos que tocan y se muestran en una
// ventana con una casilla "Notificar" cada uno (todas marcadas): si solo se
// corrigió un error, se desmarcan y no le llega nada a nadie. Las manda la
// Edge Function "send-push" (supabase/functions/send-push) a los jugadores
// que las activaron en #/cuenta (js/push.js).
//
// Cada aviso: { label, audience, messages: [{ title, body, url, tag, to?, except? }] }
// (`to`/`except`: ids de jugador; sin `to` le llega a todos).
import { getClient } from "./auth.js";
import { GAMES, PLAYOFFS, STANDINGS } from "./data.js";
import { playerName, powerRanking, gameHasMvp, gameMvp } from "./stats.js";
import { escapeHtml, formatGameTime } from "./ui.js";
import { getMvpVotes } from "./db.js";

const ordinal = (n) => `${n}.º`;

function longDate(dateStr) {
  const text = new Date(`${dateStr}T00:00:00`).toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

const score = (g) => (g.scoreUs != null && g.scoreThem != null ? ` (${g.scoreUs}-${g.scoreThem})` : "");
const names = (ids) => ids.map((id) => playerName(id)).join(", ");

// ---- Antes de guardar: lo que hace falta para comparar después ----

function allGames() {
  return [...GAMES, ...PLAYOFFS.flatMap((e) => e.rounds.flatMap((r) => r.games ?? []))];
}

// Mismo orden que isLatestGame (js/views/juego.js): fecha y luego número de id.
function latestGame() {
  return (
    [...allGames()]
      .sort((a, b) => a.date.localeCompare(b.date) || Number(String(a.id).replace(/^g/, "")) - Number(String(b.id).replace(/^g/, "")))
      .at(-1) ?? null
  );
}

function rankMap() {
  return new Map(powerRanking().rows.map((r) => [r.playerId, r.rank]));
}

export function snapshotForGame() {
  return { latest: latestGame(), ranks: rankMap() };
}

// ---- Avisos ----

// 1. Próximo juego anunciado: entradas nuevas del calendario, de hoy en adelante.
export function scheduleItems(before, after) {
  const today = new Date().toLocaleDateString("en-CA");
  const known = new Set(before.map((s) => s.id));
  return after
    .filter((s) => !known.has(s.id) && s.date >= today)
    .map((s) => ({
      label: "Próximo juego anunciado",
      audience: "Todos",
      messages: [
        {
          title: "Próximo juego anunciado",
          body: `Caimanes vs ${s.opponent} · ${longDate(s.date)}${s.time ? `, ${formatGameTime(s.time)}` : ""}`,
          url: "./softbol#/calendario",
          tag: `schedule-${s.id}`,
        },
      ],
    }));
}

// 5. Standing actualizado (con el mismo orden que la tabla del sitio).
export async function standingsItems() {
  const { rankedTeams } = await import("./views/standing.js");
  const teams = rankedTeams(STANDINGS);
  const us = teams.find((t) => t.us);
  const pos = us?.pos;
  return [
    {
      label: "Standing actualizado",
      audience: "Todos",
      messages: [
        {
          title: "Standing actualizado",
          body: us ? `Caimanes van en ${ordinal(pos)} lugar de ${teams.length} (${us.JG}-${us.JP}).` : "Ya está la tabla de posiciones nueva.",
          url: "./softbol#/standing",
          tag: "standing",
        },
      ],
    },
  ];
}

// 2, 4, 6 y 7: al guardar un juego. `before`: el juego como estaba (null si
// es nuevo); `game`: como quedó; `snap`: snapshotForGame() de antes de guardar.
export async function gameItems(before, game, snap) {
  const items = [];
  const juego = await import("./views/juego.js");
  const vs = `vs ${game.opponent}${score(game)}`;
  const hasLines = (g) => !!(g?.batting?.length || g?.pitching?.length);
  const linesKey = (g) => JSON.stringify([g?.batting ?? [], g?.pitching ?? [], g?.fielding ?? []]);

  // 2. Estadísticas actualizadas.
  if (hasLines(game) && (!before || linesKey(before) !== linesKey(game) || score(before) !== score(game))) {
    items.push({
      label: "Estadísticas actualizadas",
      audience: "Todos",
      messages: [{ title: "Estadísticas actualizadas", body: `Ya están los números del juego ${vs}.`, url: `./softbol#/juegos/${game.id}`, tag: `stats-${game.id}` }],
    });
  }

  // 4. Nuevo vlog.
  if (game.vlogUrl && game.vlogUrl !== before?.vlogUrl) {
    const { vlogGames } = await import("./views/vlogs.js");
    const number = vlogGames().find((v) => v.game.id === game.id)?.number;
    items.push({
      label: "Nuevo Caimavlog",
      audience: "Todos",
      messages: [
        {
          title: "Nuevo Caimavlog",
          body: `${number ? `Vlog #${String(number).padStart(3, "0")}: ` : ""}Caimanes vs ${game.opponent}. ¡Ya está en YouTube!`,
          url: "./softbol#/caimavlogs",
          tag: `vlog-${game.id}`,
        },
      ],
    });
  }

  // 6. Nueva posición en el Power Ranking (a cada quien la suya).
  const after = rankMap();
  const moves = [...after]
    .filter(([id, rank]) => snap.ranks.get(id) !== rank)
    .map(([id, rank]) => {
      const prev = snap.ranks.get(id);
      const body =
        prev == null
          ? `Entraste al Power Ranking en ${ordinal(rank)} lugar.`
          : rank < prev
            ? `Subiste al ${ordinal(rank)} lugar (antes ${ordinal(prev)}).`
            : `Bajaste al ${ordinal(rank)} lugar (antes ${ordinal(prev)}).`;
      return { title: "Power Ranking", body, url: "./softbol#/power-ranking", tag: "power-ranking", to: [id] };
    });
  if (moves.length) {
    items.push({ label: "Nueva posición en el Power Ranking", audience: `${moves.length} jugadores (cada quien la suya)`, messages: moves });
  }

  // 7. Votación de MVP: se abre cuando el juego más reciente (ganado o
  // empatado) ya tiene sus estadísticas — al capturarlo, o después si
  // primero solo se puso el marcador. Al llegar un juego nuevo se cierra la
  // del anterior.
  const newest = latestGame();
  const becameLatest = newest?.id === game.id && snap.latest?.id !== game.id;
  const opensNow = newest?.id === game.id && hasLines(game) && (becameLatest || !hasLines(before));
  if (opensNow && gameHasMvp(game) && !gameMvp(game)) {
    const candidates = [...juego.mvpCandidateIds(game)];
    items.push({
      label: "Votación de MVP disponible",
      audience: `Todos · a los candidatos (${names(candidates)}) les llega que están en la boleta`,
      messages: [
        {
          title: "¡Eres candidato a MVP!",
          body: `Estás en la boleta del juego ${vs}. Vota en el sitio.`,
          url: `./softbol#/juegos/${game.id}`,
          tag: `mvp-open-${game.id}`,
          to: candidates,
        },
        {
          title: "Votación de MVP abierta",
          body: `Ya se puede votar por el MVP del juego ${vs}.`,
          url: `./softbol#/juegos/${game.id}`,
          tag: `mvp-open-${game.id}`,
          except: candidates,
        },
      ],
    });
  }
  // (Si el admin ya la había cerrado a mano, ese aviso ya se ofreció.)
  const closed = becameLatest ? snap.latest : null;
  if (closed && !closed.mvpClosed && gameHasMvp(closed) && hasLines(closed)) items.push(await mvpClosedItem(juego, closed));
  return items;
}

// Aviso de "Votación de MVP finalizada" de un juego (al llegar uno nuevo, o
// al cerrarla a mano en Admin → Hoy, ver mvpCloseItems).
async function mvpClosedItem(juego, closed) {
  const winner = gameMvp(closed) ?? (await mvpLeader(juego, closed));
  const closedVs = `vs ${closed.opponent}${score(closed)}`;
  return {
    label: "Votación de MVP finalizada",
    audience: winner ? `Todos · a ${playerName(winner)} le llega que ganó` : "Todos",
    messages: winner
      ? [
          { title: "¡Eres el MVP!", body: `Ganaste la votación del juego ${closedVs}.`, url: `./softbol#/juegos/${closed.id}`, tag: `mvp-closed-${closed.id}`, to: [winner] },
          {
            title: "Votación de MVP finalizada",
            body: `${playerName(winner)} es el MVP del juego ${closedVs}.`,
            url: `./softbol#/juegos/${closed.id}`,
            tag: `mvp-closed-${closed.id}`,
            except: [winner],
          },
        ]
      : [{ title: "Votación de MVP finalizada", body: `Se cerró la votación del juego ${closedVs} sin un ganador claro.`, url: `./softbol#/juegos/${closed.id}`, tag: `mvp-closed-${closed.id}` }],
  };
}

// Cerrar la votación a mano (Admin → Hoy): el mismo aviso, si el juego ya
// tiene estadísticas (si no, nunca se abrió).
export async function mvpCloseItems(game) {
  if (!game || !gameHasMvp(game) || !(game.batting?.length || game.pitching?.length)) return [];
  const juego = await import("./views/juego.js");
  return [await mvpClosedItem(juego, game)];
}

// Fútbol: lo mismo al cerrar a mano la votación de un partido (Admin → Hoy).
// Ganador con las mismas reglas que js/fc/votes.js: votos de alguien que
// jugó, por otro que jugó; más votos que cualquier otro, sin empate.
export async function fcMvpCloseItems(match) {
  if (!match) return [];
  const { appearedIn, playerName: fcName } = await import("./fc/stats.js");
  const ids = appearedIn(match);
  if (!ids.size) return [];
  const { data, error } = await getClient().from("fc_mvp_votes").select("voter_player_id, voted_player_id").eq("match_id", match.id);
  if (error) throw error;
  const counts = new Map();
  for (const v of data ?? []) {
    if (!ids.has(v.voter_player_id) || !ids.has(v.voted_player_id) || v.voter_player_id === v.voted_player_id) continue;
    counts.set(v.voted_player_id, (counts.get(v.voted_player_id) ?? 0) + 1);
  }
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const winner = sorted.length && (sorted.length === 1 || sorted[1][1] < sorted[0][1]) ? sorted[0][0] : null;
  const vs = `vs ${match.opponent ?? "?"}${match.goalsFor != null ? ` (${match.goalsFor}-${match.goalsAgainst})` : ""}`;
  const url = `./futbol#/partidos/${match.id}`;
  const tag = `fc-mvp-closed-${match.id}`;
  return [
    {
      label: "Votación de MVP finalizada",
      audience: winner ? `Todos · a ${fcName(winner)} le llega que ganó` : "Todos",
      messages: winner
        ? [
            { title: "¡Eres el MVP!", body: `Ganaste la votación del partido ${vs}.`, url, tag, to: [winner] },
            { title: "Votación de MVP finalizada", body: `${fcName(winner)} es el MVP del partido ${vs}.`, url, tag, except: [winner] },
          ]
        : [{ title: "Votación de MVP finalizada", body: `Se cerró la votación del partido ${vs} sin un ganador claro.`, url, tag }],
    },
  ];
}

// Ganador de la votación: mismo criterio que js/views/juego.js (solo votos
// válidos; más votos que cualquier otro, sin empate).
async function mvpLeader(juego, game) {
  const candidates = juego.mvpCandidateIds(game);
  const voters = juego.gameParticipantIds(game);
  const counts = new Map();
  for (const v of await getMvpVotes(game.id)) {
    if (candidates.has(v.voted_player_id) && voters.has(v.voter_player_id)) counts.set(v.voted_player_id, (counts.get(v.voted_player_id) ?? 0) + 1);
  }
  const sorted = [...counts].sort((a, b) => b[1] - a[1]);
  return sorted.length && (sorted.length === 1 || sorted[1][1] < sorted[0][1]) ? sorted[0][0] : null;
}

// ---- Ventana para confirmar y mandar ----

async function sendPush(messages, sport) {
  const { data, error } = await getClient().functions.invoke("send-push", { body: { action: "send", sport, messages } });
  if (error) {
    let detail = error.message;
    try {
      detail = (await error.context?.json())?.error ?? detail;
    } catch {
      // Sin cuerpo legible: queda el mensaje genérico.
    }
    throw new Error(detail);
  }
  return data;
}

// `sport`: a qué jugadores va ("softbol" o "futbol").
export function offerPush(items, toast, sport = "softbol") {
  if (!items?.length) return;
  const dialog = document.createElement("dialog");
  dialog.className = "push-dialog";
  dialog.innerHTML = `
    <form method="dialog">
      <h3><i class="fa-solid fa-bell" aria-hidden="true"></i> ¿Notificar a los jugadores?</h3>
      <div class="push-dialog-list">
        ${items
          .map(
            (item, i) => `
          <label class="push-dialog-item">
            <input type="checkbox" data-i="${i}" checked>
            <span>
              <b>${escapeHtml(item.label)}</b>
              ${item.messages
                .slice(0, 3)
                .map((m) => `<span class="push-dialog-msg"><strong>${escapeHtml(m.title)}</strong> ${escapeHtml(m.body)}</span>`)
                .join("")}
              ${item.messages.length > 3 ? `<span class="push-dialog-msg">… y ${item.messages.length - 3} más</span>` : ""}
              <small>Para: ${escapeHtml(item.audience)}</small>
            </span>
          </label>`
          )
          .join("")}
      </div>
      <div class="push-dialog-actions">
        <button type="button" class="push-dialog-btn" data-skip>No notificar</button>
        <button type="button" class="push-dialog-btn push-dialog-btn--primary" data-send><i class="fa-solid fa-paper-plane" aria-hidden="true"></i> Notificar</button>
      </div>
    </form>`;
  document.body.appendChild(dialog);
  const close = () => {
    dialog.close();
    dialog.remove();
  };
  dialog.querySelector("[data-skip]").addEventListener("click", close);
  dialog.addEventListener("cancel", () => dialog.remove());
  const sendBtn = dialog.querySelector("[data-send]");
  sendBtn.addEventListener("click", async () => {
    const chosen = [...dialog.querySelectorAll("input[data-i]:checked")].flatMap((el) => items[Number(el.dataset.i)].messages);
    if (!chosen.length) return close();
    sendBtn.disabled = true;
    try {
      const r = await sendPush(chosen, sport);
      toast(r?.devices ? `Notificación enviada (${r.sent} ${r.sent === 1 ? "aviso" : "avisos"})` : "Nadie ha activado las notificaciones todavía", true);
      close();
    } catch (err) {
      toast(`No se pudo notificar: ${err.message}`, false);
      sendBtn.disabled = false;
    }
  });
  dialog.showModal();
}
