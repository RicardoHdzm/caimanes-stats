// Autenticación de jugadores con Supabase. Todo lo que tiene que ver con
// "¿quién soy y con qué sesión?" vive aquí — el resto del código nunca habla
// con Supabase directo, solo importa lo que expone este módulo. js/db.js y
// js/admin-data.js hacen lo mismo para las consultas de datos.
//
// Registro abierto: cada jugador crea su cuenta (nombre, correo, contraseña)
// en #/cuenta (js/views/cuenta.js). La base le crea su fila en `accounts`
// sin jugador ligado; el admin la liga a su jugador en admin.html → Cuentas.
// Hasta entonces la cuenta existe pero no puede votar ni editar un perfil.
//
// Una misma cuenta sirve en los dos sitios, pero cada deporte tiene su propio
// jugador ligado: accounts.player_id (sóftbol) y accounts.fc_player_id
// (fútbol). Cada página dice en cuál está con configureAuth() — este módulo
// no importa los datos de ningún deporte.
import { SUPABASE_URL, SUPABASE_ANON_KEY, SUPABASE_CONFIGURED } from "./supabase-config.js";
import { renderAvatar, setPhotosVisible } from "./ui.js";

// sport: "softbol" | "futbol"; players: la lista de jugadores de ese
// deporte; profileHref(id): link a su perfil; avatarPlayer(p): lo que se le
// pasa a renderAvatar en el botón del header.
let sportCfg = {
  sport: "softbol",
  players: [],
  profileHref: (id) => `#/jugador/${id}`,
  avatarPlayer: (p) => p,
};
export function configureAuth(cfg) {
  sportCfg = { ...sportCfg, ...cfg };
}
export function getSport() {
  return sportCfg.sport;
}
export function getSportConfig() {
  return sportCfg;
}

let supabase = null;
let session = null;
// Fila de `accounts` de la sesión actual: { player_id, fc_player_id,
// is_admin, display_name, email, ... } — no viene en la sesión, se pide aparte.
let account = null;
let playerId = null;

