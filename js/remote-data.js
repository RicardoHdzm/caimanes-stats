// Carga los datos de un sitio (sóftbol o fútbol) desde Supabase: UNA sola
// consulta (softbol_snapshot / fc_snapshot, ver supabase/v2.sql) con todo lo
// que antes vivía en js/data.js y js/fc/data.js.
//
// Para que abra rápido y funcione sin señal, la última copia se guarda en el
// navegador (localStorage):
//   · Con copia guardada: se usa de inmediato y, en paralelo, se pide la
//     versión nueva. Si cambió, se guarda y se avisa con el evento
//     "caimanes:data-changed" (js/main.js y js/fc/main.js vuelven a pintar).
//   · Sin copia (primera visita): se espera a la base.
//   · admin.html siempre espera la versión nueva (para editar sobre lo último).
//
// No usa el cliente de Supabase (pesa); es un fetch directo a la API REST
// con la llave pública — la lectura es pública de por sí (RLS en v2.sql).
// Con sesión iniciada manda además la sesión: el estado de pago y los
// cumpleaños solo vienen así (supabase/v13.sql). Al entrar o salir se vuelven
// a pedir (ver "caimanes:auth-changed" al final).
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";

const TIMEOUT_MS = 10000;

// La sesión que guarda supabase-js en este navegador (sb-<proyecto>-auth-token),
// sin cargar el cliente. null si no hay o ya caducó (el cliente la renueva
// al arrancar y entonces se vuelven a pedir los datos).
function sessionToken() {
  try {
    const ref = new URL(SUPABASE_URL).hostname.split(".")[0];
    const saved = JSON.parse(localStorage.getItem(`sb-${ref}-auth-token`) ?? "null");
    if (!saved?.access_token || (saved.expires_at ?? 0) * 1000 < Date.now() + 30000) return null;
    return saved.access_token;
  } catch {
    return null;
  }
}

async function request(rpcName, token) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    return await fetch(`${SUPABASE_URL}/rest/v1/rpc/${rpcName}`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${token ?? SUPABASE_ANON_KEY}`,
        "Content-Type": "application/json",
      },
      body: "{}",
      cache: "no-store",
      signal: ctrl.signal,
    });
  } finally {
    clearTimeout(timer);
  }
}

// rpcName -> si la última respuesta que llegó fue con sesión.
const withSession = new Map();

export async function fetchSnapshot(rpcName) {
  let token = sessionToken();
  let res = await request(rpcName, token);
  // Sesión rechazada (caducó a medio camino): como visitante.
  if (token && res.status === 401) {
    token = null;
    res = await request(rpcName, null);
  }
  if (!res.ok) throw new Error(`${rpcName}: HTTP ${res.status}`);
  const data = await res.json();
  withSession.set(rpcName, !!token);
  return data;
}

function readCache(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? { raw, data: JSON.parse(raw) } : null;
  } catch {
    return null;
  }
}

function writeCache(key, raw) {
  try {
    localStorage.setItem(key, raw);
  } catch {
    // Sin espacio o modo privado: no pasa nada, la próxima vez se pide otra vez.
  }
}

// `apply(snapshot)` llena las constantes del módulo de datos. Regresa true si
// hay datos (de la base o de la copia guardada).
// Lo que ya se cargó, para volver a pedirlo al entrar o salir de la cuenta.
const loaded = new Map(); // rpcName -> { cacheKey, apply }

export async function loadSnapshot(rpcName, cacheKey, apply) {
  loaded.set(rpcName, { cacheKey, apply });
  const fresh = /admin\.html$/.test(location.pathname);
  const cached = fresh ? null : readCache(cacheKey);

  const request = fetchSnapshot(rpcName).then((data) => {
    const raw = JSON.stringify(data);
    writeCache(cacheKey, raw);
    return { raw, data };
  });

  if (cached) {
    apply(cached.data);
    request
      .then(({ raw, data }) => {
        if (raw === cached.raw) return;
        apply(data);
        window.dispatchEvent(new CustomEvent("caimanes:data-changed", { detail: { source: rpcName } }));
      })
      .catch((err) => console.warn("No se pudieron actualizar los datos:", err));
    return true;
  }

  try {
    apply((await request).data);
    return true;
  } catch (err) {
    // Un reintento (un hipo de red al abrir la página).
    try {
      const data = await fetchSnapshot(rpcName);
      writeCache(cacheKey, JSON.stringify(data));
      apply(data);
      return true;
    } catch {
      console.error("No se pudieron cargar los datos:", err);
      return false;
    }
  }
}

// Vacía un arreglo/objeto y lo vuelve a llenar SIN cambiar la referencia:
// los demás módulos importan estas constantes y deben ver el contenido nuevo.
export function refill(target, source) {
  if (Array.isArray(target)) {
    target.splice(0, target.length, ...(Array.isArray(source) ? source : []));
    return target;
  }
  for (const k of Object.keys(target)) delete target[k];
  if (source && typeof source === "object") Object.assign(target, source);
  return target;
}

// Entraste o saliste: los datos se vuelven a pedir con (o sin) la sesión, para
// que aparezcan (o se vayan) el estado de pago y los cumpleaños.
if (typeof window !== "undefined") {
  window.addEventListener("caimanes:auth-changed", () => {
    const now = !!sessionToken();
    for (const [rpcName, entry] of loaded) {
      if (!withSession.has(rpcName) || withSession.get(rpcName) === now) continue;
      withSession.set(rpcName, now);
      fetchSnapshot(rpcName)
        .then((data) => {
          writeCache(entry.cacheKey, JSON.stringify(data));
          entry.apply(data);
          window.dispatchEvent(new CustomEvent("caimanes:data-changed", { detail: { source: rpcName } }));
        })
        .catch((err) => console.warn("No se pudieron actualizar los datos:", err));
    }
  });
}
