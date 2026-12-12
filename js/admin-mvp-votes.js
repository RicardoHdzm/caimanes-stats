// admin.html → Hoy: "Ver votos" en la tarjeta de Votación MVP. Lista quién
// votó por quién en el último juego (sóftbol) o partido (fútbol), agrupado
// por el votado (más votos arriba). Los votos que no cuentan (por sí mismo,
// de alguien que no jugó, o por alguien que ya no es candidato) salen
// aparte con el motivo — mismas reglas que el conteo del sitio
// (mvpCountsFromVotes en js/views/jugador.js y js/fc/votes.js).
import { getClient } from "./auth.js";
import { getMvpVotes } from "./db.js";
import { escapeHtml } from "./ui.js";

async function softbolVotes(game) {
  const [{ playerName }, { mvpCandidateIds, gameParticipantIds }] = await Promise.all([import("./stats.js"), import("./views/juego.js")]);
  const votes = await getMvpVotes(game.id);
  const candidates = mvpCandidateIds(game);
  const voters = gameParticipantIds(game);
  const why = (v) =>
    v.voter_player_id === v.voted_player_id
      ? "votó por sí mismo"
      : !voters.has(v.voter_player_id)
        ? "no jugó"
        : !candidates.has(v.voted_player_id)
          ? "ya no es candidato"
          : "";
  return { votes, why, name: playerName };
}

async function futbolVotes(match) {
  const { appearedIn, playerName } = await import("./fc/stats.js");
  const { data, error } = await getClient().from("fc_mvp_votes").select("voter_player_id, voted_player_id").eq("match_id", match.id);
  if (error) throw error;
  const ids = appearedIn(match);
  const why = (v) =>
    v.voter_player_id === v.voted_player_id
      ? "votó por sí mismo"
      : !ids.has(v.voter_player_id)
        ? "no jugó"
        : !ids.has(v.voted_player_id)
          ? "el votado no jugó"
          : "";
  return { votes: data ?? [], why, name: playerName };
}

// Pinta los votos de `game` en `el`. `sport`: "softbol" | "futbol".
export async function renderMvpVotes(el, sport, game) {
  el.innerHTML = `<p class="admin-mvp-votes-empty">Cargando votos…</p>`;
  const { votes, why, name } = sport === "futbol" ? await futbolVotes(game) : await softbolVotes(game);
  if (!votes.length) {
    el.innerHTML = `<p class="admin-mvp-votes-empty">Todavía nadie ha votado.</p>`;
    return;
  }
  const n = (id) => escapeHtml(name(id) || id);
  const valid = new Map();
  const invalid = [];
  for (const v of votes) {
    const reason = why(v);
    if (reason) invalid.push({ ...v, reason });
    else valid.set(v.voted_player_id, [...(valid.get(v.voted_player_id) ?? []), v.voter_player_id]);
  }
  const groups = [...valid.entries()].sort((a, b) => b[1].length - a[1].length || String(name(a[0])).localeCompare(String(name(b[0])), "es"));
  const total = groups.reduce((s, [, from]) => s + from.length, 0);
  el.innerHTML =
    `<p class="admin-mvp-votes-total">${total} voto${total === 1 ? "" : "s"} válido${total === 1 ? "" : "s"}</p>` +
    (groups.length
      ? `<ol class="admin-mvp-votes-list">${groups
          .map(
            ([voted, from]) => `
        <li>
          <strong>${n(voted)}</strong> <span class="admin-mvp-votes-count">${from.length}</span>
          <span class="admin-mvp-votes-from">${from.map(n).sort((a, b) => a.localeCompare(b, "es")).join(", ")}</span>
        </li>`
          )
          .join("")}</ol>`
      : "") +
    (invalid.length
      ? `<p class="admin-mvp-votes-total">No cuentan</p><ul class="admin-mvp-votes-list is-invalid">${invalid
          .map((v) => `<li>${n(v.voter_player_id)} → ${n(v.voted_player_id)} <span class="admin-mvp-votes-from">${escapeHtml(v.reason)}</span></li>`)
          .join("")}</ul>`
      : "");
}
