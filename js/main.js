import { initAppRefresh } from "./app-refresh.js";
import { TEAM, SCHEDULE, PLAYERS, ROSTER, SPONSORS } from "./data.js";
import { paintFooterNav, paintFooterSponsors, paintFooterSeason, setFooterHome } from "./footer.js";
import { renderHome } from "./views/home.js";
import { renderSportPicker } from "./views/sports.js";
import { renderResumen } from "./views/resumen.js";
import { renderRoster } from "./views/roster.js";
import { renderEstadisticas } from "./views/estadisticas.js";
import { renderJuegos } from "./views/juegos.js";
import { renderPlayoffs } from "./views/playoffs.js";
import { renderTemporadas } from "./views/temporadas.js";
import { renderRecords } from "./views/records.js";
import { renderCalendario } from "./views/calendario.js";
import { renderStanding } from "./views/standing.js";
import { renderAlineacion } from "./views/alineacion.js";
import { renderPlaylist } from "./views/playlist.js";
import { renderFanzone } from "./views/fanzone.js";
import { renderVlogs } from "./views/vlogs.js";
import { renderPowerRanking } from "./views/powerranking.js";
import { renderJuegoDetalle } from "./views/juego.js";
import { renderJugadorDetalle } from "./views/jugador.js";
import { renderMedallasGuide } from "./views/medallas.js";
import { renderCuenta } from "./views/cuenta.js";
import { renderProfileEditor } from "./views/editar-perfil.js";
import { initAuth, configureAuth, getClient, mountAuthControl, getCurrentPlayerId, getSession, isAdmin, signOut, hasStoredSession } from "./auth.js";
import { getAvatarUrl, saveMyProfile } from "./db.js";
import { adminSavePlayerFields } from "./player-admin.js";
import { syncPush } from "./push.js";
import { SUPABASE_CONFIGURED } from "./supabase-config.js";
import { ordinalTemporada, escapeHtml, formatGameTime } from "./ui.js";
import { allStatGames, gameResult } from "./stats.js";
import { initTheme } from "./theme.js";
import { initSportSwitch } from "./sport-switch.js";
import { initRecovery } from "./recovery.js";

// Este sitio es el del sóftbol: la cuenta se liga a un jugador de PLAYERS
// (accounts.player_id). Ver configureAuth en js/auth.js.
configureAuth({ sport: "softbol", players: PLAYERS, profileHref: (id) => `#/jugador/${id}` });

const routes = {
  // #/ es el selector de deporte (softbol / fútbol, ver js/views/sports.js)
  // y la portada del softbol estilo lyon.gg (js/views/home.js) vive en
  // #/softbol — la de todos, con o sin sesión. Su link público es
  // caimanes.team/softbol (vercel.json la manda a este mismo index.html; ver
  // currentRoute y cleanUrl).
  home: renderSportPicker,
  softbol: renderHome,
  cuenta: renderCuenta,
  "editar-perfil": renderEditarPerfil,
  resumen: renderResumen,
  roster: renderRoster,
  estadisticas: renderEstadisticas,
  juegos: renderJuegos,
  playoffs: renderPlayoffs,
  calendario: renderCalendario,
  standing: renderStanding,
  alineacion: renderAlineacion,
  records: renderRecords,
  playlist: renderPlaylist,
  wallpapers: renderFanzone,
  caimavlogs: renderVlogs,
  "power-ranking": renderPowerRanking,
};

// Barra de pestañas de abajo (solo celular — ver @media en styles.css). La
// nav de arriba sigue intacta y es la real en escritorio; esta es aparte y
// se queda solo con lo esencial de un vistazo rápido — Resumen, Perfil,
// Roster — el resto vive detrás de "Menú".
const BOTTOM_TABS = [
  { tab: "resumen", route: "#/resumen", label: "Resumen", icon: "fa-chart-line" },
  { tab: "roster", route: "#/roster", label: "Roster", icon: "fa-users" },
];

// Todo lo que no está en la barra de abajo. El orden y el agrupado del menú
// los decide NAV_GROUPS, más abajo.
const MORE_TABS = [
  { tab: "calendario", route: "#/calendario", label: "Calendario", icon: "fa-calendar-day" },
  { tab: "juegos", route: "#/juegos", label: "Juegos", icon: "fa-flag-checkered" },
  { tab: "standing", route: "#/standing", label: "Standing", icon: "fa-ranking-star" },
  { tab: "playoffs", route: "#/playoffs", label: "Playoffs", icon: "fa-trophy" },
  { tab: "alineacion", route: "#/alineacion", label: "Alineación", icon: "fa-clipboard-list" },
  { tab: "estadisticas", route: "#/estadisticas", label: "Estadísticas", icon: "fa-chart-simple" },
  { tab: "temporadas", route: "#/temporadas", label: "Historial", icon: "fa-clock-rotate-left" },
  { tab: "records", route: "#/records", label: "Récords", icon: "fa-crown" },
  { tab: "power-ranking", route: "#/power-ranking", label: "Power Ranking", icon: "fa-bolt" },
  { tab: "playlist", route: "#/playlist", label: "Playlist", icon: "fa-music" },
  { tab: "wallpapers", route: "#/wallpapers", label: "Wallpapers", icon: "fa-image" },
  { tab: "caimavlogs", route: "#/caimavlogs", label: "Caimavlogs", icon: "fa-video" },
];

