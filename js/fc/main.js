// CAIMANES FC (fútbol) — sitio aparte del softbol (fc.html), con el mismo
// header, menú ☰, temas y estilos. Se llega desde el selector de deporte de
// la portada (index.html#/, ver js/views/sports.js).
import { initAppRefresh } from "../app-refresh.js";
import { FC_TEAM, FC_PLAYERS } from "./data.js";
import { playedMatches, upcomingMatches, matchResult } from "./stats.js";
import { fmtDate, RESULT_LABEL, fcLogoHtml } from "./ui.js";
import {
  renderFcHome,
  renderFcPartidos,
  renderFcPartido,
  renderFcTabla,
  renderFcPlantilla,
  renderFcJugador,
  renderFcEstadisticas,
  renderFcNotFound,
  renderFcMedallas,
} from "./views.js";
import { escapeHtml, formatGameTime } from "../ui.js";
import { initTheme } from "../theme.js";
import { initAuth, configureAuth, mountAuthControl, getCurrentPlayerId, getClient, hasStoredSession, isAdmin } from "../auth.js";
import { adminSavePlayerFields } from "../player-admin.js";
import { renderCuenta } from "../views/cuenta.js";
import { renderProfileEditor } from "../views/editar-perfil.js";
import { SUPABASE_CONFIGURED } from "../supabase-config.js";

// Cuentas del fútbol: la misma cuenta del sitio, ligada a un jugador de
// FC_PLAYERS (accounts.fc_player_id) — independiente del sóftbol. Foto sin
// buscar en assets/players/ (esa carpeta es la del sóftbol).
const fcAvatarPlayer = (p) => ({ name: p.name, number: p.number, photo: p.photo });
configureAuth({
  sport: "futbol",
  players: FC_PLAYERS,
  profileHref: (id) => `#/jugador/${encodeURIComponent(id)}`,
  avatarPlayer: fcAvatarPlayer,
});

// #/editar-perfil del fútbol: foto (independiente de la del sóftbol,
// avatars/fc/<id>), número y contraseña. Al subir la foto se guarda en su fila de
// fc_players (set_my_fc_photo, ver supabase/v3.sql) para que salga en todo
// el sitio.
// #/editar-perfil/<id>: un admin editando a otro jugador (foto y número).
function renderFcEditarPerfil(container, otherId) {
  const myId = getCurrentPlayerId();
  const editingOther = !!otherId && otherId !== myId;
  if (editingOther && !isAdmin()) {
    renderProfileEditor(container, { player: null });
    return;
  }
  const id = editingOther ? otherId : myId;
  const player = id ? FC_PLAYERS.find((p) => p.id === id) : null;
  if (editingOther) {
    const clearCache = () => {
      try {
        localStorage.removeItem("caimanes:data:futbol");
      } catch {
        // Sin localStorage: la próxima vez se pide igual.
      }
    };
    renderProfileEditor(container, {
      player,
      editingOther: true,
      avatarPlayer: player ? fcAvatarPlayer(player) : null,
      backHref: `#/jugador/${encodeURIComponent(id)}`,
      avatarKey: `fc/${id}`,
      fields: ["number"],
      numberTakenBy: (number) => FC_PLAYERS.find((p) => p.id !== id && String(p.number ?? "") === String(number))?.name ?? null,
      saveProfile: async ({ number }) => {
        await adminSavePlayerFields("fc_players", id, { number });
        player.number = number;
        clearCache();
      },
      afterPhotoUpload: async (url) => {
        player.photo = url;
        clearCache();
      },
    });
    return;
  }
  renderProfileEditor(container, {
    player,
    avatarPlayer: player ? fcAvatarPlayer(player) : null,
    backHref: `#/jugador/${encodeURIComponent(id)}`,
    avatarKey: `fc/${id}`,
    fields: ["number"],
    numberTakenBy: (number) => FC_PLAYERS.find((p) => p.id !== id && String(p.number ?? "") === String(number))?.name ?? null,
    saveProfile: async ({ number }) => {
      const { error } = await getClient().rpc("set_my_fc_number", { num: String(number) });
      if (error) throw error;
      player.number = number;
      try {
        localStorage.removeItem("caimanes:data:futbol");
      } catch {
        // Sin localStorage: la próxima vez se pide igual.
      }
    },
    afterPhotoUpload: async (url) => {
      // Si falla no pasa nada: la base arma el link desde Storage en cada
      // carga (supabase/v6.sql).
      await getClient().rpc("set_my_fc_photo", { url }); // { error } se ignora
      player.photo = url;
      try {
        localStorage.removeItem("caimanes:data:futbol");
      } catch {
        // Sin localStorage: la próxima vez se pide igual.
      }
    },
  });
}
import { initSportSwitch } from "../sport-switch.js";

