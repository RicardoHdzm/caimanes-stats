import { GAMES, TEAM, PLAYERS, PLAYOFFS } from "../data.js";
import { playerName, gameResult, playoffStatus, gameMvp, gameHasMvp, battingTotals, pitchingTotals } from "../stats.js";
import { heading, renderSortableTable, renderGlossary, coloredStat, renderPositionBadge, renderAvatar, escapeHtml, formatGameTime, ordinalTemporada } from "../ui.js";
import { getCurrentPlayerId, requireSession, getSession } from "../auth.js";
import { getMvpVotes, setMvpVote, deleteMvpVote, getAvatarUrl } from "../db.js";
import { youtubeId } from "./vlogs.js";
import { resultFlyer, openFlyer, shareButton } from "../flyers.js";

const RESULT_LABEL = { W: "Victoria", L: "Derrota", T: "Empate" };
const FIELD_ORDER = ["P", "C", "1B", "2B", "3B", "SS", "LF", "CF", "RF"];

function formatAvg(h, ab) {
  if (!ab) return ".000";
  return (h / ab).toFixed(3).replace(/^0\./, ".");
}

// "2026-09-01" -> "Martes 1 de septiembre de 2026". `T00:00:00` evita que
// el string se interprete como UTC y se recorra un día en husos negativos
// (mismo truco que ya usa formatGameDate en js/views/resumen.js).
function formatGameDate(dateStr) {
  const date = new Date(`${dateStr}T00:00:00`);
  const text = date.toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

// El voto de MVP solo se acepta en el juego MÁS RECIENTE — en cuanto se
// agrega un juego posterior, el anterior se congela con lo que ya se votó.
// Mientras sigue siendo el más reciente (votación abierta) el resultado NO
// cuenta todavía para nada fuera de esta página: ni la estrella/pill de
// arriba, ni el conteo "MVP x N"/medalla Starboy del perfil (ver
// mvpCountsFromVotes en js/views/jugador.js) — todos usan isLatestGame para
// saltarse ese juego hasta que cierre, así el resultado final nunca se
// adelanta a medio contar. Por fecha (string ISO, ordena bien con
// localeCompare) y, si empatan (doble cartelera el mismo día), por el
// número más alto del id.
// Todos los juegos de playoffs, de cualquier temporada, en un solo arreglo
// plano — ver PLAYOFFS en js/data.js.
function allPlayoffGames() {
  return PLAYOFFS.flatMap((entry) => entry.rounds.flatMap((round) => round.games ?? []));
}

// Busca un juego por id en GAMES (temporada regular, cualquier temporada) o,
// si no está ahí, entre los juegos de PLAYOFFS — un link a #/juegos/:id
// funciona igual para cualquiera de los dos. `playoffContext` viene
// {season, round} cuando el juego es de playoffs, o null si es de GAMES —
// se usa para el badge extra del hero y el marcador de la serie.
export function findGame(id) {
  const game = GAMES.find((g) => g.id === id);
  if (game) return { game, playoffContext: null };
  for (const entry of PLAYOFFS) {
    for (const round of entry.rounds) {
      const found = (round.games ?? []).find((g) => g.id === id);
      if (found) return { game: found, playoffContext: { season: entry.season, round } };
    }
  }
  return { game: null, playoffContext: null };
}

// La votación de MVP de un juego sigue abierta: es el más reciente, no
// tiene MVP oficial y el admin no la cerró a mano (`mvpClosed`, botón
// "Cerrar votación" en Admin → Hoy).
export function mvpVotingOpen(game) {
  return isLatestGame(game) && !game.mvp && !game.mvpClosed;
}

export function isLatestGame(game) {
  const pool = [...GAMES, ...allPlayoffGames()];
  if (pool.length === 0) return false;
  const latest = [...pool]
    .sort((a, b) => {
      const byDate = a.date.localeCompare(b.date);
      if (byDate !== 0) return byDate;
      return Number(String(a.id).replace(/^g/, "")) - Number(String(b.id).replace(/^g/, ""));
    })
    .at(-1);
  return latest?.id === game.id;
}

// Voto de MVP del equipo — es el ÚNICO MVP que existe (ya no se captura a
// mano en Admin): el líder claro del voto (más votos que cualquier otro,
// sin empate) es "el oficial" — se usa para el badge debajo de "Ver
// replay" (mvpBadgeSlot) y, en el perfil de cada jugador, para la medalla
// "Starboy" y el conteo de "MVP x N" (ver mvpCountsFromVotes, exportada de
// js/views/jugador.js). El conteo de votos es público; votar solo aparece
// habilitado si quien tiene sesión apareció en el line-up de ESTE juego
// (bateo, pitcheo o fildeo) — `participantIds` ya viene filtrado así.
//
// Antes era un <select> con nombres nada más; ahora cada candidato es una
// tarjeta con su foto y sus números DE ESTE JUEGO (no de temporada) — así
// se vota viendo quién de verdad la rompió ese día, sin tener que
// adivinar o irse a buscar el box score aparte. No se muestran TODOS los
// que jugaron: solo hasta MAX_MVP_CANDIDATES, por mejor desempeño (ver
// rankParticipants) — salvo un pitcher con decisión de Victoria o Salvamento,
// que siempre aparece aunque su noche al bat/campo haya sido floja.
const MAX_MVP_CANDIDATES = 6;

// "4 de 5 · 7 impulsadas · 4 robadas" — lo que hizo en este juego (para la
// franja dorada del MVP en el hero).
function mvpStripLine(game, playerId) {
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const b = battingTotals([game]).find((r) => r.playerId === playerId);
  const p = pitchingTotals([game]).find((r) => r.playerId === playerId && r.outs > 0);
  return [
    p ? plural(p.IP, "entrada", "entradas") : "",
    b && b.AB + b.BB > 0 ? `${b.H} de ${b.AB}` : "",
    b && b.HR + b.HRC ? plural(b.HR + b.HRC, "HR", "HR") : "",
    b?.RBI ? plural(b.RBI, "impulsada", "impulsadas") : "",
    b?.SB ? plural(b.SB, "robada", "robadas") : "",
  ]
    .filter(Boolean)
    .slice(0, 4)
    .join(" · ");
}

function mvpCardStats(game, playerId) {
  const batting = game.batting?.find((l) => l.playerId === playerId);
  const fielding = game.fielding?.find((l) => l.playerId === playerId);
  return {
    avg: formatAvg(batting?.H ?? 0, batting?.AB ?? 0),
    r: batting?.R ?? 0,
    rbi: batting?.RBI ?? 0,
    po: fielding?.PO ?? 0,
    a: fielding?.A ?? 0,
    h: batting?.H ?? 0,
  };
}

// Qué tan buena fue la noche de cada quien, en un solo número — hits +
// carreras + impulsadas + outs realizados + asistencias. Nada científico,
// nomás para separar a quien de verdad influyó en el juego de quien tuvo
// una noche tranquila, y no llenar la votación con 15+ tarjetas.
function performanceScore(game, playerId) {
  const { h, r, rbi, po, a } = mvpCardStats(game, playerId);
  return h + r + rbi + po + a;
}

// Quiénes entran a la boleta: hasta MAX_MVP_CANDIDATES por mejor
// desempeño, más cualquier pitcher con decisión W/SV (siempre entra, sin
// contar contra ese límite) — un cerrador que salvó el juego pudo no
// haber bateado ni fildeado nada esa noche, pero se ganó estar en la
// boleta igual. El orden final es de mejor a peor desempeño.
function rankParticipants(game, participantIds) {
  const guaranteedIds = new Set(
    (game.pitching ?? []).filter((l) => l.decision === "W" || l.decision === "SV").map((l) => l.playerId)
  );
  const scoreOf = new Map([...participantIds].map((id) => [id, performanceScore(game, id)]));
  const ranked = [...participantIds].sort((a, b) => scoreOf.get(b) - scoreOf.get(a));

  const candidateIds = new Set(guaranteedIds);
  for (const id of ranked) {
    if (candidateIds.size >= MAX_MVP_CANDIDATES) break;
    candidateIds.add(id);
  }
  return [...candidateIds].sort((a, b) => scoreOf.get(b) - scoreOf.get(a));
}

// Quiénes PUDIERON aparecer en la boleta de un juego — mismo cálculo que
// rankParticipants(), pero armando primero el participantIds desde cero.
// Exportada para que jugador.js/medallas.js puedan filtrar con esto los
// votos guardados: si se edita el box score de un juego DESPUÉS de que ya
// se votó (llega el capture real, se agrega una sustitución, etc.), un
// voto por alguien que ya no entra en el top 6 se queda huérfano en la
// base de datos — sin este filtro seguiría contando para el líder/medallas
// aunque su tarjeta ya ni se muestre (fue justo lo que pasó en g9: un voto
// por Javier Urquiza sobrevivió a que su noche dejara de ser top 6).
export function mvpCandidateIds(game) {
  return new Set(rankParticipants(game, gameParticipantIds(game)));
}

// Quiénes jugaron (bateo, pitcheo o fildeo) — los únicos que pueden votar
// por el MVP de ese juego (la base lo exige con played_in, ver
// supabase/v2.sql). Un voto viejo de alguien que no jugó no cuenta.
export function gameParticipantIds(game) {
  return new Set([
    ...(game.batting ?? []).map((l) => l.playerId),
    ...(game.pitching ?? []).map((l) => l.playerId),
    ...(game.fielding ?? []).map((l) => l.playerId),
  ]);
}

// `mvpBadgeSlot` es el badge de "MVP: nombre" debajo de "Ver replay" (ver
// hero.innerHTML en renderJuegoDetalle) — se actualiza solo para reflejar
// al líder claro del voto; sin un líder claro (empate, o nadie ha votado
// todavía) se queda vacío.
function renderMvpVote(container, game, participantIds, mvpBadgeSlot, isLatest) {
  const gameId = game.id;
  // MVP OFICIAL capturado en data.js (campo `mvp` del juego): manda sobre
  // el voto y cierra la votación de este juego aunque sea el más reciente
  // (así también se ve con Supabase pausado).
  const officialMvp = gameMvp(game);
  if (officialMvp) isLatest = false;

  // Sección visible para TODOS, abierta o cerrada (a petición expresa) —
  // votar sigue requiriendo cuenta de jugador: sin sesión las tarjetas
  // salen como informativas (<div>, ver `interactive` en cardHtml).

  const heading3 = document.createElement("h3");
  heading3.innerHTML = '<i class="fa-solid fa-star"></i>MVP del equipo';
  container.appendChild(heading3);

  // Sin hint cuando la votación sigue abierta — las tarjetas ya se explican
  // solas (botón vs. tarjeta informativa). Cerrada, sí se avisa por qué ya
  // no se puede votar.
  if (!isLatest) {
    const hint = document.createElement("p");
    hint.className = "subtitle";
    hint.textContent = "La votación de este juego ya cerró.";
    container.appendChild(hint);
  }

  const gridEl = document.createElement("div");
  gridEl.className = "mvp-vote-grid";
  container.appendChild(gridEl);

  const candidateIds = rankParticipants(game, participantIds);
  // El MVP oficial siempre sale en la boleta, aunque no haya quedado en el
  // top por números.
  if (officialMvp && !candidateIds.includes(officialMvp)) candidateIds.push(officialMvp);
  const pitchingByPlayer = new Map((game.pitching ?? []).map((l) => [l.playerId, l]));

  function cardHtml(playerId, voteCount, myVote, myId, isLeader) {
    const player = PLAYERS.find((p) => p.id === playerId);
    if (!player) return "";
    const isMine = playerId === myVote;
    // No puedes votar por ti mismo, y ya no se puede votar en absoluto si
    // este ya no es el juego más reciente (isLatest) — tu propia tarjeta
    // (o todas, si la votación cerró) se queda como informativa (<div>, no
    // <button>).
    const interactive = isLatest && !!myId && participantIds.has(myId) && playerId !== myId;
    const tag = interactive ? "button" : "div";
    const attrs = interactive ? `type="button" data-vote-for="${playerId}"` : "";
    // La estrella del MVP sale aunque no haya votos (MVP oficial de
    // data.js con Supabase pausado, ver officialMvp arriba).
    const countBadge = isLeader
      ? `<span class="mvp-vote-count mvp-vote-count--leader" title="MVP del juego"><i class="fa-solid fa-star"></i></span>`
      : voteCount > 0
        ? `<span class="mvp-vote-count">${voteCount}</span>`
        : "";
    // Decisión de pitcheo (si tuvo) — sin esto, un cerrador que entró a la
    // boleta solo por su Salvamento se vería con puros ceros, sin ninguna
    // pista de por qué está ahí. Victoria en verde, Salvamento en amarillo.
    const pitchingLine = pitchingByPlayer.get(playerId);
    const decision = pitchingLine?.decision;
    const decisionClass = decision === "W" ? " mvp-vote-decision--win" : decision === "SV" ? " mvp-vote-decision--save" : "";
    const decisionBadge = decision ? `<span class="mvp-vote-decision${decisionClass}">${decision}</span>` : "";
    // Si pitcheó en este juego, sus números son de pitcheo (carreras
    // permitidas, bases por bolas, ponches, home runs permitidos) — el AVG/
    // RBI/PO/A de bateo no dicen nada de una buena salida en la lomita.
    const statsHtml = pitchingLine
      ? `
        <span class="mvp-vote-stat"><b>${pitchingLine.R ?? 0}</b><small>R</small></span>
        <span class="mvp-vote-stat"><b>${pitchingLine.BB ?? 0}</b><small>BB</small></span>
        <span class="mvp-vote-stat"><b>${pitchingLine.SO ?? 0}</b><small>SO</small></span>
        <span class="mvp-vote-stat"><b>${pitchingLine.HR ?? 0}</b><small>HR</small></span>
      `
      : (() => {
          const { avg, r, rbi, po, a } = mvpCardStats(game, playerId);
          return `
            <span class="mvp-vote-stat"><b>${avg}</b><small>AVG</small></span>
            <span class="mvp-vote-stat"><b>${r}</b><small>R</small></span>
            <span class="mvp-vote-stat"><b>${rbi}</b><small>RBI</small></span>
            <span class="mvp-vote-stat"><b>${po}</b><small>PO</small></span>
            <span class="mvp-vote-stat"><b>${a}</b><small>A</small></span>
          `;
        })();
    return `
      <${tag} class="mvp-vote-card${isMine ? " active" : ""}" ${attrs}>
        ${decisionBadge}
        ${countBadge}
        <span class="mvp-vote-avatar" data-avatar-player="${playerId}">${renderAvatar(player, 52)}</span>
        <span class="mvp-vote-name">${escapeHtml(player.name)}</span>
        ${getSession() ? `<div class="mvp-vote-stats">${statsHtml}</div>` : ""}
      </${tag}>
    `;
  }

  gridEl.addEventListener("click", async (e) => {
    const card = e.target.closest("[data-vote-for]");
    if (!card || card.disabled) return;
    const votedId = card.dataset.voteFor;
    card.disabled = true;
    try {
      if (card.classList.contains("active")) {
        await deleteMvpVote(gameId);
      } else {
        await setMvpVote(gameId, votedId);
      }
      await refresh();
    } catch {
      // Silencioso a propósito: un error de red no debe romper la
      // sección, se puede reintentar votando de nuevo.
      card.disabled = false;
    }
  });

  const candidateIdSet = new Set(candidateIds);

  async function refresh() {
    // Un voto por alguien que ya no está en la boleta (juego editado después
    // de votado — ver mvpCandidateIds) no debe contar ni para el líder ni
    // para el conteo de nadie: se descarta aquí, no solo al no dibujarlo.
    const rows = (await getMvpVotes(gameId)).filter(
      (r) => candidateIdSet.has(r.voted_player_id) && participantIds.has(r.voter_player_id)
    );
    const counts = new Map();
    for (const r of rows) counts.set(r.voted_player_id, (counts.get(r.voted_player_id) ?? 0) + 1);
    const myId = getCurrentPlayerId();
    const myVote = rows.find((r) => r.voter_player_id === myId)?.voted_player_id ?? null;

    // Líder = quien tiene MÁS votos que cualquier otro — con empate (o sin
    // ningún voto) no hay líder claro, y el badge se queda vacío.
    const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
    const leaderId = sorted.length > 0 && (sorted.length === 1 || sorted[1][1] < sorted[0][1]) ? sorted[0][0] : null;

    // La estrella dorada y el pill de "MVP: nombre" son el resultado FINAL,
    // no un marcador en vivo — mientras la votación sigue abierta (isLatest)
    // el número de votos se ve normal en la tarjeta de quien va ganando,
    // pero sin adelantar quién es el MVP: eso solo se revela al cerrar,
    // cuando llega un juego más reciente y este deja de aceptar votos.
    const displayLeaderId = officialMvp ?? (isLatest ? null : leaderId);

    gridEl.innerHTML = candidateIds
      .map((id) => cardHtml(id, counts.get(id) ?? 0, myVote, myId, id === displayLeaderId))
      .join("");

    if (mvpBadgeSlot) {
      // Franja dorada (a petición expresa; antes una pastilla "MVP: nombre").
      const line = displayLeaderId ? mvpStripLine(game, displayLeaderId) : "";
      mvpBadgeSlot.innerHTML = displayLeaderId
        ? `<a class="game-mvp-strip" href="#/jugador/${displayLeaderId}">
            <i class="fa-solid fa-star" aria-hidden="true"></i>
            <span class="game-mvp-label">MVP del juego</span>
            <b class="game-mvp-name">${escapeHtml(playerName(displayLeaderId))}</b>
            ${line ? `<span class="game-mvp-line">${escapeHtml(line)}</span>` : ""}
          </a>`
        : "";
    }

    // La foto de siempre (fija de data.js o iniciales) ya se pintó arriba
    // sin esperar a nadie — si alguien subió una foto propia a Storage, la
    // reemplaza (mismo patrón que el perfil y los comentarios). Solo para
    // quien de verdad está en la boleta (candidateIds), no todo participantIds.
    for (const id of candidateIds) {
      getAvatarUrl(id).then((url) => {
        if (!url) return;
        const slot = gridEl.querySelector(`[data-avatar-player="${id}"]`);
        if (!slot) return;
        const player = PLAYERS.find((p) => p.id === id);
        slot.innerHTML = `<img class="avatar" src="${url}" alt="${escapeHtml(player?.name ?? id)}" style="width:52px;height:52px;font-size:20.8px;">`;
      });
    }
  }

  refresh();
}

export function renderJuegoDetalle(container, gameId) {
  const { game, playoffContext } = findGame(gameId);

  if (!game) {
    heading(container, "Ese juego no está en la libreta");
    const back = document.createElement("a");
    back.href = "#/juegos";
    back.className = "back-link";
    back.innerHTML = '<i class="fa-solid fa-arrow-left"></i> Volver a juegos';
    container.appendChild(back);
    return;
  }

  const known = game.scoreUs != null && game.scoreThem != null;
  const resultCode = gameResult(game);
  const resultText = RESULT_LABEL[resultCode] ?? "Pendiente";

  const back = document.createElement("a");
  back.href = "#/juegos";
  back.className = "back-link";
  back.innerHTML = '<i class="fa-solid fa-arrow-left"></i> Volver a juegos';
  container.appendChild(back);

  // Hero estilo marcador de transmisión (a petición expresa): VICTORIA /
  // DERROTA en grande y en su color, un renglón por equipo con su marcador
  // en Teko (el que pierde, apagado) y abajo los botones en una sola fila.
  // Renglones en el orden de un marcador de estadio: arriba quien abre la
  // entrada — `weCloseBatting === true` es el rival abriendo; sin dato,
  // nosotros arriba (ver weCloseBatting en data.js).
  const initials = (name) => {
    const words = String(name ?? "").trim().split(/\s+/).filter(Boolean);
    return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? "?").slice(0, 2)).toUpperCase();
  };
  const rowState = (ours) => (!known || resultCode === "T" ? "" : ours === (resultCode === "W") ? " game-board-row--win" : " game-board-row--lose");
  const usRow = `
      <div class="game-board-row${rowState(true)}">
        <img class="game-board-logo" src="assets/logo.png" alt="" />
        <span class="game-board-name">${escapeHtml(TEAM.name)}</span>
        <b class="game-board-runs">${known ? game.scoreUs : "—"}</b>
      </div>`;
  const themRow = `
      <div class="game-board-row${rowState(false)}">
        <i class="game-board-logo game-board-logo--rival">${escapeHtml(initials(game.opponent))}</i>
        <span class="game-board-name">${escapeHtml(game.opponent ?? "Rival")}</span>
        <b class="game-board-runs">${known ? game.scoreThem : "—"}</b>
      </div>`;
  const boardHtml = game.weCloseBatting === true ? themRow + usRow : usRow + themRow;

  // Badge extra solo si el juego viene de PLAYOFFS (findGame arriba) — el
  // marcador de la serie se recalcula en vivo con playoffStatus() a partir
  // de los juegos ya capturados de esa ronda, nunca se guarda a mano.
  const playoffBadgeHtml = playoffContext
    ? (() => {
        const { ourWins, theirWins } = playoffStatus(playoffContext.round);
        return `<div class="game-hero-playoff-badge"><i class="fa-solid fa-trophy"></i> Playoffs · ${escapeHtml(playoffContext.round.name)} · Serie ${ourWins}-${theirWins}</div>`;
      })()
    : "";

  // "Juego 2 · 9na Temporada" (los de playoffs ya llevan su ronda arriba).
  const regular = GAMES.filter((g) => g.season === game.season && !g.playoff).sort(
    (a, b) => a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? "")
  );
  const gameNo = playoffContext ? 0 : regular.findIndex((g) => g.id === game.id) + 1;
  const tagText = [gameNo ? `Juego ${gameNo}` : "", game.season ? `${ordinalTemporada(game.season)} Temporada` : ""].filter(Boolean).join(" · ");

  // Vlog de YouTube del juego, si hay (ver js/views/vlogs.js).
  const vlogId = youtubeId(game.vlogUrl);

  const hero = document.createElement("div");
  hero.className = `game-hero game-hero--${known ? resultCode : "pending"}`;
  hero.innerHTML = `
    ${playoffBadgeHtml}
    <div class="game-hero-result">${known ? resultText : "Marcador pendiente"}</div>
    <div class="game-hero-date">${tagText ? `${tagText} · ` : ""}${formatGameDate(game.date)}${game.time ? ` · ${formatGameTime(game.time)}` : ""}</div>
    <div class="game-board">${boardHtml}</div>
    <div id="mvp-badge-slot"></div>
    <div class="game-hero-actions"></div>
  `;
  container.appendChild(hero);

  // Botones en una sola fila, mismo tamaño: replay, vlog y compartir (el
  // flyer del resultado, ver js/flyers.js — solo con marcador).
  const actions = hero.querySelector(".game-hero-actions");
  if (game.replayUrl) {
    actions.insertAdjacentHTML(
      "beforeend",
      `<a href="${game.replayUrl}" target="_blank" rel="noopener" class="game-action"><i class="fa-solid fa-circle-play"></i> Replay</a>`
    );
  }
  if (vlogId) {
    actions.insertAdjacentHTML(
      "beforeend",
      `<a href="https://www.youtube.com/watch?v=${vlogId}" target="_blank" rel="noopener" class="game-action"><i class="fa-brands fa-youtube"></i> Vlog</a>`
    );
  }
  if (known) {
    const share = shareButton(() =>
      openFlyer(
        (format, color) => resultFlyer(game, playoffContext?.round.name ?? null, format, color),
        `resultado-${game.date}`,
        `Caimanes de Villas ${game.scoreUs} - ${game.scoreThem} ${game.opponent}`
      )
    );
    share.classList.add("game-action");
    actions.appendChild(share);
  }
  if (!actions.children.length) actions.remove();

  // Sin marcador todavía no hay a quién votar — el line-up ni siquiera
  // existe hasta que se captura el juego.
  if (known) {
    const participantIds = new Set([
      ...(game.batting ?? []).map((l) => l.playerId),
      ...(game.pitching ?? []).map((l) => l.playerId),
      ...(game.fielding ?? []).map((l) => l.playerId),
    ]);
    // Juego perdido: sin MVP (a petición expresa) — ni sección ni votación.
    // MVP del equipo (y su badge en el hero): solo con sesión (a petición expresa).
    if (getSession() && gameHasMvp(game)) renderMvpVote(container, game, participantIds, hero.querySelector("#mvp-badge-slot"), mvpVotingOpen(game));
  }

  // Las estadísticas del juego (bateo, pitcheo...) solo con sesión iniciada,
  // a petición expresa; el marcador sigue público.
  if (requireSession(container, "Estadísticas del juego")) return;

  // Tablas en pestañas (a petición expresa: una tras otra, la página pasaba
  // de 4,000 px). Mismo estilo de pestañas que el perfil. Las de Outs y
  // Cambios solo salen si el juego las tiene.
  const PANES = [
    { id: "bateo", label: "Bateo" },
    { id: "pitcheo", label: "Pitcheo" },
    { id: "fildeo", label: "Fildeo" },
    { id: "outs", label: "Outs" },
    { id: "cambios", label: "Cambios" },
  ];
  const tabsBar = document.createElement("div");
  tabsBar.className = "profile-tabs game-tabs";
  tabsBar.setAttribute("role", "tablist");
  container.appendChild(tabsBar);
  const panes = {};
  for (const [i, p] of PANES.entries()) {
    const el = document.createElement("div");
    el.className = "profile-pane";
    el.setAttribute("role", "tabpanel");
    el.hidden = i !== 0;
    container.appendChild(el);
    panes[p.id] = el;
  }
  function showPane(id) {
    for (const btn of tabsBar.querySelectorAll(".profile-tab")) {
      const on = btn.dataset.pane === id;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-selected", String(on));
    }
    for (const [pid, el] of Object.entries(panes)) el.hidden = pid !== id;
  }
  tabsBar.addEventListener("click", (e) => {
    const btn = e.target.closest(".profile-tab");
    if (btn) showPane(btn.dataset.pane);
  });

  // Un jugador puede reingresar (solo por quien lo sustituyó), así que un
  // mismo jugador puede tener varios eventos en el juego; el color del turno
  // al bat refleja su ÚLTIMO evento cronológico (si terminó afuera o adentro).
  const substitutions0 = game.substitutions ?? [];
  const subEventsByPlayer = new Map();
  for (const s of substitutions0) {
    if (s.playerOut) {
      const list = subEventsByPlayer.get(s.playerOut) ?? [];
      list.push({ inning: s.inning ?? 0, role: "out" });
      subEventsByPlayer.set(s.playerOut, list);
    }
    if (s.playerIn) {
      const list = subEventsByPlayer.get(s.playerIn) ?? [];
      list.push({ inning: s.inning ?? 0, role: "in" });
      subEventsByPlayer.set(s.playerIn, list);
    }
  }

  function lastSubEvent(playerId) {
    const events = subEventsByPlayer.get(playerId);
    if (!events || events.length === 0) return null;
    return [...events].sort((a, b) => a.inning - b.inning).at(-1);
  }

  const lineupRows = [...(game.batting ?? [])]
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99))
    .map((line) => {
      const lastEvent = lastSubEvent(line.playerId);
      return {
        playerId: line.playerId,
        order: line.order ?? "",
        subStatus: lastEvent?.role ?? "",
        subInning: lastEvent?.inning,
        name: playerName(line.playerId),
        position: line.position ?? "",
        AB: line.AB ?? 0,
        R: line.R ?? 0,
        H: line.H ?? 0,
        "2B": line["2B"] ?? 0,
        "3B": line["3B"] ?? 0,
        HR: line.HR ?? 0,
        HRC: line.HRC ?? 0,
        RBI: line.RBI ?? 0,
        BB: line.BB ?? 0,
        SO: line.SO ?? 0,
        SB: line.SB ?? 0,
        AVG: formatAvg(line.H ?? 0, line.AB ?? 0),
      };
    });

  const lineupColumns = [
    {
      key: "order",
      label: "#",
      full: "Turno al bat (flecha verde = entró de cambio, roja = salió)",
      numeric: true,
      sticky: true,
      render: (value, row) => {
        if (row.subStatus === "in") {
          return `${value} <span class="stat-green" title="Entró en la entrada ${row.subInning}">▲</span>`;
        }
        if (row.subStatus === "out") {
          return `${value} <span class="stat-red" title="Salió en la entrada ${row.subInning}">▼</span>`;
        }
        return String(value);
      },
    },
    { key: "name", label: "Jugador", sticky: true },
    {
      key: "position",
      label: "Pos",
      full: "Posición",
      render: (value) => renderPositionBadge(value),
    },
    { key: "AB", label: "AB", full: "Turnos al bat", numeric: true },
    { key: "H", label: "H", full: "Hits", numeric: true },
    { key: "2B", label: "2B", full: "Dobles", numeric: true },
    { key: "3B", label: "3B", full: "Triples", numeric: true },
    { key: "HR", label: "HR", full: "Home runs", numeric: true },
    { key: "HRC", label: "HRC", full: "HR Campo", numeric: true },
    { key: "R", label: "R", full: "Carreras", numeric: true },
    { key: "RBI", label: "RBI", full: "Impulsadas", numeric: true },
    { key: "BB", label: "BB", full: "Bases por bolas", numeric: true },
    { key: "SO", label: "SO", full: "Ponches", numeric: true, render: (v) => coloredStat(v, "stat-red") },
    { key: "SB", label: "SB", full: "Bases robadas", numeric: true },
    { key: "AVG", label: "AVG", full: "Promedio del juego", numeric: true },
  ];

  const lineupEl = document.createElement("div");
  panes.bateo.appendChild(lineupEl);
  renderSortableTable(lineupEl, {
    columns: lineupColumns,
    rows: lineupRows,
    defaultSort: "order",
    defaultDir: 1,
    sortable: false,
    onRowClick: (row) => {
      location.hash = `#/jugador/${row.playerId}`;
    },
    rowClass: (row) => (row.playerId === getCurrentPlayerId() ? "row-you" : ""),
  });
  renderGlossary(panes.bateo, lineupColumns);


  const pitchingRows = (game.pitching ?? []).map((line) => ({
    playerId: line.playerId,
    name: playerName(line.playerId),
    IP: line.IP ?? 0,
    H: line.H ?? 0,
    R: line.R ?? 0,
    ER: line.ER ?? 0,
    BB: line.BB ?? 0,
    SO: line.SO ?? 0,
    HR: line.HR ?? 0,
    decision: line.decision ?? "",
  }));

  const pitchingColumns = [
    { key: "name", label: "Jugador", sticky: true },
    { key: "IP", label: "IP", full: "Entradas lanzadas", numeric: true },
    { key: "H", label: "H", full: "Hits permitidos", numeric: true },
    { key: "R", label: "R", full: "Carreras permitidas", numeric: true },
    { key: "ER", label: "ER", full: "Carreras limpias", numeric: true },
    { key: "BB", label: "BB", full: "Bases por bolas", numeric: true },
    { key: "SO", label: "SO", full: "Ponches", numeric: true, render: (v) => coloredStat(v, "stat-green") },
    { key: "HR", label: "HR", full: "Home runs permitidos", numeric: true },
    { key: "decision", label: "Decisión" },
  ];

  const pitchingEl = document.createElement("div");
  panes.pitcheo.appendChild(pitchingEl);
  renderSortableTable(pitchingEl, {
    columns: pitchingColumns,
    rows: pitchingRows,
    defaultSort: "IP",
    sortable: false,
    onRowClick: (row) => {
      location.hash = `#/jugador/${row.playerId}`;
    },
    rowClass: (row) => (row.playerId === getCurrentPlayerId() ? "row-you" : ""),
  });
  renderGlossary(panes.pitcheo, pitchingColumns);


  const battingPositionByPlayer = new Map((game.batting ?? []).map((l) => [l.playerId, l.position]));
  const pitcherIds = new Set((game.pitching ?? []).map((l) => l.playerId));

  const fieldingRows = (game.fielding ?? [])
    .map((line) => {
      const position = battingPositionByPlayer.get(line.playerId) || (pitcherIds.has(line.playerId) ? "P" : "");
      return {
        playerId: line.playerId,
        name: playerName(line.playerId),
        position,
        positionOrder: FIELD_ORDER.includes(position) ? FIELD_ORDER.indexOf(position) : 99,
        PO: line.PO ?? 0,
        A: line.A ?? 0,
        E: line.E ?? 0,
      };
    })
    .sort((a, b) => a.positionOrder - b.positionOrder);

  const fieldingColumns = [
    { key: "name", label: "Jugador", sticky: true },
    {
      key: "position",
      label: "Pos",
      full: "Posición en el campo",
      render: (value) => renderPositionBadge(value),
    },
    { key: "PO", label: "PO", full: "Outs realizados", numeric: true },
    { key: "A", label: "A", full: "Asistencias", numeric: true },
    { key: "E", label: "E", full: "Errores", numeric: true },
  ];

  const fieldingEl = document.createElement("div");
  panes.fildeo.appendChild(fieldingEl);
  renderSortableTable(fieldingEl, {
    columns: fieldingColumns,
    rows: fieldingRows,
    defaultSort: "positionOrder",
    defaultDir: 1,
    sortable: false,
    onRowClick: (row) => {
      location.hash = `#/jugador/${row.playerId}`;
    },
    rowClass: (row) => (row.playerId === getCurrentPlayerId() ? "row-you" : ""),
  });
  renderGlossary(panes.fildeo, fieldingColumns);

  const outsRows = (game.outs ?? []).map((line) => {
    const GO = line.GO ?? 0;
    const FO = line.FO ?? 0;
    const LO = line.LO ?? 0;
    const BO = line.BO ?? 0;
    const RO = line.RO ?? 0;
    const SAC = line.SAC ?? 0;
    return {
      playerId: line.playerId,
      name: playerName(line.playerId),
      GO,
      FO,
      LO,
      BO,
      RO,
      SAC,
      TOTAL: GO + FO + LO + BO + RO + SAC,
    };
  });

  if (outsRows.length > 0) {

    const outsColumns = [
      { key: "name", label: "Jugador", sticky: true },
      { key: "GO", label: "GO", full: "Out por rodado", numeric: true },
      { key: "FO", label: "FO", full: "Out por elevado", numeric: true },
      { key: "LO", label: "LO", full: "Out por línea", numeric: true },
      { key: "BO", label: "BO", full: "Out en base", numeric: true },
      { key: "RO", label: "RO", full: "Out de regla", numeric: true },
      { key: "SAC", label: "SAC", full: "Out por sacrificio", numeric: true },
      { key: "TOTAL", label: "Total", numeric: true },
    ];

    const outsEl = document.createElement("div");
    panes.outs.appendChild(outsEl);
    renderSortableTable(outsEl, {
      columns: outsColumns,
      rows: outsRows,
      defaultSort: "TOTAL",
      onRowClick: (row) => {
        location.hash = `#/jugador/${row.playerId}`;
      },
      rowClass: (row) => (row.playerId === getCurrentPlayerId() ? "row-you" : ""),
    });
    renderGlossary(panes.outs, outsColumns);
  }

  const substitutions = game.substitutions ?? [];
  if (substitutions.length > 0) {

    const subsRows = [...substitutions]
      .sort((a, b) => (a.inning ?? 99) - (b.inning ?? 99))
      .map((s) => ({
        inning: s.inning ?? "",
        type: s.type === "campo" ? "Campo" : "Bateo",
        playerOut: playerName(s.playerOut),
        playerIn: playerName(s.playerIn),
        position: s.position ?? "",
      }));

    const subsColumns = [
      { key: "inning", label: "Entrada", numeric: true },
      { key: "type", label: "Tipo" },
      { key: "playerOut", label: "Sale" },
      { key: "playerIn", label: "Entra" },
      {
        key: "position",
        label: "Pos",
        full: "Posición",
        render: (value) => renderPositionBadge(value),
      },
    ];

    const subsEl = document.createElement("div");
    panes.cambios.appendChild(subsEl);
    renderSortableTable(subsEl, {
      columns: subsColumns,
      rows: subsRows,
      defaultSort: "inning",
      defaultDir: 1,
      sortable: false,
    });
    renderGlossary(panes.cambios, subsColumns);
  }

  // Solo las pestañas que tienen algo.
  const shown = PANES.filter((p) => panes[p.id].children.length);
  for (const p of PANES) if (!panes[p.id].children.length) panes[p.id].remove();
  tabsBar.innerHTML = shown
    .map(
      (p, i) =>
        `<button type="button" class="profile-tab${i === 0 ? " active" : ""}" role="tab" data-pane="${p.id}" aria-selected="${i === 0}">${p.label}</button>`
    )
    .join("");

}