// El menú ☰ (pantalla completa) es el mapa completo del sitio: arriba
// Inicio/Mi Perfil sueltos y abajo las secciones agrupadas por tema,
// los mismos grupos que los desplegables de la nav de escritorio (ver
// .nav-group en index.html), a petición expresa.
const ALL_TABS = new Map([...BOTTOM_TABS, ...MORE_TABS].map((t) => [t.tab, t]));
const APPS_TOP = [
  { tab: "softbol", route: "#/softbol", label: "Inicio", icon: "fa-house" },
  { tab: "mi-perfil", route: "#", label: "Mi Perfil", icon: "fa-id-card" },
];
const NAV_GROUPS = [
  // Reacomodo (a petición expresa): Resumen es el tablero de la temporada en
  // curso → Temporada; Power Ranking habla de los jugadores → Equipo; y
  // "Temporadas" se llama Historial (no confundir con el grupo Temporada).
  { label: "Temporada", tabs: ["resumen", "calendario", "juegos", "standing", "playoffs"] },
  { label: "Equipo", tabs: ["roster", "power-ranking", "alineacion"] },
  { label: "Stats", tabs: ["estadisticas", "records", "temporadas"] },
  { label: "Multimedia", tabs: ["caimavlogs", "playlist", "wallpapers"] },
].map((g) => ({ ...g, tabs: g.tabs.map((id) => ALL_TABS.get(id)) }));

function appTile(t) {
  return `
        <a href="${t.route}" data-tab="${t.tab}"${t.tab === "mi-perfil" ? ' id="more-tile-mi-perfil" hidden' : ""}>
          <span class="more-app-icon"><i class="fa-solid ${t.icon}"></i></span>
          <span>${t.label}</span>
        </a>`;
}

const app = document.getElementById("app");
const tabs = document.getElementById("tabs");
const miPerfilLink = document.getElementById("nav-mi-perfil");
const bottomTabs = document.getElementById("bottom-tabs");
const moreSheet = document.getElementById("more-sheet");

// Temporada y patrocinadores del pie (ver js/footer.js); se repintan cuando
// llegan datos nuevos.
function paintFooterData() {
  paintFooterSeason(TEAM.league ? `${ordinalTemporada(TEAM.seasonsTotal)} Temporada · ${TEAM.league}` : "");
  paintFooterSponsors(SPONSORS);
}
paintFooterData();

document.getElementById("footer-year").textContent = new Date().getFullYear();

// "Inicio" encabeza la primera columna (igual que en el pie de FC).
paintFooterNav(NAV_GROUPS.map((g, i) => ({ title: g.label, links: [...(i === 0 ? [APPS_TOP[0]] : []), ...g.tabs].map((t) => ({ label: t.label, href: t.route })) })));

function renderNotFound(container) {
  container.innerHTML = `
    <div class="not-found">
      <img src="assets/logo.png" alt="" class="not-found-logo" />
      <h2 class="page-title">Se lo comió el caimán</h2>
      <p>Esta página no existe (o ya no). Mejor regresa al dugout.</p>
      <a href="#/softbol" class="home-btn home-btn--solid">Volver al inicio</a>
    </div>`;
}

// ¿La página se abrió como /softbol? (vercel.json sirve ahí este index.html.)
function onSoftbolPath() {
  return /\/softbol\/?$/.test(location.pathname);
}

// Dirección limpia: la portada del softbol se ve como caimanes.team/softbol
// (no /#/softbol) y el selector como caimanes.team/ (no /softbol#/). Con
// replaceState, sin recargar; las demás páginas siguen con su #/ (en
// /softbol#/roster o /#/roster, las dos abren lo mismo).
let lastUrl = null;

