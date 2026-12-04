// Consultas a Supabase que no son de sesión/login (eso vive en js/auth.js) ni
// la carga de datos del sitio (js/data.js + js/remote-data.js): estado de
// pago, votos de MVP, lo que cada jugador edita de su perfil y su foto. Lo
// que escribe el admin (juegos, jugadores, cuentas...) está en
// js/admin-data.js. Las vistas importan de aquí, nunca hablan con Supabase
// directo.
import { getClient, getCurrentPlayerId } from "./auth.js";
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
export function duesStatus(v) {
  if (typeof v !== "number") return v ?? true;
  return v >= DUES_FEE ? true : v > 0 ? "saldo" : false;
}

// Cuánto lleva pagado: true = DUES_FEE, false = 0, número = ese número,
// "saldo" sin cantidad = null (no se sabe).
export function duesAmount(v) {
  if (typeof v === "number") return v;
  if (v === "saldo") return null;
  return (v ?? true) ? DUES_FEE : 0;
}

export async function getDuesMap() {
  const seasonDues = DUES_PAID[CURRENT_SEASON] ?? {};
  return new Map(PLAYERS.map((p) => [p.id, duesStatus(seasonDues[p.id])]));
}

export async function getDuesForPlayer(playerId) {
  const seasonDues = DUES_PAID[CURRENT_SEASON] ?? {};
  return duesStatus(seasonDues[playerId]);
}

// Para Admin → Pagos: id -> { status, amount, raw }.
export function getDuesDetail(playerIds) {
  const seasonDues = DUES_PAID[CURRENT_SEASON] ?? {};
  return new Map(
    playerIds.map((id) => [id, { status: duesStatus(seasonDues[id]), amount: duesAmount(seasonDues[id]), raw: seasonDues[id] }])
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
// Posición, canción de entrada, bio y cumpleaños viven en su registro de
// players (Supabase). set_my_player_fields (v2.sql) solo deja tocar esas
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

export function setPosition(_playerId, position) {
  return setMyPlayerFields({ position: position || "" });
}

export function setWalkup(_playerId, { title, artist, url }) {
  return setMyPlayerFields({ walkup: { title, ...(artist ? { artist } : {}), ...(url ? { url } : {}) } });
}

export function setProfile({ bio, birthdayMonth, birthdayDay }) {
  return setMyPlayerFields({
    bio: bio || null,
    birthdayMonth: birthdayMonth || null,
    birthdayDay: birthdayDay || null,
  });
}

// Bio y cumpleaños de un jugador (o null si no puso nada).
export function playerProfile(player) {
  if (!player) return null;
  if (!player.bio && !player.birthdayMonth && !player.birthdayDay) return null;
  return { bio: player.bio ?? "", birthdayMonth: player.birthdayMonth ?? null, birthdayDay: player.birthdayDay ?? null };
}

// ---- Foto de perfil personalizada (Storage, bucket "avatars") ----
//
// Cada foto es un archivo en Storage, "{playerId}/avatar" (se sobreescribe al
// cambiarla). Lectura pública; subirla exige sesión y ser ese jugador
// (políticas en supabase/schema.sql). getPublicUrl() no avisa si el archivo
// existe, así que se comprueba con list() primero (null = "no tiene foto":
// fallback a la foto del sitio / iniciales y medalla "Selfie!").
// Cache en memoria por sesión; un error de red no se cachea.
const avatarUrlCache = new Map();

export async function getAvatarUrl(playerId) {
  if (avatarUrlCache.has(playerId)) return avatarUrlCache.get(playerId);
  const client = getClient();
  if (!client) return null;
  const { data, error } = await runQuery(() => client.storage.from("avatars").list(playerId, { search: "avatar" }));
  if (error) return null;
  if (!data || data.length === 0) {
    avatarUrlCache.set(playerId, null);
    return null;
  }
  const publicUrl = client.storage.from("avatars").getPublicUrl(`${playerId}/avatar`).data.publicUrl;
  // "?v=" con la fecha real de modificación: misma foto = misma URL (el
  // navegador la cachea); foto nueva = URL nueva.
  const version = data[0]?.updated_at ? new Date(data[0].updated_at).getTime() : null;
  const url = version ? `${publicUrl}?v=${version}` : publicUrl;
  avatarUrlCache.set(playerId, url);
  return url;
}

export async function uploadAvatar(playerId, file) {
  const client = getClient();
  if (!client) throw new Error("No hay conexión con la base de datos.");
  const { error } = await runQuery(() =>
    client.storage.from("avatars").upload(`${playerId}/avatar`, file, { upsert: true, contentType: file.type })
  );
  if (error) throw error;
  avatarUrlCache.delete(playerId);
}
