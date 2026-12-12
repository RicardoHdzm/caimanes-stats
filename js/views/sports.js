// Portada del sitio (#/): para elegir deporte. El logo del deporte activo va
// grande al centro (se puede tocar para entrar), con el nombre del equipo y
// "Entrar" debajo; los deportes van en fila abajo (en celular, una fila que
// se desliza de lado, con el activo al centro). El activo cambia el fondo a
// su foto. Con el mouse encima, el nombre del deporte rueda hacia arriba y
// entra el del equipo. Sóftbol (Caimanes de Villas, #/softbol) y Fútbol
// (Caimanes F.C., /futbol → fc.html, ver vercel.json). Mientras nadie escoge,
// va rotando solo; la línea roja debajo del nombre activo se va llenando y,
// al llenarse, pasa al siguiente. También se cambia deslizando el dedo o con
// las flechas ← →.
// Sin header, barra de juegos ni footer: js/main.js le pone a <body> la clase
// .is-sport-picker mientras esta pantalla está abierta.

// Nombre de la organización, arriba a la izquierda.
const ORG_NAME = "Caimanes.Team";

// Redes de la organización, arriba a la derecha. Para agregar otra, copiar
// una línea: el icono es el nombre de Font Awesome (fa-facebook, fa-tiktok,
// fa-whatsapp, fa-youtube...).
const SOCIALS = [
  { label: "Instagram", icon: "fa-instagram", url: "https://www.instagram.com/caimanes.team/" },
  { label: "YouTube", icon: "fa-youtube", url: "https://www.youtube.com/@caimanesteam" },
  { label: "contacto@caimanes.team", icon: "fa-envelope", url: "mailto:contacto@caimanes.team", solid: true },
];

// Los deportes, en orden. `href: null` = todavía "Próximamente".
// `teamLines`: el nombre del equipo partido en dos renglones — es lo que
// aparece en lugar del deporte al pasar el mouse (el segundo, en rojo).
// Las fotos de fondo van en css/styles.css (.sp-media--<key>). Si se reemplaza un logo con el mismo
// nombre de archivo, agregar/subir un "?v=" para que no se quede el viejo.
// `hidden: true` = no sale en la portada (ni en la rotación); para volver a
// mostrarlo, quitar esa línea.
const ALL_SPORTS = [
  {
    key: "softbol",
    name: "Sóftbol",
    team: "Caimanes de Villas",
    teamLines: ["Caimanes", "de Villas"],
    // Página completa (no solo #/softbol): así el navegador lee la app del
    // sóftbol (softbol.webmanifest) y "Agregar a inicio" abre directo ahí.
    href: "softbol",
    logo: `<img src="assets/logo.png" alt="" class="sp-logo" />`,
  },
  {
    key: "futbol",
    name: "Fútbol",
    team: "Club de Fútbol Caimanes",
    teamLines: ["Club de Fútbol", "Caimanes"],
    href: "futbol",
    // Fijo (no FC_TEAM.logo): así la portada no carga ni espera los datos
    // del fútbol. Si cambia el escudo, cambiarlo aquí también.
    logo: `<img src="assets/logo-futbol.png?v=3" alt="" class="sp-logo sp-logo--fc" />`,
  },
  {
    key: "padel",
    name: "Pádel",
    team: "Caimanes Padel Squad",
    teamLines: ["Caimanes", "Padel Squad"],
    href: null,
    logo: `<img src="assets/logos/padel.png" alt="" class="sp-logo sp-logo--padel" />`,
  },
  {
    key: "fitness",
    name: "Fitness",
    team: "Caiman Mode",
    teamLines: ["Caiman", "Mode"],
    href: null,
    logo: `<img src="assets/logos/gym.png" alt="" class="sp-logo sp-logo--fitness" />`,
  },
  {
    key: "runners",
    name: "Running",
    team: "Caimanes Runners Club",
    teamLines: ["Caimanes", "Runners Club"],
    href: null,
    logo: `<img src="assets/logos/runners.png" alt="" class="sp-logo sp-logo--runners" />`,
  },
];

const SPORTS = ALL_SPORTS.filter((s) => !s.hidden);

const ROTATE_MS = 5000;