// Título de la pestaña: el del selector es el de index.html (su og:title,
// "Caimanes — ..."); en todo el sitio del softbol, el del equipo.
const PICKER_TITLE = document.querySelector('meta[property="og:title"]')?.content ?? document.title;
const SOFTBOL_TITLE = "Caimanes de Villas";
// Ícono de la pestaña: el de caimanes.team en el selector; el del equipo en
// el resto del sóftbol.
const FAVICON = document.querySelector('link[rel="icon"]');
const SOFTBOL_ICON = FAVICON?.getAttribute("href");
const ORG_ICON = "assets/caimanes-team-icon.png";
function cleanUrl(tab) {
  let target = null;
  if (tab === "softbol" && location.hash === "#/softbol") target = "softbol";
  else if (tab === "home" && location.hash === "#/" && onSoftbolPath()) target = "./";
  if (target) history.replaceState(history.state, "", new URL(target, location.href).pathname + location.search);
  lastUrl = location.href;
}

function currentRoute() {
  const hash = location.hash.replace(/^#\//, "");
  const [first, second, third] = hash.split("/");
  // "Vlogs" se llama ahora Caimavlogs (a petición expresa): el link viejo
  // #/vlogs sigue abriendo la misma página.
  if (first === "vlogs") {
    return { tab: "caimavlogs", render: routes.caimavlogs };
  }
  // "Fanzone" se llama ahora Wallpapers: el link viejo sigue funcionando.
  if (first === "fanzone") {
    return { tab: "wallpapers", render: routes.wallpapers };
  }
  if (first === "juegos" && second) {
    return { tab: "juegos", render: (container) => renderJuegoDetalle(container, second) };
  }
  if (first === "jugador" && second) {
    // Tu propio perfil resalta la pestaña "Mi Perfil" (ver #nav-mi-perfil
    // más abajo) en vez de "Roster" — el perfil de cualquier otro jugador
    // sigue resaltando Roster, de donde normalmente se llega a él.
    const tab = second === getCurrentPlayerId() ? "mi-perfil" : "roster";
    return { tab, render: (container) => renderJugadorDetalle(container, second) };
  }
  // `second` (id del jugador de origen) es opcional — solo decide a dónde
  // regresa el botón de "Volver al perfil" (ver js/views/medallas.js); la
  // guía en sí es la misma lista sin importar de dónde se haya llegado.
  if (first === "medallas") {
    return { tab: "roster", render: (container) => renderMedallasGuide(container, second) };
  }
  // #/alineacion/p1/p2 — los dos jugadores del comparador que va al final de
  // esa vista viven en la URL para poder compartir la comparación armada.
  if (first === "alineacion") {
    return { tab: "alineacion", render: (container) => renderAlineacion(container, second, third) };
  }
  // #/temporadas/8 — el número de temporada es opcional (sin él, se
  // muestra la más reciente con juegos capturados, ver defaultSeason en
  // js/views/temporadas.js).
  if (first === "temporadas") {
    return { tab: "temporadas", render: (container) => renderTemporadas(container, second, third) };
  }
  // #/estadisticas/bateo — Bateo, Pitcheo y Fildeo unificados en una sola
  // pestaña con selector (ver js/views/estadisticas.js). Los links viejos
  // #/bateo, #/pitcheo y #/fildeo se siguen abriendo en el tipo que
  // corresponde, por si quedó alguno guardado.
  if (first === "estadisticas") {
    return { tab: "estadisticas", render: (container) => renderEstadisticas(container, second) };
  }
  if (first === "bateo" || first === "pitcheo" || first === "fildeo") {
    return { tab: "estadisticas", render: (container) => renderEstadisticas(container, first) };
  }
  // Ruta que no existe (#/algo-raro): página propia en vez de caer callada
  // en la portada. Solo con "#/" — otros hashes (p. ej. los de Supabase al
  // recuperar contraseña) siguen como antes.
  // El muro ("Feed", #/inicio) ya no existe: el link viejo abre la portada.
  // Editar tu perfil resalta "Mi Perfil".
  if (first === "editar-perfil") {
    // #/editar-perfil/<id>: un admin editando a otro jugador.
    return { tab: second ? "roster" : "mi-perfil", render: (c) => renderEditarPerfil(c, second) };
  }
  if (first === "inicio") {
    return { tab: "softbol", render: routes.softbol };
  }
  if (location.hash.startsWith("#/") && first && !routes[first]) {
    return { tab: null, render: renderNotFound };
  }
  // caimanes.team/softbol sin hash: la portada del softbol, no el selector.
  const bare = location.hash === "" || location.hash === "#";
  const tab = routes[first] ? first : bare && onSoftbolPath() ? "softbol" : "home";

  return { tab, render: routes[tab] };
}

// Arma la barra de abajo una sola vez: los 4 botones de ruta directa más
// "Más", que no navega — abre el panel con las 5 rutas restantes.
function buildBottomTabs() {
  bottomTabs.innerHTML = "";
  for (const t of BOTTOM_TABS) {
    const a = document.createElement("a");
    a.href = t.route;
    a.className = "bottom-tab";
    a.dataset.tab = t.tab;
    a.innerHTML = `<i class="fa-solid ${t.icon}"></i><span>${t.label}</span>`;
    bottomTabs.appendChild(a);

    if (t.tab === "resumen") {
      // Mi Perfil va justo después — mismo lugar que en la nav de escritorio
      // (ver #nav-mi-perfil en index.html). Empieza oculta: render() le pone
      // el href y la muestra en cuanto hay sesión iniciada.
      const miPerfil = document.createElement("a");
      miPerfil.href = "#";
      miPerfil.className = "bottom-tab";
      miPerfil.id = "bottom-tab-mi-perfil";
      miPerfil.dataset.tab = "mi-perfil";
      miPerfil.hidden = true;
      miPerfil.innerHTML = `<i class="fa-solid fa-id-card"></i><span>Mi Perfil</span>`;
      bottomTabs.appendChild(miPerfil);
    }
  }

  const moreBtn = document.createElement("button");
  moreBtn.type = "button";
  moreBtn.className = "bottom-tab";
  moreBtn.dataset.tab = "more";
  moreBtn.setAttribute("aria-expanded", "false");
  moreBtn.innerHTML = `<i class="fa-solid fa-ellipsis"></i><span>Menú</span>`;
  moreBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    toggleMoreSheet();
  });
  bottomTabs.appendChild(moreBtn);

  // Pantalla completa tipo "apps del celular" (ver NAV_GROUPS arriba) — con
  // encabezado y botón de cerrar porque, a diferencia del panelito chico de
  // antes, ya no queda nada de la página debajo para tocar "afuera" y
  // cerrarlo así.
  moreSheet.innerHTML = `
    <div class="more-sheet-header">
      <h3>Menú</h3>
      <button type="button" class="more-sheet-close" id="more-sheet-close-btn" aria-label="Cerrar">
        <i class="fa-solid fa-xmark"></i>
      </button>
    </div>
    <div class="more-sheet-grid">${APPS_TOP.map(appTile).join("")}
    </div>
    ${NAV_GROUPS.map(
      (g) => `
    <h4 class="more-sheet-group">${g.label}</h4>
    <div class="more-sheet-grid">${g.tabs.map(appTile).join("")}
    </div>`
    ).join("")}
    <h4 class="more-sheet-group">Más</h4>
    <div class="more-sheet-grid">
      <a href="futbol" data-sport-switch="futbol">
        <span class="more-app-icon"><i class="fa-solid fa-futbol"></i></span>
        <span>Caimanes FC</span>
      </a>
      <a href="#/">
        <span class="more-app-icon"><i class="fa-solid fa-shuffle"></i></span>
        <span>Cambiar deporte</span>
      </a>
      <a href="https://www.instagram.com/caimanes.team/" target="_blank" rel="noopener noreferrer" id="more-tile-instagram" aria-label="Instagram del equipo">
        <span class="more-app-icon"><i class="fa-brands fa-instagram"></i></span>
        <span>Instagram</span>
      </a>
      <a href="https://www.youtube.com/@caimanesteam" target="_blank" rel="noopener noreferrer" aria-label="YouTube del equipo">
        <span class="more-app-icon"><i class="fa-brands fa-youtube"></i></span>
        <span>YouTube</span>
      </a>
      <a href="mailto:contacto@caimanes.team" aria-label="Correo del equipo">
        <span class="more-app-icon"><i class="fa-solid fa-envelope"></i></span>
        <span>Correo</span>
      </a>
      <button type="button" id="more-tile-theme">
        <span class="more-app-icon"><i class="fa-solid fa-circle-half-stroke" id="more-tile-theme-icon"></i></span>
        <span>Tema</span>
      </button>
      <a href="admin.html" id="more-tile-admin" hidden>
        <span class="more-app-icon"><i class="fa-solid fa-user-gear"></i></span>
        <span>Admin</span>
      </a>
      <a href="#/cuenta" id="more-tile-notifications" data-tab="cuenta" hidden>
        <span class="more-app-icon"><i class="fa-solid fa-bell"></i></span>
        <span>Notificaciones</span>
      </a>
      <a href="#/cuenta" id="more-tile-login" data-tab="cuenta">
        <span class="more-app-icon"><i class="fa-solid fa-right-to-bracket"></i></span>
        <span>Acceder</span>
      </a>
      <button type="button" id="more-tile-logout" hidden>
        <span class="more-app-icon"><i class="fa-solid fa-right-from-bracket"></i></span>
        <span>Cerrar sesión</span>
      </button>
    </div>
  `;
  moreSheet.querySelector("#more-sheet-close-btn").addEventListener("click", () => toggleMoreSheet(false));

  // Cierra el menú de inmediato en vez de esperar a que signOut() (async)
  // dispare el re-render por "caimanes:auth-changed" — mismo trato que el
  // botón de cerrar sesión del header (ver wireAuthControl en js/auth.js).
  moreSheet.querySelector("#more-tile-logout").addEventListener("click", () => {
    toggleMoreSheet(false);
    signOut();
  });
}

