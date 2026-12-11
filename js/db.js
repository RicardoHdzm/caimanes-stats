// Consultas a Supabase que no son de sesión/login (eso vive en js/auth.js) ni
// la carga de datos del sitio (js/data.js + js/remote-data.js): estado de
// pago, votos de MVP, lo que cada jugador edita de su perfil y su foto. Lo
// que escribe el admin (juegos, jugadores, cuentas...) está en
// js/admin-data.js. Las vistas importan de aquí, nunca hablan con Supabase
// directo.
import { getClient, getCurrentPlayerId, getSession } from "./auth.js";
import { PLAYERS, DUES_PAID, DUES_FEE, CURRENT_SEASON } from "./data.js";

export { getClient };

// Reintenta una consulta de lectura hasta 2 veces (3 intentos en total, con
// pausas cada vez más largas) antes de rendirse: en el campo la señal es
// intermitente. `queryFn` regresa `{ data, error }` (la forma del cliente de
// Supabase). También para escrituras que se pueden repetir sin duplicar nada
// (upsert/update/delete/rpc idempotente).
export async function runQuery(queryFn) {
  let result = await queryFn();
  for (const delay of [800, 2000]) {
    if (!result.error) break;
    await new Promise((resolve) => setTimeout(resolve, delay));
    result = await queryFn();
  }
  return result;
}

// ---- Estado de pago de inscripción ----
//
// Sale de DUES_PAID (site_data en Supabase, se edita en Admin → Pagos), solo
// de la temporada ACTUAL. Valores: true (pagó), false (pendiente) o "saldo"
// (abonó, le falta). En DUES_PAID también puede venir una cantidad (ej. 500):
// aquí se traduce a uno de esos tres. Quien no aparece cuenta como pagado.
// `fee`: lo que le toca pagar a ese jugador (duesFeeFor).
export function duesStatus(v, fee = DUES_FEE) {
  if (typeof v !== "number") return v ?? true;
  return v >= fee ? true : v > 0 ? "saldo" : false;
}

// Cuánto lleva pagado: true = su cuota, false = 0, número = ese número,
// "saldo" sin cantidad = null (no se sabe).
export function duesAmount(v, fee = DUES_FEE) {
  if (typeof v === "number") return v;
  if (v === "saldo") return null;
  return (v ?? true) ? fee : 0;
}

// Fracción de la inscripción que paga (1 = completa, 0.5 = mitad de precio;
// "_discount" de la temporada, ver DUES_PAID en js/data.js).
export function duesShareFor(playerId, seasonDues = DUES_PAID[CURRENT_SEASON] ?? {}) {
  const share = Number(seasonDues._discount?.[playerId]);
  return share >= 0 && share < 1 ? share : 1;
}

// Su cuota en pesos.
export function duesFeeFor(playerId, seasonDues) {
  return Math.round(DUES_FEE * duesShareFor(playerId, seasonDues) * 100) / 100;
}

export async function getDuesMap() {
  const seasonDues = DUES_PAID[CURRENT_SEASON] ?? {};
  return new Map(PLAYERS.map((p) => [p.id, duesStatus(seasonDues[p.id], duesFeeFor(p.id, seasonDues))]));
}

// Solo con sesión iniciada (a petición expresa): sin sesión, null — el perfil
// y el Medallero no muestran Rich kid / A plazos / Moroso.
export async function getDuesForPlayer(playerId) {
  // Sin DUES_PAID todavía (los datos se pidieron antes de la sesión y se
  // están volviendo a pedir): tampoco, para no mostrar a todos como pagados.
  if (!getSession() || !Object.keys(DUES_PAID).length) return null;
  const seasonDues = DUES_PAID[CURRENT_SEASON] ?? {};
  return duesStatus(seasonDues[playerId], duesFeeFor(playerId, seasonDues));
}