// ¿Se llegó desde el link de "restablecer contraseña" del correo? Supabase
// regresa con "#access_token=...&type=recovery" (o "#error=...&error_code=
// otp_expired" si el link ya expiró o ya se usó). Se lee AQUÍ, al cargar el
// módulo, porque el cliente de Supabase consume y borra ese hash al
// arrancar, y su evento "PASSWORD_RECOVERY" sale antes de que initAuth()
// alcance a suscribirse — por eso antes el link solo te dejaba en la
// portada con sesión iniciada, sin pedir la contraseña nueva.
const arrivalHash = new URLSearchParams(location.hash.replace(/^#/, ""));
const arrivedForRecovery = arrivalHash.get("type") === "recovery";
const arrivalError = arrivalHash.get("error_code") || arrivalHash.get("error");

// Admin: accounts.is_admin + accounts.admin_sport (null = los dos deportes,
// "softbol" o "futbol" = solo ese; ver supabase/v9.sql). Solo decide qué
// controles mostrar — la seguridad real la impone Supabase con RLS.
//
// Deportes que administra la cuenta: [], ["softbol"], ["futbol"] o los dos.
export function adminSports() {
  if (!account?.is_admin) return [];
  return account.admin_sport ? [account.admin_sport] : ["softbol", "futbol"];
}
export function isAdminOf(sport) {
  return adminSports().includes(sport);
}
// Admin de los dos deportes (puede eliminar cuentas de jugadores).
export function isFullAdmin() {
  return !!account?.is_admin && !account.admin_sport;
}
// Admin master (accounts.is_master, ver supabase/v10.sql): el único que
// puede hacer admins o quitarle el rol a alguien.
export function isMaster() {
  return !!account?.is_master;
}
// ¿Admin del deporte de este sitio? (ver configureAuth)
export function isAdmin() {
  return isAdminOf(sportCfg.sport);
}
// Link al admin, ya en el "Hoy" del deporte de este sitio. ?from= es para
// que "Volver" del admin regrese a este deporte (ver js/admin-shell.js).
export function adminHref() {
  return sportCfg.sport === "futbol" ? "admin.html?from=futbol#fc-hoy" : "admin.html?from=softbol#hoy";
}
// Nombre viejo, por compatibilidad.
export const isCoach = isAdmin;

export function getAccount() {
  return account;
}

// Le avisa a js/main.js que algo cambió, para que vuelva a pintar la vista
// actual con el estado nuevo. También repinta el botón del header.
function notifyChange() {
  // Lo que solo ven los jugadores: fotos de perfil (renderAvatar) y botones
  // de compartir (html[data-signed-in] en css/styles.css).
  setPhotosVisible(!!session);
  document.documentElement.toggleAttribute("data-signed-in", !!session);
  renderAuthControl();
  window.dispatchEvent(new CustomEvent("caimanes:auth-changed"));
}

async function resolvePlayerId() {
  if (!session) {
    account = null;
    playerId = null;
    return;
  }
  const { data, error } = await supabase.from("accounts").select("*").eq("user_id", session.user.id).maybeSingle();
  // Un error de red deja lo que ya se sabía (no "desliga" a nadie por un hipo).
  if (error) return;
  account = data ?? null;
  playerId = (sportCfg.sport === "futbol" ? account?.fc_player_id : account?.player_id) ?? null;
}

// Tu jugador del OTRO deporte, para seguir apareciendo con tu nombre y foto
// en un sitio donde tu cuenta no está ligada (p. ej. inscrito solo en
// sóftbol y abres el de fútbol). Nombre/foto salen de la copia guardada de
// los datos de ese sitio (js/remote-data.js); si no hay, el nombre de la
// cuenta. null si la cuenta tampoco está ligada allá.
// → { sport, label, id, href, avatar: lo que va a renderAvatar }
export function getOtherSportPlayer() {
  const other = sportCfg.sport === "futbol" ? "softbol" : "futbol";
  const id = other === "futbol" ? account?.fc_player_id : account?.player_id;
  if (!id) return null;
  let p = null;
  try {
    p = JSON.parse(localStorage.getItem(`caimanes:data:${other}`) ?? "null")?.players?.find((x) => x.id === id) ?? null;
  } catch {
    // Sin localStorage o copia dañada: se queda con el nombre de la cuenta.
  }
  const name = p?.name || account?.display_name || "Mi cuenta";
  return {
    sport: other,
    label: other === "futbol" ? "Fútbol" : "Sóftbol",
    id,
    href: `/${other}#/jugador/${encodeURIComponent(id)}`,
    // La foto que subió en ese deporte; si no tiene, su número o iniciales.
    avatar: other === "softbol" ? { name, id, avatar: p?.avatar } : { name, photo: p?.photo },
  };
}

// Vuelve a leer la cuenta (p. ej. en #/cuenta, para ver si el admin ya la ligó).
export async function refreshAccount() {
  if (!supabase || !session) return;
  const before = JSON.stringify(account);
  await resolvePlayerId();
  if (JSON.stringify(account) !== before) notifyChange();
}

// Carga el cliente de Supabase por CDN y resuelve la sesión guardada — la
// parte que puede fallar por un hipo de red, separada de initAuth() de abajo
// para poder reintentarla entera si hace falta.
async function bootAuth() {
  const { createClient } = await import("https://esm.sh/@supabase/supabase-js@2.45.4");
  supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

  const { data } = await supabase.auth.getSession();
  session = data.session;
  await resolvePlayerId();
}

// ¿Hay una sesión guardada en este navegador? (sin cargar el cliente). Sirve
// para no hacer esperar a un invitado mientras se resuelve la sesión.
export function hasStoredSession() {
  try {
    return Object.keys(localStorage).some((k) => k.startsWith("sb-") && k.endsWith("-auth-token"));
  } catch {
    return false;
  }
}

// Se llama una sola vez desde js/main.js al arrancar la app. Si Supabase
// todavía no está configurado (Fase 0 del plan sin terminar), no intenta
// conectarse — evita un error de red confuso antes de tener proyecto.
//
// Reintenta una vez tras un hipo de red — mismo criterio que runQuery/
// runMutation en js/db.js, pero aquí hace más falta todavía: esto es lo
// primero que corre al abrir la página, así que si truena y no se
// reintenta, TODO lo que depende de Supabase (avatares, anuncios, RSVP,
// comentarios...) se queda sin datos hasta que alguien recargue la página a
// mano ("a veces no carga hasta que actualizo"). Si el segundo intento
// también falla, se rinde en silencio — sin red no hay nada más que hacer,
// pero al menos ya no depende de la mala suerte de un solo intento.
export async function initAuth() {
  // "caimanes:auth-ready" = la sesión ya se resolvió lo que se iba a
  // resolver (haya sesión, no haya, o haya fallado la red / no esté
  // configurado Supabase). Se dispara SIEMPRE, una sola vez — js/main.js
  // lo espera (con tope) antes del primer render si hay sesión guardada.
  const announceReady = () => window.dispatchEvent(new CustomEvent("caimanes:auth-ready"));

  if (!SUPABASE_CONFIGURED) {
    announceReady();
    return;
  }
  try {
    await bootAuth();
  } catch {
    await new Promise((resolve) => setTimeout(resolve, 1500));
    try {
      await bootAuth();
    } catch {
      announceReady();
      return;
    }
  }
  notifyChange();
  announceReady();

  // Link de recuperación: pide la contraseña nueva (js/recovery.js). Si el
  // link ya no servía, lo avisa en la misma pantalla.
  if (arrivedForRecovery && session) {
    window.dispatchEvent(new CustomEvent("caimanes:password-recovery"));
  } else if (arrivalError && /otp|expired|access_denied/.test(arrivalError)) {
    window.dispatchEvent(new CustomEvent("caimanes:password-recovery", { detail: { expired: true } }));
  }

  supabase.auth.onAuthStateChange(async (event, newSession) => {
    session = newSession;
    await resolvePlayerId();
    notifyChange();
    // Volviste del correo de "olvidé mi contraseña" (ver resetPassword más
    // abajo) — el cliente detecta el token de recuperación solo en la URL
    // (detectSessionInUrl, default) y dispara esto. js/recovery.js escucha
    // este evento para mostrar el formulario de contraseña nueva.
    if (event === "PASSWORD_RECOVERY") {
      window.dispatchEvent(new CustomEvent("caimanes:password-recovery"));
    }
  });

  // El token de sesión expira cada cierto tiempo (típicamente 1 hora) y se
  // refresca solo con un temporizador interno — pero los navegadores
  // PAUSAN esos temporizadores cuando la pestaña está en segundo plano
  // (celular bloqueado, se cambió de app). Al volver, el token ya expiró y
  // nadie lo refrescó: las consultas protegidas por RLS empiezan a fallar
  // en silencio, aunque runQuery ya reintente (reintentar con un token
  // vencido no arregla nada). Esto es justo la causa de "después de un
  // rato deja de mostrar cosas" que un simple re-render (ver el listener
  // de "visibilitychange" en js/main.js) no resuelve por sí solo.
  // startAutoRefresh()/stopAutoRefresh() es la solución que la propia
  // documentación de Supabase recomienda para este caso — y de paso,
  // forzar un getSession() fresco al volver detecta si el token ya se
  // venció o cambió mientras tanto y avisa al resto de la app.
  document.addEventListener("visibilitychange", () => {
    if (!supabase) return;
    if (document.visibilityState === "visible") {
      supabase.auth.startAutoRefresh();
      supabase.auth.getSession().then(async ({ data }) => {
        // Antes esto avisaba SIEMPRE, así hubiera cambiado algo o no — un
        // simple alt-tab de un segundo terminaba repintando toda la vista
        // actual (y volviendo a pedir avatar/medallas/RSVP/comentarios a
        // Supabase desde cero), lo que se sentía como que "los datos se
        // desconectan" nada más cambiar de pestaña. Ahora solo avisa si la
        // sesión de verdad cambió (se refrescó el token, se cerró sesión en
        // otra pestaña, etc.) — que es el único caso real que justifica
        // repintar. onAuthStateChange (arriba) ya cubre el refresh normal del
        // token; esto es solo para detectar que se venció mientras la
        // pestaña estaba oculta y el refresh automático no alcanzó a correr.
        const changed = data.session?.access_token !== session?.access_token;
        session = data.session;
        if (!changed) return;
        await resolvePlayerId();
        notifyChange();
      });
    } else {
      supabase.auth.stopAutoRefresh();
    }
  });
}

export function getSession() {
  return session;
}

// Secciones solo para quien tiene sesión iniciada (Alineación ideal y el
// comparador, Récords y las estadísticas de cada juego/partido, en los dos
// deportes). Sin sesión pinta el aviso con el botón de iniciar sesión y
// devuelve true: la vista corta ahí. Al entrar, el "caimanes:auth-changed"
// repinta la vista ya completa. `title`: qué es lo que está cerrado.
export function requireSession(container, title = "Solo con sesión iniciada") {
  if (session) return false;
  const card = document.createElement("div");
  card.className = "leader-card account-card login-required";
  card.innerHTML = `
    <p class="account-status-title"><i class="fa-solid fa-lock" aria-hidden="true"></i> ${title}</p>
    <div class="account-actions"><a href="#/cuenta" class="auth-submit">Acceder</a></div>`;
  container.appendChild(card);
  return true;
}

// El jugador ligado a la cuenta EN ESTE DEPORTE (ver configureAuth).
// Síncrono a propósito: las vistas lo llaman durante su render normal (igual
// que leen PLAYERS o TEAM), sin esperar una promesa. Refleja el último valor
// ya resuelto, no dispara una consulta nueva.
export function getCurrentPlayerId() {
  return playerId;
}

// Cliente ya inicializado, para que js/db.js pueda hacer sus propias
// consultas sin que cada módulo cree el suyo. null si Supabase no está
// configurado o initAuth() no ha terminado.
export function getClient() {
  return supabase;
}

export async function signIn(email, password) {
  if (!supabase) throw new Error("No hay conexión con la base de datos.");
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
}

// Crear cuenta. `name` y `sport` se guardan en los metadatos del usuario y
// el trigger de la base los copia a accounts (display_name, signup_sport),
// para que el admin sepa quién es y de qué deporte al ligarla. Regresa true
// si ya quedó con sesión iniciada; false si Supabase pide confirmar el
// correo primero (el link regresa a #/cuenta del mismo sitio).
export async function signUp(name, email, password) {
  if (!supabase) throw new Error("No hay conexión con la base de datos.");
  const emailRedirectTo = `${location.origin}${location.pathname}#/cuenta`;
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { data: { name, sport: sportCfg.sport }, emailRedirectTo },
  });
  if (error) throw error;
  return !!data.session;
}