function toggleMoreSheet(forceOpen) {
  const open = forceOpen ?? moreSheet.hidden;
  moreSheet.hidden = !open;
  bottomTabs.querySelector('[data-tab="more"]')?.setAttribute("aria-expanded", String(open));
  menuToggle?.setAttribute("aria-expanded", String(open));
  // Sin scroll de la página de atrás mientras el menú (pantalla completa)
  // está abierto.
  document.body.classList.toggle("menu-open", open);
}

// Botón ☰ del header (estilo lyon.gg) — abre el mismo menú de pantalla
// completa en escritorio y en celular; ya no hay pestañas visibles.
const menuToggle = document.getElementById("menu-toggle");
menuToggle?.addEventListener("click", (e) => {
  e.stopPropagation();
  toggleMoreSheet();
});

// ---- Desplegables de la nav de escritorio ----
// Con mouse se abren solos al pasar encima (CSS :hover); el clic en el
// botón es para pantallas táctiles y teclado. Clic afuera o Esc cierran.
function setNavGroupOpen(group, open) {
  group.classList.toggle("open", open);
  group.querySelector(".nav-group-btn")?.setAttribute("aria-expanded", String(open));
}
for (const group of tabs?.querySelectorAll(".nav-group") ?? []) {
  group.querySelector(".nav-group-btn").addEventListener("click", (e) => {
    e.stopPropagation();
    const open = !group.classList.contains("open");
    for (const other of tabs.querySelectorAll(".nav-group")) setNavGroupOpen(other, false);
    setNavGroupOpen(group, open);
  });
  // Al quitar el mouse se cierra también la que se abrió con clic, para
  // que no quede colgada.
  group.addEventListener("mouseleave", () => setNavGroupOpen(group, false));
}
document.addEventListener("click", () => {
  for (const group of tabs?.querySelectorAll(".nav-group.open") ?? []) setNavGroupOpen(group, false);
});
document.addEventListener("keydown", (e) => {
  if (e.key !== "Escape") return;
  for (const group of tabs?.querySelectorAll(".nav-group") ?? []) setNavGroupOpen(group, false);
  if (tabs?.contains(document.activeElement)) document.activeElement.blur();
});