function rowHtml(s, i) {
  const num = String(i + 1).padStart(2, "0");
  const inner = `
      <span class="sp-row-num">${num}</span>
      <span class="sp-row-bar" aria-hidden="true"></span>
      <span class="sp-row-name">
        <span class="sp-name-sport">${s.name}</span>
        <span class="sp-name-team"><span>${s.teamLines[0]}</span><span>${s.teamLines[1]}</span></span>
      </span>`;
  return s.href
    ? `<a class="sp-row" href="${s.href}" data-key="${s.key}" data-sport-switch="${s.key}" aria-label="${s.name}: ${s.team}">${inner}</a>`
    : `<div class="sp-row sp-row--soon" data-key="${s.key}" tabindex="0" role="button" aria-label="${s.name}: próximamente">${inner}</div>`;
}

// Centro: logo del activo (se puede tocar), nombre del equipo y "Entrar"
// (o "Próximamente"). Los que no están activos se esconden del todo
// (visibility), así no se pueden tocar ni enfocar.
function stageHtml(s) {
  const logo = s.href
    ? `<a class="sp-stage-logo" href="${s.href}" data-sport-switch="${s.key}" tabindex="-1" aria-hidden="true">${s.logo}</a>`
    : `<span class="sp-stage-logo">${s.logo}</span>`;
  const action = s.href
    ? `<a class="sp-enter" href="${s.href}" data-sport-switch="${s.key}" aria-label="Entrar a ${s.team}">Entrar <i class="fa-solid fa-arrow-right" aria-hidden="true"></i></a>`
    : `<span class="sp-row-soon">Próximamente</span>`;
  return `<div class="sp-stage-item" data-key="${s.key}">
      ${logo}
      <span class="sp-stage-team"><span>${s.teamLines[0]}</span> <span>${s.teamLines[1]}</span></span>
      ${action}
    </div>`;
}

export function renderSportPicker(container) {
  const socials = SOCIALS.map(
    (s) =>
      `<a class="sp-social" href="${s.url}"${s.url.startsWith("mailto:") ? "" : ' target="_blank" rel="noopener noreferrer"'} aria-label="${s.label}" title="${s.label}"><i class="${s.solid ? "fa-solid" : "fa-brands"} ${s.icon}"></i></a>`
  ).join("");
  container.innerHTML = `
    <section class="sport-picker" aria-label="Elige deporte">
      <div class="sp-media" aria-hidden="true">
        ${SPORTS.map((s) => `<div class="sp-media-item sp-media--${s.key}" data-key="${s.key}"></div>`).join("")}
      </div>
      <header class="sp-top">
        <span class="sp-org">
          <img src="assets/logos/caimanes-team.png" alt="" class="sp-org-logo" width="80" height="32">
          <span>${ORG_NAME}</span>
        </span>
        <span class="sp-socials">${socials}</span>
      </header>
      <div class="sp-stage">
        ${SPORTS.map(stageHtml).join("")}
      </div>
      <nav class="sp-list" aria-label="Deportes">
        ${SPORTS.map(rowHtml).join("")}
      </nav>
    </section>`;
  wire(container.querySelector(".sport-picker"));
}