// "¿Olvidaste tu contraseña?" (ver js/views/cuenta.js y el formulario inline de
// admin.html) — manda el correo de recuperación de Supabase. `redirectTo`
// siempre apunta a la raíz del sitio (nunca a admin.html, aunque se pida
// desde ahí): ahí es donde vive #recovery-gate (ver js/recovery.js), que
// es quien de verdad atrapa el link y pide la contraseña nueva. OJO: esa
// URL tiene que estar en la lista de "Redirect URLs" del proyecto de
// Supabase (Authentication → URL Configuration) o el correo no va a
// funcionar — es una config aparte, no algo que el código pueda forzar.
export async function resetPassword(email) {
  if (!supabase) throw new Error("Supabase no está configurado todavía.");
  const redirectTo = `${location.origin}/`;
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
  if (error) throw error;
}

// Un solo mensaje de error para los formularios de login (js/views/cuenta.js y
// el inline de admin.html) — antes siempre decía "correo o contraseña
// incorrectos" pasara lo que pasara, hasta si era un hipo de red o
// Supabase frenando por demasiados intentos seguidos (nos pasó de verdad
// probando esto: varios 429 seguidos). `error.status` es el código HTTP
// que regresa gotrue (la parte de auth de Supabase); sin status del todo
// es que ni siquiera hubo respuesta (sin señal, CORS, etc.).
export function loginErrorMessage(error) {
  const status = error?.status;
  const msg = String(error?.message ?? "").toLowerCase();
  // Límite de correos de Supabase (crear cuenta y "olvidé mi contraseña"
  // mandan correo): es de todo el proyecto, no de quien lo intenta.
  if (msg.includes("email rate limit") || msg.includes("over_email_send_rate_limit"))
    return "Por ahora no se pueden mandar más correos — intenta de nuevo en un rato.";
  if (status === 429) return "Demasiados intentos seguidos — espera un momento y vuelve a intentar.";
  if (!status) return "No se pudo conectar — revisa tu señal e intenta de nuevo.";
  if (msg.includes("email not confirmed")) return "Todavía no confirmas tu correo — revisa tu bandeja (y spam).";
  if (msg.includes("already registered") || msg.includes("already been registered")) return "Ese correo ya tiene cuenta — inicia sesión.";
  if (msg.includes("password should be")) return "La contraseña debe tener al menos 6 caracteres.";
  if (msg.includes("signups not allowed") || msg.includes("signup is disabled")) return "El registro está desactivado por ahora.";
  if (msg.includes("invalid email") || msg.includes("unable to validate email")) return "Ese correo no es válido.";
  return "Correo o contraseña incorrectos.";
}

