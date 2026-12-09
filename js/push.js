// Notificaciones de la app (solo Sóftbol, solo jugadores con sesión).
//
// El jugador las activa en #/cuenta (js/views/cuenta.js): se pide permiso,
// el navegador da una "suscripción" para este aparato y se guarda en
// Supabase (save_push_subscription, supabase/v16.sql). Las manda la Edge
// Function "send-push" (supabase/functions/send-push) cuando el admin las
// confirma (js/admin-push.js) o sola el día de juego. El service worker
// (sw.js) las muestra y, al tocarlas, abre la página que traen.
//
// En iPhone solo funcionan con el sitio agregado a la pantalla de inicio
// (iOS 16.4 o más nuevo).
import { getClient, getSession, getCurrentPlayerId, onBeforeSignOut } from "./auth.js";

const FLAG = "caimanes-push"; // "on" = las activaron en este aparato
const SPORT = "softbol";

export const pushSupported = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isStandalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;

let publicKey = null;
async function vapidKey() {
  if (publicKey) return publicKey;
  const { data, error } = await getClient().functions.invoke("send-push", { body: { action: "public-key" } });
  if (error || !data?.key) throw new Error("Las notificaciones todavía no están listas. Intenta más tarde.");
  publicKey = data.key;
  return publicKey;
}

function keyBytes(base64url) {
  const pad = "=".repeat((4 - (base64url.length % 4)) % 4);
  const raw = atob((base64url + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

async function registration() {
  // El sitio registra sw.js al cargar; por si todavía no, se registra aquí.
  if (!(await navigator.serviceWorker.getRegistration())) await navigator.serviceWorker.register("./sw.js");
  return navigator.serviceWorker.ready;
}

async function subscribe(reg) {
  const existing = await reg.pushManager.getSubscription();
  if (existing) return existing;
  return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(await vapidKey()) });
}

async function saveSubscription(sub) {
  const { endpoint, keys } = sub.toJSON();
  const { error } = await getClient().rpc("save_push_subscription", {
    p_endpoint: endpoint,
    p_p256dh: keys.p256dh,
    p_auth: keys.auth,
    p_sport: SPORT,
  });
  if (error) throw error;
}

// "unsupported" | "install" (iPhone sin agregar a inicio) | "denied" | "on" | "off"
export async function getPushState() {
  if (isIos() && !isStandalone()) return "install";
  if (!pushSupported()) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  if (localStorage.getItem(FLAG) !== "on" || Notification.permission !== "granted") return "off";
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  return sub ? "on" : "off";
}

export async function enablePush() {
  if (!getSession() || !getCurrentPlayerId()) throw new Error("Inicia sesión con tu cuenta de jugador.");
  const permission = await Notification.requestPermission();
  if (permission !== "granted") {
    throw new Error(permission === "denied" ? "Bloqueaste las notificaciones en este navegador." : "No se activaron las notificaciones.");
  }
  const sub = await subscribe(await registration());
  await saveSubscription(sub);
  localStorage.setItem(FLAG, "on");
}

export async function disablePush() {
  localStorage.removeItem(FLAG);
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = await reg?.pushManager.getSubscription();
  if (!sub) return;
  try {
    await getClient()?.rpc("delete_push_subscription", { p_endpoint: sub.endpoint });
  } catch {
    // Aunque no se borre en la base, al darla de baja abajo deja de llegar
    // (la Edge Function la borra la próxima vez que intente mandarle).
  }
  await sub.unsubscribe();
}

// Al entrar con sesión: si las activaron en este aparato, vuelve a guardar
// la suscripción (por si el navegador la renovó o se perdió). Una vez por
// carga de página.
let synced = false;
export async function syncPush() {
  if (synced || !pushSupported() || !getSession() || !getCurrentPlayerId()) return;
  if (localStorage.getItem(FLAG) !== "on" || Notification.permission !== "granted") return;
  synced = true;
  try {
    await saveSubscription(await subscribe(await registration()));
  } catch (err) {
    synced = false;
    console.warn("No se pudo renovar la suscripción a notificaciones", err);
  }
}

// Al cerrar sesión, este aparato deja de recibir las notificaciones del
// jugador (el navegador da de baja la suscripción).
onBeforeSignOut(() => {
  if (!pushSupported() || localStorage.getItem(FLAG) !== "on") return;
  localStorage.removeItem(FLAG);
  navigator.serviceWorker
    .getRegistration()
    .then((reg) => reg?.pushManager.getSubscription())
    .then((sub) => sub?.unsubscribe())
    .catch(() => {});
});