// Para Admin → Pagos: id -> { status, amount, raw, fee, share }.
export function getDuesDetail(playerIds) {
  const seasonDues = DUES_PAID[CURRENT_SEASON] ?? {};
  return new Map(
    playerIds.map((id) => {
      const fee = duesFeeFor(id, seasonDues);
      const raw = seasonDues[id];
      return [id, { status: duesStatus(raw, fee), amount: duesAmount(raw, fee), raw, fee, share: duesShareFor(id, seasonDues) }];
    })
  );
}

// ---- Voto de MVP por juego (mvp_votes) ----
//
// Lectura pública. Votar exige cuenta ligada a un jugador que JUGÓ ese juego
// (y votar por alguien que también jugó) — lo valida la base (played_in en
// supabase/v2.sql) y la página lo refleja (js/views/juego.js).
export async function getMvpVotes(gameId) {
  const client = getClient();
  if (!client) return [];
  const { data, error } = await runQuery(() =>
    client.from("mvp_votes").select("voter_player_id, voted_player_id").eq("game_id", gameId)
  );
  return error || !data ? [] : data;
}

export async function setMvpVote(gameId, votedPlayerId) {
  const client = getClient();
  const voterId = getCurrentPlayerId();
  if (!client || !voterId) throw new Error("Necesitas una cuenta ligada a un jugador para votar.");
  const { error } = await runQuery(() =>
    client.from("mvp_votes").upsert({ game_id: gameId, voter_player_id: voterId, voted_player_id: votedPlayerId })
  );
  if (error) throw error;
}

export async function deleteMvpVote(gameId) {
  const client = getClient();
  const voterId = getCurrentPlayerId();
  if (!client || !voterId) throw new Error("Necesitas una cuenta ligada a un jugador para quitar tu voto.");
  const { error } = await runQuery(() => client.from("mvp_votes").delete().eq("game_id", gameId).eq("voter_player_id", voterId));
  if (error) throw error;
}

// ---- Lo que cada jugador edita de sí mismo ----
//
// Número, canción de entrada y cumpleaños viven en su registro de players
// (Supabase). set_my_player_fields (v5.sql) solo deja tocar esas
// llaves de la fila del jugador ligado a la cuenta. Un valor null borra la
// llave. Tras guardar, se actualiza el jugador en memoria (PLAYERS) para que
// todo el sitio lo vea sin recargar.
async function setMyPlayerFields(fields) {
  const client = getClient();
  const playerId = getCurrentPlayerId();
  if (!client || !playerId) throw new Error("Necesitas una cuenta ligada a un jugador.");
  const { data, error } = await runQuery(() => client.rpc("set_my_player_fields", { fields }));
  if (error) throw error;
  const player = PLAYERS.find((p) => p.id === playerId);
  if (player) {
    for (const [k, v] of Object.entries(fields)) {
      if (v === null) delete player[k];
      else player[k] = v;
    }
  }
  return data;
}

// Lo que cada jugador edita de sí mismo (#/editar-perfil): número, canción
// de entrada y cumpleaños, en una sola escritura. Solo se mandan las llaves
// que vienen; walkup null = sin canción.
export function saveMyProfile(changes) {
  const fields = {};
  if ("number" in changes) fields.number = changes.number;
  if ("walkup" in changes) fields.walkup = changes.walkup ?? null;
  if ("birthdayMonth" in changes) fields.birthdayMonth = changes.birthdayMonth || null;
  if ("birthdayDay" in changes) fields.birthdayDay = changes.birthdayDay || null;
  return setMyPlayerFields(fields);
}

// Cumpleaños de un jugador (o null si no lo puso).
export function playerProfile(player) {
  if (!player?.birthdayMonth || !player?.birthdayDay) return null;
  return { birthdayMonth: player.birthdayMonth, birthdayDay: player.birthdayDay };
}

// ---- Foto de perfil personalizada: ver js/avatars.js ----
export { getAvatarUrl, uploadAvatar } from "./avatars.js";
