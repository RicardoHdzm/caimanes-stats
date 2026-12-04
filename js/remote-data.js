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
import { SUPABASE_URL, SUPABASE_ANON_KEY } from "./supabase-config.js";

const TIMEOUT_MS = 10000;

export async function fetchSnapshot(rpcName) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${rpcName}`, {
      method: "POST",
      headers: {
        apikey: SUPABASE_ANON_KEY,
        Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
        "Content-Type": "application/json",
      },
      body: "{}",
      cache: "no-store",
      signal: ctrl.signal,
    });
    if (!res.ok) throw new Error(`${rpcName}: HTTP ${res.status}`);
    return await res.json();
  } finally {
    clearTimeout(timer);
  }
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
export async function loadSnapshot(rpcName, cacheKey, apply) {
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
