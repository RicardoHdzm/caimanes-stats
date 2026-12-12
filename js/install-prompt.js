// Aviso en celular para "descargar" (instalar) la app: una tarjeta abajo,
// unos segundos después de entrar, con lo que toca según el navegador:
//   · Chrome/Edge/Samsung en Android: botón "Instalar" (el aviso nativo del
//     navegador, evento beforeinstallprompt).
//   · Safari en iPhone: cómo hacerlo (Compartir → Agregar a inicio).
//   · Navegador dentro de Instagram/Facebook/TikTok: que la abran en
//     Safari o Chrome (desde ahí no se puede instalar).
//   · Otro navegador en Android: menú ⋮ → Instalar app.
// No sale si ya la abriste como app, en computadora, en el selector de
// deporte, ni por 3 semanas después de cerrarla (o para siempre si ya se
// instaló o tocaron "Ya la tengo").
// ¿Ya la tienen instalada y entran desde el navegador? En Android con
// Chrome/Edge/Samsung el navegador solo ofrece instalar si NO está
// instalada (beforeinstallprompt), así que ahí la tarjeta solo sale con ese
// aviso; además, abrirla como app la marca como instalada. En iPhone no hay
// forma de saberlo: para eso está "Ya la tengo". Cada sitio instala su app: index.html la de manifest.webmanifest,
// fc.html la de fc.webmanifest.
import { escapeHtml } from "./ui.js";

const KEY = "caimanes-install-dismissed"; // fecha (ms) o "installed"
const SNOOZE_MS = 21 * 24 * 60 * 60 * 1000;
const DELAY_MS = 8000;

const ua = navigator.userAgent;
const isIos = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
const isAndroid = /android/i.test(ua);
const inApp = /Instagram|FBAN|FBAV|FB_IAB|musical_ly|Bytedance|TikTok|Snapchat|Line\//i.test(ua);
const isStandalone = () => matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
const isPhone = () => matchMedia("(max-width: 899px) and (pointer: coarse)").matches;
// Navegadores de Android que avisan cuando se puede instalar.
const androidPrompts = isAndroid && !inApp && /Chrome\/|SamsungBrowser|EdgA/.test(ua) && !/Firefox|OPR\//.test(ua);

function snoozed() {
  try {
    const v = localStorage.getItem(KEY);
    if (v === "installed") return true;
    return v ? Date.now() - Number(v) < SNOOZE_MS : false;
  } catch {
    return false;
  }
}
function remember(value) {
  try {
    localStorage.setItem(KEY, value);
  } catch {
    // Sin localStorage: volverá a salir la próxima vez; no pasa nada.
  }
}

// `name`: cómo se llama la app ("Caimanes", "Caimanes F.C."); `icon`: su ícono.
export function initInstallPrompt({ name, icon }) {
  // Abierta como app: queda anotado para cuando entren desde el navegador.
  if (isStandalone()) return remember("installed");
  if (!isPhone() || snoozed()) return;

  let deferred = null; // el evento de Android para mostrar el aviso nativo
  let card = null;
  let due = false; // ya pasaron los segundos de espera

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferred = e;
    if (card) paint();
    else if (due) show(); // llegó tarde: se muestra ya
  });
  window.addEventListener("appinstalled", () => {
    remember("installed");
    hide();
  });

  function message() {
    if (deferred) return { text: `Ten a ${escapeHtml(name)} en tu pantalla de inicio.`, action: "Instalar" };
    if (inApp) {
      return { text: `Abre esta página en ${isIos ? "Safari" : "Chrome"} para instalar la app (menú <b>⋯</b> → <b>Abrir en el navegador</b>).` };
    }
    if (isIos) {
      return { text: `Toca <i class="fa-solid fa-arrow-up-from-bracket" aria-label="Compartir"></i> <b>Compartir</b> y luego <b>Agregar a inicio</b>.` };
    }
    if (androidPrompts) return null; // Sin el aviso del navegador: ya está instalada (o no se puede).
    if (isAndroid) return { text: `Abre el menú <b>⋮</b> del navegador y toca <b>Instalar app</b> o <b>Agregar a pantalla principal</b>.` };
    return null;
  }

  function paint() {
    const m = message();
    if (!m) return hide();
    card.querySelector(".install-card-text").innerHTML = m.text;
    const btn = card.querySelector(".install-card-btn");
    btn.hidden = !m.action;
    if (m.action) btn.textContent = m.action;
    // Solo cuando no se puede saber si ya está instalada (iPhone, otros).
    card.querySelector(".install-card-have").hidden = !!m.action;
  }

  function hide() {
    card?.remove();
    card = null;
    document.body.classList.remove("install-open");
  }

  function show() {
    // En el selector de deporte (pantalla completa) no; con el menú abierto tampoco.
    if (card || document.body.classList.contains("is-sport-picker") || document.body.classList.contains("menu-open")) return false;
    if (!message()) return true;
    card = document.createElement("aside");
    card.className = "install-card";
    card.setAttribute("aria-label", "Instalar la app");
    card.innerHTML = `
      <img class="install-card-icon" src="${icon}" alt="" width="48" height="48">
      <div class="install-card-body">
        <strong>Instala la app</strong>
        <span class="install-card-text"></span>
      </div>
      <button type="button" class="install-card-btn" hidden></button>
      <button type="button" class="install-card-have" hidden>Ya la tengo</button>
      <button type="button" class="install-card-close" aria-label="Cerrar"><i class="fa-solid fa-xmark" aria-hidden="true"></i></button>`;
    card.querySelector(".install-card-close").addEventListener("click", () => {
      remember(String(Date.now()));
      hide();
    });
    card.querySelector(".install-card-have").addEventListener("click", () => {
      remember("installed");
      hide();
    });
    card.querySelector(".install-card-btn").addEventListener("click", async () => {
      if (!deferred) return;
      const prompt = deferred;
      deferred = null;
      prompt.prompt();
      const { outcome } = await prompt.userChoice.catch(() => ({ outcome: "dismissed" }));
      remember(outcome === "accepted" ? "installed" : String(Date.now()));
      hide();
    });
    paint();
    document.body.appendChild(card);
    // Los botones flotantes (deporte / tema) se suben encima de la tarjeta.
    document.body.style.setProperty("--install-card-h", `${card.offsetHeight}px`);
    document.body.classList.add("install-open");
    return true;
  }

  // Unos segundos después de entrar; si en ese momento está el selector o el
  // menú, se vuelve a intentar al rato.
  const tryShow = () => {
    due = true;
    if (!show()) setTimeout(tryShow, DELAY_MS);
  };
  setTimeout(tryShow, DELAY_MS);
}