// ---- Barra "Match Center" (arriba del header, estilo lyon.gg) ----
// Resultados recientes + el próximo juego corriendo de lado. El contenido
// va dos veces seguidas para que la animación (CSS) dé la vuelta sin brinco.
function buildTicker() {
  const el = document.getElementById("match-ticker");
  if (!el) return;
  const RESULT = { W: "Victoria", L: "Derrota", T: "Empate" };
  const fmt = (d) => new Date(`${d}T00:00:00`).toLocaleDateString("es-MX", { weekday: "short", day: "numeric", month: "short" });
  const today = new Date().toISOString().slice(0, 10);
  const next = [...SCHEDULE].filter((g) => g.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0];
  const recent = allStatGames()
    .filter((g) => g.date && g.scoreUs != null)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 4);
  const items = [];
  if (next) {
    const time = formatGameTime(next.time);
    items.push(`<span class="ticker-item ticker-item--next">Próximo: <b>Caimanes vs ${escapeHtml(next.opponent ?? "")}</b> · ${fmt(next.date)}${time ? `, ${time}` : ""}</span>`);
  }
  for (const g of recent) {
    const r = gameResult(g);
    items.push(
      `<a class="ticker-item" href="#/juegos/${g.id}"><b>Caimanes <i class="ticker-score ticker-score--${r}">${g.scoreUs}–${g.scoreThem}</i> ${escapeHtml(g.opponent ?? "")}</b> · ${RESULT[r] ?? ""}${g.playoff ? " · Playoffs" : ""}</a>`
    );
  }
  if (!items.length) {
    el.hidden = true;
    return;
  }
  // Con solo 5 avisos una vuelta no llena una pantalla ancha: se repite la
  // lista 2 veces por mitad (la animación recorre -50%, ver CSS) para que
  // nunca se vea un hueco antes de que la cinta vuelva a empezar.
  const run = items.join("").repeat(2);
  el.innerHTML = `<span class="ticker-label">● Juegos</span><div class="ticker-viewport"><div class="ticker-track">${run}${run}</div></div>`;
}