// Velo que cubre todo con un fundido rápido antes de recargar (cerrar
// sesión), para que no se sienta un corte seco.
function showPageVeil() {
  const veil = document.createElement("div");
  veil.className = "page-veil";
  document.body.appendChild(veil);
  requestAnimationFrame(() => veil.classList.add("page-veil--on"));
}

// "Iniciar sesión": la página #/cuenta (js/views/cuenta.js). Desde admin.html
// (otra página) se va al sitio.
export function goToLogin() {
  if (document.getElementById("app")) location.hash = "#/cuenta";
  else location.href = "./#/cuenta";
}

// Lo que hay que hacer justo antes de cerrar sesión (p. ej. dar de baja
// las notificaciones de este aparato, ver js/push.js).
const beforeSignOutHooks = [];
export function onBeforeSignOut(fn) {
  beforeSignOutHooks.push(fn);
}

export async function signOut() {
  for (const fn of beforeSignOutHooks) {
    try {
      fn();
    } catch {
      // Que un gancho falle no debe impedir cerrar sesión.
    }
  }
  showPageVeil();

  // Borrar el token a mano y SÍNCRONO — NO depender de que
  // supabase.auth.signOut() (async, y a veces se traba esperando el lock
  // "sb-...-auth-token" del navegador si hay otra pestaña o un refresh en
  // curso) lo alcance a hacer antes de la recarga. Esto es lo que de verdad
  // impide que la pantalla de bienvenida te vuelva a auto-entrar con la
  // sesión vieja ("a veces no me deja cerrar sesión"). Se borra TODA la
  // llave que empieza con "sb-" (el token, sus trozos si venía partido, y
  // cualquier otro estado del cliente) — nada más del sitio usa ese prefijo.
  try {
    for (const key of Object.keys(localStorage)) {
      if (key.startsWith("sb-")) localStorage.removeItem(key);
    }
  } catch {
    // Sin localStorage no hay token que borrar.
  }
  // Best-effort: avísale al servidor sin esperar la respuesta (ya no
  // bloquea nada).
  try {
    supabase?.auth.signOut({ scope: "local" }).catch(() => {});
  } catch {
    // Cliente no listo; el token local ya se borró arriba, es lo que importa.
  }

  // location.reload() (no `location.href = "./"`): si ya estás en la raíz
  // sin hash, asignar "./" NO recarga en varios navegadores — y sin recarga
  // el sitio seguiría pintado con la sesión vieja y
  // te quedas en la app como si nada hubiera pasado. reload() siempre
  // recarga. Se quita el hash antes para caer en Inicio, no en la pestaña
  // donde estabas. Con un respiro para que el velo alcance a subir.
  setTimeout(() => {
    try {
      history.replaceState(null, "", location.pathname + location.search);
    } catch {
      // history bloqueado (raro) — reload() igual recarga, solo conserva el hash.
    }
    location.reload();
  }, 280);
}