function wire(root) {
  const keys = SPORTS.map((s) => s.key);
  const list = root.querySelector(".sp-list");
  const mobile = window.matchMedia("(max-width: 760px)");
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let current = null;

  // En celular la fila de abajo se desliza de lado: el activo va al centro.
  function centerRow(key) {
    if (!mobile.matches) return;
    const row = list.querySelector(`.sp-row[data-key="${key}"]`);
    if (!row) return;
    const left = row.offsetLeft + row.offsetWidth / 2 - list.clientWidth / 2;
    list.scrollTo({ left, behavior: reduced ? "auto" : "smooth" });
  }

  function setActive(key, { scroll = true } = {}) {
    if (key === current) return;
    current = key;
    for (const el of root.querySelectorAll("[data-key]")) el.classList.toggle("is-active", el.dataset.key === key);
    if (scroll) centerRow(key);
  }
  const step = (dir) => setActive(keys[(keys.indexOf(current) + dir + keys.length) % keys.length]);

  setActive(keys[0], { scroll: false });

  // Rotación: la lleva la animación de la barrita del activo (css/styles.css,
  // sp-progress, dura ROTATE_MS). Al terminar, pasa al siguiente. Con el mouse
  // o el foco en la lista se pausa (.is-paused). En cuanto la persona toca la
  // pantalla, desliza o usa las flechas, se detiene del todo (.is-stopped):
  // ya está escogiendo ella. Con "reducir movimiento" no hay animación, así
  // que tampoco rota.
  root.style.setProperty("--sp-rotate", `${ROTATE_MS}ms`);
  let stopped = false;
  const stop = () => {
    stopped = true;
    root.classList.add("is-stopped");
  };
  root.addEventListener("animationend", (e) => {
    if (e.animationName !== "sp-progress" || stopped) return;
    step(1);
  });

  for (const row of list.querySelectorAll(".sp-row")) {
    row.addEventListener("pointerenter", (e) => {
      if (e.pointerType === "mouse") setActive(row.dataset.key, { scroll: false });
    });
    // Solo con teclado: al tocar un link en el celular también se enfoca, y
    // eso lo volvería el activo antes del clic (y entraría de una vez).
    row.addEventListener("focus", () => {
      if (row.matches(":focus-visible")) setActive(row.dataset.key);
    });
    // En celular, tocar un deporte lo vuelve el activo (no entra): se entra
    // con "Entrar" o tocando otra vez el que ya está activo.
    row.addEventListener("click", (e) => {
      if (row.dataset.key === current && !row.classList.contains("sp-row--soon")) return;
      e.preventDefault();
      stop();
      setActive(row.dataset.key);
    });
  }
  const pause = (on) => root.classList.toggle("is-paused", on);
  list.addEventListener("pointerenter", (e) => {
    if (e.pointerType === "mouse") pause(true);
  });
  list.addEventListener("pointerleave", () => pause(false));
  list.addEventListener("focusin", () => pause(true));
  list.addEventListener("focusout", () => pause(false));

  // Al deslizar la fila, el que quede al centro es el activo.
  let scrollTimer = 0;
  list.addEventListener(
    "scroll",
    () => {
      if (!mobile.matches) return;
      clearTimeout(scrollTimer);
      scrollTimer = setTimeout(() => {
        const mid = list.scrollLeft + list.clientWidth / 2;
        let best = null;
        let bestDist = Infinity;
        for (const row of list.querySelectorAll(".sp-row")) {
          const d = Math.abs(row.offsetLeft + row.offsetWidth / 2 - mid);
          if (d < bestDist) {
            bestDist = d;
            best = row.dataset.key;
          }
        }
        if (best) setActive(best, { scroll: false });
      }, 120);
    },
    { passive: true }
  );

  // Deslizar el dedo sobre la foto (fuera de la fila) también cambia de deporte.
  let touch = null;
  root.addEventListener(
    "touchstart",
    (e) => {
      stop();
      const t = e.touches[0];
      touch = e.touches.length === 1 && !list.contains(e.target) ? { x: t.clientX, y: t.clientY } : null;
    },
    { passive: true }
  );
  root.addEventListener(
    "touchend",
    (e) => {
      if (!touch) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - touch.x;
      const dy = t.clientY - touch.y;
      touch = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) step(dx < 0 ? 1 : -1);
    },
    { passive: true }
  );

  // Flechas ← → del teclado (mientras esta pantalla esté abierta).
  const onKey = (e) => {
    if (!root.isConnected) {
      document.removeEventListener("keydown", onKey);
      return;
    }
    if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
    if (e.target.closest?.("input, textarea, select, [contenteditable='true']")) return;
    e.preventDefault();
    stop();
    step(e.key === "ArrowRight" ? 1 : -1);
    if (document.activeElement?.classList.contains("sp-row")) {
      list.querySelector(`.sp-row[data-key="${current}"]`)?.focus();
    }
  };
  document.addEventListener("keydown", onKey);

  // Al girar el celular o cambiar de tamaño, el activo vuelve al centro.
  mobile.addEventListener?.("change", () => centerRow(current));
  requestAnimationFrame(() => {
    if (mobile.matches) list.scrollLeft = 0;
  });
}
