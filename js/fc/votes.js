// Voto del Jugador del partido de CAIMANES FC (tabla fc_mvp_votes, ver
// supabase/v11.sql). Mismas reglas que el MVP del sóftbol (js/views/juego.js):
//   · Solo se vota en el partido jugado MÁS RECIENTE; en cuanto se captura
//     otro, la votación del anterior se cierra con lo que ya se votó.
//   · Votan los jugadores con cuenta que jugaron ESE partido, por otro que
//     también jugó (no por sí mismos). La base lo vuelve a revisar.
//   · Gana quien tiene más votos que cualquier otro (empate = nadie). El
//     resultado no se ve hasta que la votación cierra.
//   · Si el admin pone el MVP a mano (`mvp` del partido), ese manda y no se
//     vota. También puede cerrar la votación antes (`mvpClosed`, botón en
//     Admin → Hoy): gana el que iba arriba.
// Los votos son de lectura pública: se piden con un fetch directo (sin
// esperar al cliente de Supabase) y el ganador de cada votación cerrada se
// guarda en el partido como `votedMvp` (ver matchMvp en js/fc/stats.js), así
// cuenta en estadísticas, medallas, récords, etc.
import { FC_MATCHES } from "./data.js";
import { isPlayed, appearedIn, playedMatches } from "./stats.js";
import { getClient, getCurrentPlayerId } from "../auth.js";
import { SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_CONFIGURED } from "../supabase-config.js";

let votes = []; // [{ match_id, voter_player_id, voted_player_id }]

// El partido que todavía acepta votos (el jugado más reciente, de cualquier
// temporada), o null.
export function openVoteMatch() {
  const latest = playedMatches(null)[0] ?? null;
  return latest && !latest.mvp && !latest.mvpClosed ? latest : null;
}

// Votos válidos de un partido: de alguien que jugó, por alguien que jugó.
export function votesFor(m) {
  const ids = appearedIn(m);
  return votes.filter((v) => v.match_id === m.id && ids.has(v.voter_player_id) && ids.has(v.voted_player_id) && v.voter_player_id !== v.voted_player_id);
}

// Conteo y líder claro (o null) de un partido.
export function tally(m) {
  const counts = new Map();
  for (const v of votesFor(m)) counts.set(v.voted_player_id, (counts.get(v.voted_player_id) ?? 0) + 1);
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  const leader = sorted.length && (sorted.length === 1 || sorted[1][1] < sorted[0][1]) ? sorted[0][0] : null;
  return { counts, leader };
}

// A quién votó el jugador de la sesión en un partido (o null).
export function myVote(m) {
  const me = getCurrentPlayerId();
  return votes.find((v) => v.match_id === m.id && v.voter_player_id === me)?.voted_player_id ?? null;
}

// Pone `votedMvp` en cada partido con la votación ya cerrada. Hay que
// volver a llamarla cuando llegan datos nuevos (los partidos se reemplazan).
export function applyVotedMvps() {
  const open = openVoteMatch();
  for (const m of FC_MATCHES) {
    delete m.votedMvp;
    if (!isPlayed(m) || m.mvp || m === open) continue;
    const { leader } = tally(m);
    if (leader) m.votedMvp = leader;
  }
}

// Pide todos los votos (son pocos: una fila por jugador por partido). Si el
// ganador de alguna votación cambió, avisa con "caimanes:fc-votes" para
// repintar.
export async function loadFcVotes() {
  if (!SUPABASE_CONFIGURED) return;
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/fc_mvp_votes?select=match_id,voter_player_id,voted_player_id`, {
      headers: { apikey: SUPABASE_ANON_KEY, Authorization: `Bearer ${SUPABASE_ANON_KEY}` },
      cache: "no-store",
    });
    if (!res.ok) return; // Sin la tabla todavía (falta correr el SQL): no pasa nada.
    const before = FC_MATCHES.map((m) => m.votedMvp ?? "").join();
    votes = await res.json();
    applyVotedMvps();
    if (FC_MATCHES.map((m) => m.votedMvp ?? "").join() !== before) window.dispatchEvent(new Event("caimanes:fc-votes"));
  } catch {
    // Sin señal: se queda con lo que había.
  }
}

// Votar (o cambiar el voto) / quitar el voto, como el jugador de la sesión.
export async function castFcVote(matchId, votedId) {
  const client = getClient();
  const me = getCurrentPlayerId();
  if (!client || !me) throw new Error("Necesitas una cuenta ligada a un jugador para votar.");
  const { error } = await client.from("fc_mvp_votes").upsert({ match_id: matchId, voter_player_id: me, voted_player_id: votedId });
  if (error) throw error;
  votes = votes.filter((v) => !(v.match_id === matchId && v.voter_player_id === me));
  votes.push({ match_id: matchId, voter_player_id: me, voted_player_id: votedId });
}

export async function removeFcVote(matchId) {
  const client = getClient();
  const me = getCurrentPlayerId();
  if (!client || !me) throw new Error("Necesitas una cuenta ligada a un jugador.");
  const { error } = await client.from("fc_mvp_votes").delete().eq("match_id", matchId).eq("voter_player_id", me);
  if (error) throw error;
  votes = votes.filter((v) => !(v.match_id === matchId && v.voter_player_id === me));
}