// Reintenta una vez tras un hipo de red — es un update (cambiar la
// contraseña dos veces al mismo valor no hace nada raro), así que a
// diferencia de un insert es seguro reintentarlo sin arriesgar nada
// duplicado. Mismo patrón que runQuery/runMutation en js/db.js, repetido
// aquí en chico para no crear un import circular (db.js ya importa de este
// archivo).
export async function changePassword(newPassword) {
  if (!supabase) throw new Error("Supabase no está configurado todavía.");
  let { error } = await supabase.auth.updateUser({ password: newPassword });
  if (error) {
    await new Promise((resolve) => setTimeout(resolve, 800));
    ({ error } = await supabase.auth.updateUser({ password: newPassword }));
  }
  if (error) throw error;
}

// ---- Control de login en el header (#auth-slot en index.html) ----
//
// Ya no es un botón que despliega un menú (ver historial) — a petición
// expresa, el pill con tu nombre ahora navega directo a tu perfil, y
// Cerrar sesión (y Admin, para el coach) son botones redondos aparte, al
// lado — mismo lenguaje visual que Instagram/tema del otro lado del
// header, no un menú escondido. En celular todo #auth-slot se oculta (ver
// css/styles.css): esas mismas acciones viven en el menú de "apps" de
// js/main.js.