// Ya no hay "afuera" que tocar (es pantalla completa, ver CSS) — esto se
// deja solo por si algún día vuelve a haber espacio alrededor; cerrar de
// verdad es el botón de la X (ver #more-sheet-close-btn arriba) o navegar a
// un tile (dispara render(), que ya cierra el panel más abajo).
moreSheet.addEventListener("click", (e) => e.stopPropagation());
document.addEventListener("click", () => toggleMoreSheet(false));

const MORE_TAB_IDS = new Set(MORE_TABS.map((t) => t.tab));
let booted = false;

// animate: solo al navegar (clic en un link, atrás/adelante). Los repintados
// por sesión, datos nuevos o señal que regresa van sin animación: el
// translateY de .page-enter hacía brincar la página (y asomar la barra de
// scroll) justo después de abrirla.
function render({ animate = false } = {}) {
  const myId = getCurrentPlayerId();
  // Los 3 lugares donde puede aparecer "Mi Perfil" (nav de escritorio,
  // barra de abajo, y ahora también el grid de "Más" — ver APPS_TOP
  // arriba): mismo trato para los tres, oculto sin sesión.
  for (const el of [miPerfilLink, bottomTabs.querySelector('[data-tab="mi-perfil"]'), moreSheet.querySelector('[data-tab="mi-perfil"]')]) {
    if (!el) continue;
    el.hidden = !myId;
    if (myId) el.href = `#/jugador/${myId}`;
  }

  // Iniciar/Cerrar sesión y Admin (solo coach) en el menú de "apps" — mismo
  // estado que ya calcula js/auth.js para el botón del header, nomás
  // reflejado aquí también. Sin Supabase configurado no hay cuentas de
  // ningún tipo, así que los tres se quedan ocultos siempre.
  const session = SUPABASE_CONFIGURED && getSession();
  const loginTile = moreSheet.querySelector("#more-tile-login");
  const logoutTile = moreSheet.querySelector("#more-tile-logout");
  const adminTile = moreSheet.querySelector("#more-tile-admin");
  if (loginTile) loginTile.hidden = !SUPABASE_CONFIGURED || !!session;
  if (logoutTile) logoutTile.hidden = !session;
  if (adminTile) adminTile.hidden = !session || !isAdmin();
  // Notificaciones (se activan en #/cuenta, ver js/push.js): solo jugadores.
  const notifTile = moreSheet.querySelector("#more-tile-notifications");
  if (notifTile) notifTile.hidden = !session || !getCurrentPlayerId();

  const route = currentRoute();
  toggleMoreSheet(false);

  for (const link of tabs?.querySelectorAll("a") ?? []) {
    link.classList.toggle("active", link.dataset.route === route.tab);
  }
  // El grupo de la sección abierta también se marca, y los desplegables se
  // cierran (y sueltan el foco, que si no los deja abiertos por
  // :focus-within) al navegar.
  for (const group of tabs?.querySelectorAll(".nav-group") ?? []) {
    group.classList.toggle("active", !!group.querySelector("a.active"));
    setNavGroupOpen(group, false);
  }
  if (tabs?.contains(document.activeElement)) document.activeElement.blur();

  for (const el of bottomTabs.querySelectorAll("[data-tab]")) {
    const t = el.dataset.tab;
    const active = t === "more" ? MORE_TAB_IDS.has(route.tab) : t === route.tab;
    el.classList.toggle("active", active);
  }
  for (const link of moreSheet.querySelectorAll("a")) {
    link.classList.toggle("active", link.dataset.tab === route.tab);
  }

  // El selector de deporte (#/) es pantalla completa: sin barra de juegos,
  // header ni footer (ver .is-sport-picker en css/styles.css).
  document.body.classList.toggle("is-sport-picker", route.tab === "home");
  setFooterHome(route.tab === "softbol");

  cleanUrl(route.tab);
  document.title = route.tab === "home" ? PICKER_TITLE : SOFTBOL_TITLE;
  const icon = route.tab === "home" ? ORG_ICON : SOFTBOL_ICON;
  if (FAVICON && FAVICON.getAttribute("href") !== icon) FAVICON.setAttribute("href", icon);
  app.innerHTML = "";
  route.render(app);
  // Entrada suave de la página nueva (ver .page-enter en styles.css): se
  // quita y se vuelve a poner la clase para que la animación corra cada vez.
  // La primera pintada (al abrir la página o al cambiar de deporte) va sin
  // animación: el fundido desde transparente dejaba ver el fondo de la
  // página (claro en el tema Sol) antes que el hero.
  app.classList.remove("page-enter");
  if (booted && animate && route.tab !== "home") {
    void app.offsetWidth;
    app.classList.add("page-enter");
  }
  booted = true;
  // Ya pintó: se quita el "cascarón" de carga (ver el script del <head>).
  delete document.documentElement.dataset.boot;
  // Aviso para la pantalla de "Cargando" al cambiar de deporte.
  window.dispatchEvent(new Event("caimanes:rendered"));
}