const NAV = [
  { tab: "home", route: "#/", label: "Inicio", icon: "fa-house" },
  { tab: "partidos", route: "#/partidos", label: "Partidos", icon: "fa-futbol" },
  { tab: "tabla", route: "#/tabla", label: "Tabla", icon: "fa-ranking-star" },
  { tab: "plantilla", route: "#/plantilla", label: "Plantilla", icon: "fa-users" },
  { tab: "estadisticas", route: "#/estadisticas", label: "Estadísticas", icon: "fa-chart-simple" },
];

const routes = {
  home: renderFcHome,
  partidos: renderFcPartidos,
  tabla: renderFcTabla,
  plantilla: renderFcPlantilla,
  estadisticas: renderFcEstadisticas,
  cuenta: renderCuenta,
  "editar-perfil": renderFcEditarPerfil,
};

const app = document.getElementById("app");
const tabs = document.getElementById("tabs");
const moreSheet = document.getElementById("more-sheet");
const menuToggle = document.getElementById("menu-toggle");

function currentRoute() {
  const [first, second] = location.hash.replace(/^#\/?/, "").split("/").map(decodeURIComponent);
  if (!first) return { tab: "home", render: routes.home };
  if (first === "partidos" && second) return { tab: "partidos", render: (c) => renderFcPartido(c, second) };
  if (first === "jugador" && second) return { tab: "plantilla", render: (c) => renderFcJugador(c, second) };
  if (first === "editar-perfil") return { tab: second ? "plantilla" : "cuenta", render: (c) => renderFcEditarPerfil(c, second) };
  // Guía de medallas; el id (opcional) es el perfil desde el que se llegó.
  if (first === "medallas") return { tab: "plantilla", render: (c) => renderFcMedallas(c, second) };
  if (routes[first]) return { tab: first, render: routes[first] };
  return { tab: null, render: renderFcNotFound };
}

// ---- Header, menú ☰ y footer ----
const brandLogo = FC_TEAM.logoWhite ? `<img src="${FC_TEAM.logoWhite}" alt="" class="site-brand-logo fc-brand-white" />` : fcLogoHtml(40, "fc-brand-logo");
// Solo el escudo, sin el nombre al lado (igual que el header del softbol).
document.getElementById("fc-brand").innerHTML = brandLogo;
tabs.innerHTML = NAV.map((t) => `<a href="${t.route}" data-route="${t.tab}">${t.label}</a>`).join("");

const tile = (t) => `
        <a href="${t.route}" data-tab="${t.tab}">
          <span class="more-app-icon"><i class="fa-solid ${t.icon}"></i></span>
          <span>${t.label}</span>
        </a>`;
moreSheet.innerHTML = `
    <div class="more-sheet-header">
      <h3>Menú</h3>
      <button type="button" class="more-sheet-close" id="more-sheet-close-btn" aria-label="Cerrar">
        <i class="fa-solid fa-xmark"></i>
      </button>
    </div>
    <h4 class="more-sheet-group">Caimanes FC</h4>
    <div class="more-sheet-grid">${NAV.map(tile).join("")}</div>
    <h4 class="more-sheet-group">Más</h4>
    <div class="more-sheet-grid">
      <a href="softbol" data-sport-switch="softbol">
        <span class="more-app-icon"><i class="fa-solid fa-baseball-bat-ball"></i></span>
        <span>Sóftbol</span>
      </a>
      <a href="./#/">
        <span class="more-app-icon"><i class="fa-solid fa-shuffle"></i></span>
        <span>Cambiar deporte</span>
      </a>
      ${
        FC_TEAM.instagram
          ? `<a href="${FC_TEAM.instagram}" target="_blank" rel="noopener noreferrer">
        <span class="more-app-icon"><i class="fa-brands fa-instagram"></i></span>
        <span>Instagram</span>
      </a>`
          : ""
      }
      <a href="https://www.youtube.com/playlist?list=PLE1uPsNTM7yc" target="_blank" rel="noopener noreferrer" aria-label="YouTube del equipo">
        <span class="more-app-icon"><i class="fa-brands fa-youtube"></i></span>
        <span>YouTube</span>
      </a>
      <a href="#/cuenta" data-tab="cuenta" id="more-tile-account">
        <span class="more-app-icon"><i class="fa-solid fa-user"></i></span>
        <span>Mi cuenta</span>
      </a>
      <button type="button" id="more-tile-theme">
        <span class="more-app-icon"><i class="fa-solid fa-circle-half-stroke" id="more-tile-theme-icon"></i></span>
        <span>Tema</span>
      </button>
    </div>`;

document.getElementById("footer-nav").innerHTML = `
    <div class="footer-col">
      <h3 class="footer-col-title">Caimanes FC</h3>
      ${NAV.map((t) => `<a href="${t.route}">${t.label}</a>`).join("")}
    </div>
    <div class="footer-col">
      <h3 class="footer-col-title">Otros deportes</h3>
      <a href="softbol" data-sport-switch="softbol">Sóftbol · Caimanes de Villas</a>
      <a href="./#/">Cambiar deporte</a>
    </div>`;
document.getElementById("footer-year").textContent = new Date().getFullYear();
document.getElementById("footer-logo").innerHTML = fcLogoHtml(44);
const leagueLabel = [FC_TEAM.league, FC_TEAM.season].filter(Boolean).join(" · ");
const seasonLabel = document.getElementById("season-label");
seasonLabel.textContent = leagueLabel;
seasonLabel.hidden = !leagueLabel;

function toggleMoreSheet(forceOpen) {
  const open = forceOpen ?? moreSheet.hidden;
  moreSheet.hidden = !open;
  menuToggle?.setAttribute("aria-expanded", String(open));
  document.body.classList.toggle("menu-open", open);
}
menuToggle?.addEventListener("click", (e) => {
  e.stopPropagation();
  toggleMoreSheet();
});
moreSheet.querySelector("#more-sheet-close-btn").addEventListener("click", () => toggleMoreSheet(false));
moreSheet.addEventListener("click", (e) => e.stopPropagation());
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") toggleMoreSheet(false);
});