let containerEl = null;
// "link" (default, js/main.js): sin sesión, un link a #/cuenta. "inline"
// (admin.html): esa página no tiene router, así que lleva el formulario
// completo en el mismo lugar.
let loginVariant = "link";

// Se llama una vez desde js/main.js/js/admin-dues.js al arrancar, y de
// nuevo cada vez que cambia la sesión (ver onAuthStateChange arriba).
export function mountAuthControl(el, { loginVariant: variant = "link" } = {}) {
  containerEl = el;
  loginVariant = variant;
  renderAuthControl();
}

export function renderAuthControl() {
  if (!containerEl) return;
  if (!SUPABASE_CONFIGURED) {
    containerEl.innerHTML = "";
    return;
  }
  containerEl.innerHTML = session ? loggedInMarkup() : loggedOutMarkup();
  wireAuthControl();
}

function loggedOutMarkup() {
  if (loginVariant === "inline") {
    return `
      <form id="auth-login-form" class="auth-login-inline">
        <input type="email" name="email" placeholder="Correo" required autocomplete="username">
        <input type="password" name="password" placeholder="Contraseña" required autocomplete="current-password">
        <button type="submit" class="auth-btn auth-btn-icon" aria-label="Entrar"><i class="fa-solid fa-right-to-bracket"></i></button>
      </form>
      <button type="button" id="auth-forgot-btn" class="auth-forgot-link">¿Olvidaste tu contraseña?</button>
      <p class="auth-error" id="auth-login-error" hidden></p>
    `;
  }
  return `
    <a href="#/cuenta" class="auth-btn auth-btn-login" id="auth-login-link">Acceder</a>
  `;
}