buildBottomTabs();
buildTicker();
initTheme();
initSportSwitch();
initRecovery();
mountAuthControl(document.getElementById("auth-slot"));

// #/editar-perfil del sóftbol (ver js/views/editar-perfil.js): foto, número,
// canción de entrada, cumpleaños y contraseña. #/editar-perfil/<id>: un
// admin editando a otro jugador (lo mismo menos la contraseña; guarda con
// js/player-admin.js y sube la foto a la carpeta de ese jugador).
function renderEditarPerfil(container, otherId) {
  const myId = getCurrentPlayerId();
  const editingOther = !!otherId && otherId !== myId;
  if (editingOther && !isAdmin()) {
    renderProfileEditor(container, { player: null });
    return;
  }
  const id = editingOther ? otherId : myId;
  const player = id ? PLAYERS.find((p) => p.id === id) : null;
  const clearCache = () => {
    try {
      localStorage.removeItem("caimanes:data:softbol");
    } catch {
      // Sin localStorage: la próxima vez se pide igual.
    }
  };
  if (editingOther) {
    renderProfileEditor(container, {
      player,
      editingOther: true,
      backHref: `#/jugador/${id}`,
      avatarKey: id,
      fields: ["number", "walkup", "birthday"],
      numberTakenBy: (number) => ROSTER.find((p) => p.id !== id && String(p.number ?? "") === String(number))?.name ?? null,
      saveProfile: async (changes) => {
        await adminSavePlayerFields("players", id, changes);
        for (const [k, v] of Object.entries(changes)) {
          if (v === null) delete player[k];
          else player[k] = v;
        }
        clearCache();
      },
      afterPhotoUpload: async (url) => {
        player.avatar = url;
        clearCache();
      },
    });
    return;
  }
  renderProfileEditor(container, {
    player,
    backHref: `#/jugador/${id}`,
    avatarKey: id,
    fields: ["number", "walkup", "birthday"],
    saveProfile: saveMyProfile,
    // El número no se puede repetir en el roster actual (la base lo vuelve
    // a revisar, ver supabase/v5.sql).
    numberTakenBy: (number) => ROSTER.find((p) => p.id !== id && String(p.number ?? "") === String(number))?.name ?? null,
    // La base ya arma el link de la foto desde Storage en cada carga
    // (supabase/v6.sql); esto solo la deja guardada también en sus datos.
    // Si falla no pasa nada: la foto ya se subió.
    afterPhotoUpload: async (url) => {
      await getClient().rpc("set_my_photo", { url }); // { error } se ignora
      const player = PLAYERS.find((p) => p.id === id);
      if (player) player.avatar = url;
      try {
        localStorage.removeItem("caimanes:data:softbol");
      } catch {
        // Sin localStorage: la próxima vez se pide igual.
      }
    },
  });
}

// La app se pinta con startApp() (ver el final del archivo). Los listeners
// de abajo que repintan no hacen nada antes de eso.
let appStarted = false;
function startApp() {
  if (appStarted) return;
  appStarted = true;
  render();
}

// Al cambiar de ruta (clic en un link, botón "atrás") se sube al tope —
// sin esto, un link a mitad de una página larga (ej. el avatar de un
// jugador en Resumen) deja la página nueva scrolleada a la mitad, en vez de
// abrir desde arriba como se espera de cualquier página nueva. No va dentro
// de render() porque esa misma función también se llama al cambiar la
// sesión (ver más abajo), y ahí sí se quiere mantener el scroll donde
// estaba.
// popstate: "atrás"/"adelante" entre /softbol y / (cleanUrl cambia la ruta,
// no solo el hash, y ahí no hay hashchange). lastUrl evita pintar dos veces
// cuando llegan los dos eventos.
function onNavigate() {
  if (!appStarted || location.href === lastUrl) return;
  render({ animate: true });
  window.scrollTo(0, 0);
}
window.addEventListener("hashchange", onNavigate);
window.addEventListener("popstate", onNavigate);
// Se dispara desde js/auth.js cada vez que cambia la sesión (login, logout,
// se resuelve el player_id) — la vista actual se repinta con el estado
// nuevo, mismo tratamiento que un cambio de hash.
window.addEventListener("caimanes:auth-changed", () => {
  if (appStarted) render();
});