// ---- Barra "Match Center": próximo partido + últimos resultados ----
function buildTicker() {
  const el = document.getElementById("match-ticker");
  const items = [];
  const next = upcomingMatches()[0];
  if (next) {
    const time = next.time ? formatGameTime(next.time) : "";
    items.push(
      `<span class="ticker-item ticker-item--next">Próximo: <b>Caimanes FC vs ${escapeHtml(next.opponent ?? "")}</b> · ${fmtDate(next.date)}${time ? `, ${time}` : ""}</span>`
    );
  }
  for (const m of playedMatches().slice(0, 4)) {
    const r = matchResult(m);
    items.push(
      `<a class="ticker-item" href="#/partidos/${encodeURIComponent(m.id)}"><b>Caimanes FC <i class="ticker-score ticker-score--${r}">${m.goalsFor}–${m.goalsAgainst}</i> ${escapeHtml(m.opponent ?? "")}</b> · ${RESULT_LABEL[r]}</a>`
    );
  }
  // Sin partidos todavía (la temporada no empieza): la misma cinta, nomás
  // con "Próximamente" corriendo, una vez en rojo (--next) y otra en blanco.
  // Pares completos (8 = 4 pares) para que cada mitad de la cinta sea igual
  // y la vuelta no rompa la alternancia.
  if (!items.length) {
    const pair =
      `<span class="ticker-item ticker-item--next"><b>Próximamente</b></span>` +
      `<span class="ticker-item"><b>Próximamente</b></span>`;
    const run = pair.repeat(4);
    el.innerHTML = `<span class="ticker-label">● Partidos</span><div class="ticker-viewport"><div class="ticker-track">${run}${run}</div></div>`;
    return;
  }
  const run = items.join("").repeat(2);
  el.innerHTML = `<span class="ticker-label">● Partidos</span><div class="ticker-viewport"><div class="ticker-track">${run}${run}</div></div>`;
}

let booted = false;
function render() {
  const route = currentRoute();
  toggleMoreSheet(false);
  for (const link of tabs.querySelectorAll("a")) link.classList.toggle("active", link.dataset.route === route.tab);
  for (const link of moreSheet.querySelectorAll("a[data-tab]")) link.classList.toggle("active", link.dataset.tab === route.tab);
  app.innerHTML = "";
  route.render(app);
  // La primera pintada (al abrir la página o al cambiar de deporte) va sin
  // animación: el fundido desde transparente dejaba ver el fondo de la
  // página (claro en el tema Sol) antes que el hero.
  app.classList.remove("page-enter");
  if (booted) {
    void app.offsetWidth;
    app.classList.add("page-enter");
  }
  booted = true;
  // Ya pintó: se quita el "cascarón" de carga (ver el script del <head>).
  delete document.documentElement.dataset.boot;
  // Aviso para la pantalla de "Cargando" al cambiar de deporte.
  window.dispatchEvent(new Event("caimanes:rendered"));
}

buildTicker();
initTheme();
initSportSwitch();
mountAuthControl(document.getElementById("auth-slot"));

// Con sesión guardada se espera a que se resuelva (con tope) para no pintar
// primero "como invitado" y luego cambiar; un invitado no espera nada.
initAuth();
if (SUPABASE_CONFIGURED && hasStoredSession()) {
  const timer = setTimeout(render, 2500);
  window.addEventListener(
    "caimanes:auth-ready",
    () => {
      clearTimeout(timer);
      render();
    },
    { once: true }
  );
} else {
  render();
}

// Cambió la sesión (entraste, saliste, el admin ligó tu cuenta): se repinta
// sin animación ni mover el scroll.
window.addEventListener("caimanes:auth-changed", () => {
  if (!booted) return;
  booted = false;
  render();
});
window.addEventListener("hashchange", () => {
  render();
  window.scrollTo(0, 0);
});

// Llegó una versión nueva de los datos (se abrió con la copia guardada y la
// base traía cambios, ver js/remote-data.js): se repinta sin animación.
window.addEventListener("caimanes:data-changed", () => {
  buildTicker();
  booted = false;
  render();
});

initAppRefresh();

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./sw.js").catch(() => {});
  });
}