function loggedInMarkup() {
  const player = playerId ? sportCfg.players.find((p) => p.id === playerId) : null;
  // Con jugador ya ligado el pill es un link directo a tu perfil. Sin ligar
  // todavía, lleva a #/cuenta (ahí se explica que falta que el admin la ligue).
  // Chip con tu foto (o iniciales) junto al nombre — foto fija de data.js
  // nomás, sin la personalizada de Storage: js/auth.js no puede importar
  // getAvatarUrl() de js/db.js (import circular, db.js ya importa de
  // aquí — ver el comentario de changePassword() más abajo). La foto
  // subida a Storage sí se refleja aquí, pero la hidrata js/main.js desde
  // afuera (mismo patrón que hydrateAvatars() en otras vistas) en cuanto
  // dispara "caimanes:auth-changed".
  // Ligado solo en el otro deporte: igual sales con tu nombre y foto (de
  // allá), y el botón lleva a #/cuenta de este sitio.
  const elsewhere = player ? null : getOtherSportPlayer();
  const cuentaHref = `${document.getElementById("app") ? "" : "./"}#/cuenta`;
  // Solo la foto, del mismo tamaño que los botones de Admin y Salir (36px);
  // el nombre va en el tooltip.
  const photoBtn = (href, label, avatarPlayer, id) =>
    `<a href="${href}" class="auth-btn auth-btn-in auth-btn-photo" aria-label="${escapeName(label)}" title="${escapeName(label)}">
       <span class="auth-btn-avatar"${id ? ` data-avatar="${id}"` : ""}>${renderAvatar(avatarPlayer, 36)}</span>
     </a>`;
  const pill = player
    ? photoBtn(sportCfg.profileHref(playerId), `#${player.number ?? "-"} - ${player.name} · Ir a tu perfil`, sportCfg.avatarPlayer(player), playerId)
    : elsewhere
      ? photoBtn(cuentaHref, `${elsewhere.avatar.name} · Tu cuenta`, elsewhere.avatar)
      : `<a href="${cuentaHref}" class="auth-btn auth-btn-in auth-btn-icon" aria-label="Tu cuenta" title="${escapeName(account?.display_name) || "Mi cuenta"} · Tu cuenta todavía no está ligada a un jugador.">
           <i class="fa-solid fa-user-clock"></i>
         </a>`;

  return `
    <div class="auth-controls">
      ${pill}
      ${
        isAdmin()
          ? `<a href="${adminHref()}" class="auth-btn auth-btn-login" id="auth-admin-btn">Admin</a>`
          : ""
      }
      <button type="button" class="auth-btn auth-btn-login" id="auth-signout-btn">Salir</button>
    </div>
  `;
}

function wireAuthControl() {
  containerEl.querySelector("#auth-signout-btn")?.addEventListener("click", () => signOut());

  // Formulario inline de admin.html (ver loggedOutMarkup).
  const loginForm = containerEl.querySelector("#auth-login-form");
  if (loginForm) {
    const errorEl = containerEl.querySelector("#auth-login-error");
    const submitBtn = loginForm.querySelector("button");
    loginForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      errorEl.hidden = true;
      submitBtn.disabled = true;
      submitBtn.classList.add("is-loading");
      const { email, password } = Object.fromEntries(new FormData(loginForm));
      try {
        await signIn(email, password);
        // Éxito: onAuthStateChange repinta el header solo; el spinner se va
        // con el re-render, no hace falta quitarlo a mano.
      } catch (error) {
        submitBtn.classList.remove("is-loading");
        submitBtn.disabled = false;
        errorEl.textContent = loginErrorMessage(error);
        errorEl.hidden = false;
      }
    });

    containerEl.querySelector("#auth-forgot-btn")?.addEventListener("click", async () => {
      const email = loginForm.querySelector('[name="email"]').value.trim();
      errorEl.hidden = true;
      if (!email) {
        errorEl.textContent = "Escribe tu correo arriba primero.";
        errorEl.hidden = false;
        return;
      }
      try {
        await resetPassword(email);
        errorEl.className = "auth-ok";
        errorEl.textContent = "Te mandamos un correo para restablecer tu contraseña.";
        errorEl.hidden = false;
      } catch (error) {
        errorEl.className = "auth-error";
        errorEl.textContent = loginErrorMessage(error);
        errorEl.hidden = false;
      }
    });
  }
}

function escapeName(str) {
  return String(str ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
