// Lo que ESCRIBE el panel de admin en Supabase: jugadores, juegos, datos
// sueltos (site_data), fútbol y cuentas. Solo funciona con una sesión de
// admin — la base rechaza todo lo demás (RLS con is_admin(), ver
// supabase/v2.sql). Cada cambio guarda la versión anterior en data_history,
// así que nada se pierde aunque se sobrescriba por error.
//
// Después de guardar hay que llamar reloadSoftbol()/reloadFc(): vuelve a
// pedir los datos y rellena las constantes de js/data.js / js/fc/data.js
// (las mismas que usa el resto del panel), y deja la copia guardada del
// navegador al día para que el sitio abra ya con lo nuevo.
import { getClient } from "./auth.js";
import { fetchSnapshot } from "./remote-data.js";
import { applySoftbolSnapshot } from "./data.js";
import { applyFcSnapshot } from "./fc/data.js";

function client() {
  const c = getClient();
  if (!c) throw new Error("Todavía no hay conexión con la base — espera un segundo e intenta otra vez.");
  return c;
}

function check({ data, error }) {
  if (error) throw new Error(error.message || "La base rechazó el cambio.");
  return data;
}

// Tablas de una fila por elemento: players, games, fc_players, fc_matches.
// `data` es el objeto completo (sin `id`, que va en su propia columna).
export async function saveRow(table, id, data, { sort } = {}) {
  const { id: _drop, ...clean } = data;
  const row = { id, data: clean, updated_at: new Date().toISOString() };
  if (sort !== undefined) row.sort = sort;
  return check(await client().from(table).upsert(row, { onConflict: "id" }).select("id"));
}

export async function deleteRow(table, id) {
  return check(await client().from(table).delete().eq("id", id));
}

// Siguiente `sort` (para que lo nuevo quede al final de la lista).
export async function nextSort(table) {
  const rows = check(await client().from(table).select("sort").order("sort", { ascending: false }).limit(1));
  return (rows?.[0]?.sort ?? 0) + 1;
}

// Filas tal cual están en la base (id, sort, data) — para los editores JSON.
export async function listRows(table) {
  return check(await client().from(table).select("id, sort, data").order("sort").order("id"));
}

// site_data: una fila por llave (TEAM, PLAYOFFS, SCHEDULE, FC_TEAM...).
export async function saveSite(key, data) {
  return check(
    await client()
      .from("site_data")
      .upsert({ key, data, updated_at: new Date().toISOString() }, { onConflict: "key" })
      .select("key")
  );
}

export async function listSite() {
  return check(await client().from("site_data").select("key, data").order("key"));
}

// ---- Cuentas ----
// Cada cuenta trae `last_sign_in_at` (último inicio de sesión, de Auth — ver
// supabase/v18.sql). Si ese SQL todavía no se corre, se queda en undefined y
// la lista sale igual.
export async function listAccounts() {
  const [accounts, signIns] = await Promise.all([
    client()
      .from("accounts")
      .select("*")
      .order("created_at", { ascending: false })
      .then(check),
    client()
      .rpc("admin_last_sign_ins")
      .then(({ data, error }) => (error ? null : data))
      .catch(() => null),
  ]);
  if (!signIns) return accounts;
  const last = new Map(signIns.map((r) => [r.user_id, r.last_sign_in_at]));
  return accounts.map((a) => ({ ...a, last_sign_in_at: last.get(a.user_id) ?? null }));
}

// Borra la cuenta por completo (usuario de Auth + su fila de accounts), ver
// supabase/v8.sql. El jugador ligado no se toca.
export async function deleteAccount(userId) {
  return check(await client().rpc("admin_delete_account", { uid: userId }));
}

export async function updateAccount(userId, fields) {
  return check(await client().from("accounts").update(fields).eq("user_id", userId).select("user_id"));
}

// ---- Volver a cargar ----
function storeAndNotify(cacheKey, snap, source) {
  try {
    localStorage.setItem(cacheKey, JSON.stringify(snap));
  } catch {
    // Sin espacio: el sitio la pedirá solo.
  }
  window.dispatchEvent(new CustomEvent("caimanes:data-changed", { detail: { source } }));
}

export async function reloadSoftbol() {
  const snap = await fetchSnapshot("softbol_snapshot");
  applySoftbolSnapshot(snap);
  storeAndNotify("caimanes:data:softbol", snap, "softbol_snapshot");
}

export async function reloadFc() {
  const snap = await fetchSnapshot("fc_snapshot");
  applyFcSnapshot(snap);
  storeAndNotify("caimanes:data:futbol", snap, "fc_snapshot");
}