// Llegó una versión nueva de los datos (se abrió con la copia guardada y la
// base traía cambios, ver js/remote-data.js): se repinta todo con lo nuevo,
// sin mover el scroll.
window.addEventListener("caimanes:data-changed", () => {
  paintFooterData();
  buildTicker();
  if (appStarted) render();
});

// Foto personalizada de Storage para el chip de tu cuenta en el header (ver
// loggedInMarkup() en js/auth.js) — mismo "pinta fijo, luego hidrata" que ya
// usan hydrateAvatars() en resumen.js/playlist.js/jugador.js.
// Aparte de render(): el chip vive en #auth-slot (fuera de `app`), que
// renderAuthControl() ya repinta solo en cada cambio de sesión — esto nomás
// lo completa cuando sí hay foto en Storage. js/auth.js no puede llamar a
// getAvatarUrl() directo (import circular con js/db.js, ver el comentario
// junto a loggedInMarkup()), por eso vive aquí.
function hydrateAuthAvatar() {
  const id = getCurrentPlayerId();
  if (!id) return;
  const slot = document.querySelector(`#auth-slot [data-avatar="${id}"]`);
  if (!slot) return;
  getAvatarUrl(id).then((url) => {
    if (!url) return;
    slot.innerHTML = `<img class="avatar" src="${url}" alt="" style="width:36px;height:36px;font-size:14.4px;">`;
  });
}
window.addEventListener("caimanes:auth-changed", hydrateAuthAvatar);
// Notificaciones: si el jugador las activó en este aparato, renueva su
// suscripción al entrar (ver js/push.js).
window.addEventListener("caimanes:auth-changed", () => syncPush());

// Cada vista pide sus datos de Supabase UNA sola vez, al pintarse (avatares,
// anuncios, RSVP, comentarios...) — runQuery/runMutation en js/db.js ya
// reintentan solas ante un hipo de red, pero si la señal se cae varios
// segundos seguidos (típico en el campo) se rinden igual, y la vista se
// queda así hasta que alguien la vuelva a pintar. Sin esto, la única forma
// de recuperarse era cambiar de pestaña y volver, o recargar a mano — lo
// cual para un jugador cualquiera (a diferencia de quien está viendo esto
// en código) se siente como que "la app no jala". Repintar la vista actual
// en cuanto vuelve la señal (evento "online" del navegador) o en cuanto la
// pestaña vuelve a estar visible (se minimizó, se cambió de app en el
// celular y se regresó) cubre ambos casos sin que nadie tenga que hacer
// nada — mismo tratamiento que un cambio de sesión, no se toca el scroll.
window.addEventListener("online", () => {
  if (appStarted) render();
});

// Repintar en CUALQUIER cambio de pestaña (por chico que sea) resultó ser
// peor que el problema que arreglaba: un alt-tab de un segundo, o abrir
// otro programa encima por un momento, disparaba un repintado completo —
// re-pidiendo avatar, medallas, RSVP, comentarios, todo desde cero a
// Supabase — que se sentía como que "los datos se desconectan" nada más
// cambiar de ventana. Solo vale la pena recuperarse así cuando la pestaña
// estuvo oculta el tiempo suficiente para que la conexión realmente se
// haya podido caer (celular bloqueado, cambio de app prolongado) — un
// minuto es buen punto medio: cubre ese caso sin disparar en cada clic
// fuera de la ventana.
const STALE_AFTER_MS = 60_000;
let hiddenAt = null;
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") {
    hiddenAt = Date.now();
    return;
  }
  if (appStarted && hiddenAt !== null && Date.now() - hiddenAt > STALE_AFTER_MS) render();
  hiddenAt = null;
});

// initAuth() resuelve la sesión de forma async (import del cliente de
// Supabase por CDN + getSession + cuenta) y avisa por "caimanes:auth-ready".
// Un invitado (sin sesión guardada en este navegador) no espera nada: la app
// se pinta de inmediato. Con sesión guardada se espera ese aviso (con tope)
// para no pintar primero "como invitado" y luego cambiar.
initAuth();
if (SUPABASE_CONFIGURED && hasStoredSession()) {
  const timer = setTimeout(startApp, 2500);
  window.addEventListener(
    "caimanes:auth-ready",
    () => {
      clearTimeout(timer);
      startApp();
    },
    { once: true }
  );
} else {
  startApp();
}

// Service worker: deja abrir la página sin señal (en el campo casi nunca hay
// datos). Si falla el registro la app sigue funcionando normal, solo pierde
// el modo offline — por eso el catch silencioso.
initAppRefresh();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
