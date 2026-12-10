// Armazón del panel de admin (admin.html): la navegación (barra lateral en
// escritorio; en celular la barra de abajo + la hoja "Más") y la barra de
// guardar de cada sección, con su aviso de "cambios sin guardar".
//
// Barra de guardar: cada `.admin-save-row` de una sección se vuelve una
// barra pegada abajo (position: sticky) con el estado y "Descartar". Una
// sección queda "sucia" en cuanto se escribe, se elige algo o se agrega /
// quita una fila; queda limpia al guardar (ver run() en js/admin.js), al
// descartar o al cambiar de registro en su selector (juego, jugador...).
// Si se intenta cambiar de registro o salir de la página con cambios, se
// pregunta antes.

// Selectores que eligen QUÉ se edita (cambiarlos recarga el formulario).
const RECORD_SELECTS = "#game-select, #player-select, [data-json-select], [data-fc-select], [data-fcp-select]";

const shell = document.getElementById("admin-protected");
const nav = document.getElementById("admin-nav");
const backdrop = shell.querySelector(".admin-nav-backdrop");

// ---- "Volver": al deporte desde el que se entró ----
// El link al admin trae ?from=softbol|futbol (adminHref en js/auth.js); se
// guarda para toda la visita (sessionStorage) porque al navegar entre
// secciones solo cambia el hash. Sin él, se adivina por la página de la que
// se llegó (document.referrer).
const BACK = {
  softbol: { href: "softbol", label: "Volver a Sóftbol" },
  futbol: { href: "futbol", label: "Volver a Fútbol" },
};
function cameFrom() {
  const param = new URLSearchParams(location.search).get("from");
  if (BACK[param]) {
    try {
      sessionStorage.setItem("caimanes-admin-from", param);
    } catch {}
    return param;
  }
  try {
    const saved = sessionStorage.getItem("caimanes-admin-from");
    if (BACK[saved]) return saved;
  } catch {}
  const ref = document.referrer ? new URL(document.referrer) : null;
  if (ref?.origin === location.origin) {
    if (/\/(futbol|fc\.html)$/.test(ref.pathname)) return "futbol";
    if (/\/softbol$/.test(ref.pathname)) return "softbol";
  }
  return null;
}
const from = cameFrom();
const backLink = document.getElementById("admin-back");
if (from && backLink) {
  backLink.href = BACK[from].href;
  backLink.querySelector("span").textContent = BACK[from].label;
}

// ---- Hoja "Más" (celular) ----
export function setNavOpen(open) {
  shell.classList.toggle("nav-open", open);
  backdrop.hidden = !open;
  document.body.classList.toggle("admin-nav-locked", open);
}

shell.addEventListener("click", (e) => {
  if (e.target.closest("[data-nav-open]")) setNavOpen(true);
  else if (e.target.closest("[data-nav-close]") || e.target.closest(".admin-nav a")) setNavOpen(false);
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && shell.classList.contains("nav-open")) setNavOpen(false);
});

// ---- Barra de abajo: sus links cambian con el deporte ----
const BOTTOM = {
  softbol: { hoy: "hoy", juego: "juego", jugadores: "jugadores" },
  futbol: { hoy: "fc-hoy", juego: "fc-partidos", jugadores: "fc-jugadores" },
};
const BOTTOM_LABEL = { softbol: "Juegos", futbol: "Partidos" };
const BOTTOM_ICON = { softbol: "fa-baseball-bat-ball", futbol: "fa-futbol" };

// Marca la sección activa en la barra lateral y en la de abajo.
export function markNav(sport, sectionId) {
  const bottom = document.getElementById("admin-bottom-nav");
  let inBottom = false;
  for (const a of bottom.querySelectorAll("[data-bottom]")) {
    const id = BOTTOM[sport][a.dataset.bottom];
    a.href = `#${id}`;
    a.classList.toggle("active", id === sectionId);
    inBottom ||= id === sectionId;
    if (a.dataset.bottom === "juego") {
      a.querySelector("span").textContent = BOTTOM_LABEL[sport];
      a.querySelector("i").className = `fa-solid ${BOTTOM_ICON[sport]}`;
    }
  }
  bottom.querySelector("[data-nav-open]").classList.toggle("active", !inBottom);
}

// Numerito junto a una sección (p. ej. cuentas por aprobar). "more" es el
// punto del botón "Más" (si alguna sección escondida ahí trae pendiente).
export function setBadge(key, count) {
  const el = nav.querySelector(`[data-badge="${key}"]`);
  if (el) {
    el.hidden = !count;
    el.textContent = count ? String(count) : "";
  }
  const dot = document.querySelector('[data-badge="more"]');
  if (dot) dot.hidden = ![...nav.querySelectorAll(".admin-nav-badge")].some((b) => !b.hidden);
}

// ---- Cambios sin guardar ----
const discarders = new Map();

const sectionOf = (el) => el?.closest?.(".admin-section");
const hasSaveBar = (section) => !!section?.querySelector(".admin-save-row");
export const isDirty = (id) => document.getElementById(`admin-section-${id}`)?.classList.contains("is-dirty") ?? false;
const anyDirty = () => !!shell.querySelector(".admin-section.is-dirty");

function paint(section) {
  const dirty = section.classList.contains("is-dirty");
  for (const status of section.querySelectorAll("[data-save-status]")) {
    status.textContent = dirty ? "Cambios sin guardar" : "Sin cambios";
  }
  for (const btn of section.querySelectorAll("[data-discard]")) btn.hidden = !dirty;
  const id = section.id.replace("admin-section-", "");
  nav.querySelector(`a[data-tab="${id}"]`)?.classList.toggle("is-dirty", dirty);
}

export function markDirty(section) {
  if (!hasSaveBar(section) || section.classList.contains("is-dirty")) return;
  section.classList.add("is-dirty");
  paint(section);
}

export function markClean(section) {
  if (!section?.classList.contains("is-dirty")) return false;
  section.classList.remove("is-dirty");
  paint(section);
  return true;
}

// `fns`: { [id de sección]: () => vuelve a pintar lo guardado }.
export function registerDiscard(fns) {
  for (const [id, fn] of Object.entries(fns)) discarders.set(id, fn);
}

// Convierte cada fila de guardar en la barra fija (estado + Descartar).
export function enhanceSaveBars() {
  for (const row of shell.querySelectorAll(".admin-section .admin-save-row:not(.admin-savebar)")) {
    row.classList.add("admin-savebar");
    // Borrar va solo con el ícono (su nombre, al pasar el mouse).
    for (const btn of row.querySelectorAll(".danger-btn")) {
      btn.title = btn.textContent.trim();
      btn.setAttribute("aria-label", btn.title);
    }
    row.insertAdjacentHTML(
      "afterbegin",
      `<span class="admin-savebar-status" data-save-status>Sin cambios</span>
       <button type="button" class="admin-discard-btn" data-discard hidden>Descartar</button>`
    );
    paint(sectionOf(row));
  }
}

function touched(e) {
  const section = sectionOf(e.target);
  if (!section || e.target.closest(".admin-save-row") || e.target.closest("[data-no-dirty]")) return;
  if (e.target.matches?.(RECORD_SELECTS)) return;
  markDirty(section);
}
shell.addEventListener("input", touched);
shell.addEventListener("change", touched);
shell.addEventListener("click", (e) => {
  const btn = e.target.closest("button");
  if (!btn || btn.closest(".share-flyer-row, .dues-admin-share") || btn.classList.contains("share-flyer-btn")) return;
  if (btn.matches("[data-discard]")) {
    const section = sectionOf(btn);
    const id = section.id.replace("admin-section-", "");
    if (!confirm("¿Descartar los cambios sin guardar?")) return;
    markClean(section);
    discarders.get(id)?.();
    return;
  }
  touched(e);
});

// Antes de cambiar de registro: con cambios, se pregunta. Va en captura
// para correr antes que el `change` de cada editor.
const lastValue = new WeakMap();
document.addEventListener(
  "focusin",
  (e) => {
    if (e.target.matches?.(RECORD_SELECTS)) lastValue.set(e.target, e.target.value);
  },
  true
);
document.addEventListener(
  "change",
  (e) => {
    const select = e.target;
    if (!select.matches?.(RECORD_SELECTS)) return;
    const section = sectionOf(select);
    if (section?.classList.contains("is-dirty") && !confirm("Tienes cambios sin guardar. ¿Descartarlos?")) {
      e.stopImmediatePropagation();
      if (lastValue.has(select)) select.value = lastValue.get(select);
      return;
    }
    lastValue.set(select, select.value);
    markClean(section);
  },
  true
);

window.addEventListener("beforeunload", (e) => {
  if (!anyDirty()) return;
  e.preventDefault();
  e.returnValue = "";
});
