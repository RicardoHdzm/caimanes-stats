// Menú ☰ de pantalla completa, el mismo para Sóftbol (js/main.js) y Fútbol
// (js/fc/main.js). De arriba a abajo:
//   1. Tu cuenta: con sesión, tu foto y nombre (lleva a tu perfil) + Admin y
//      Salir; sin sesión, un botón "Acceder".
//   2. Selector de deporte: Sóftbol | Fútbol | todos los deportes (#/).
//   3. Las secciones en mosaicos (3 por renglón en celular), por grupo;
//      "Inicio" va al principio del primero.
//   4. Pie: redes (iconos) y el tema (Sol / Eclipse / Luna).
// El interruptor de tema flotante se esconde mientras el menú está abierto
// (body.menu-open en css/styles.css).
import { getSession, getCurrentPlayerId, isAdmin, adminHref, signOut } from "./auth.js";
import { SUPABASE_CONFIGURED } from "./supabase-config.js";
import { escapeHtml, renderAvatar } from "./ui.js";

const SPORTS = [
  { id: "softbol", label: "Sóftbol", icon: "fa-baseball-bat-ball" },
  { id: "futbol", label: "Fútbol", icon: "fa-futbol" },
];

const tile = (t) => `
      <a href="${t.route}" data-tab="${t.tab}" class="menu-tile">
        <i class="fa-solid ${t.icon}" aria-hidden="true"></i>
        <span>${t.label}</span>
      </a>`;

// sport: "softbol" | "futbol". home: { tab, route, label, icon }.
// groups: [{ label, tabs: [{ tab, route, label, icon }] }].
// socials: [{ href, icon (clase completa), label }]. pickerHref: el selector.
export function buildMenuSheet(sheet, { sport, home, groups, socials, pickerHref, onClose }) {
  sheet.innerHTML = `
    <div class="more-sheet-header">
      <h3>Menú</h3>
      <button type="button" class="more-sheet-close" aria-label="Cerrar">
        <i class="fa-solid fa-xmark"></i>
      </button>
    </div>
    <div class="menu-account" data-menu-account></div>
    <nav class="menu-sports" aria-label="Deporte">
      ${SPORTS.map(
        (s) => `<a href="${s.id}" data-sport-switch="${s.id}" class="menu-sport${s.id === sport ? " is-current" : ""}"${s.id === sport ? ' aria-current="page"' : ""}>
        <i class="fa-solid ${s.icon}" aria-hidden="true"></i> ${s.label}
      </a>`
      ).join("")}
      <a href="${pickerHref}" class="menu-sport menu-sport--all" aria-label="Todos los deportes" title="Todos los deportes">
        <i class="fa-solid fa-table-cells-large" aria-hidden="true"></i>
      </a>
    </nav>
    ${groups
      .map(
        (g, i) => `
    <h4 class="more-sheet-group">${g.label}</h4>
    <div class="menu-tiles">${[...(i === 0 ? [home] : []), ...g.tabs].map(tile).join("")}
    </div>`
      )
      .join("")}
    <div class="menu-foot">
      <div class="menu-socials">
        ${socials
          .map(
            (s) =>
              `<a href="${s.href}" aria-label="${s.label}" title="${s.label}"${s.href.startsWith("http") ? ' target="_blank" rel="noopener noreferrer"' : ""}><i class="${s.icon}" aria-hidden="true"></i></a>`
          )
          .join("")}
      </div>
      <div class="menu-theme" role="group" aria-label="Tema">
        <button type="button" data-set-theme="light" aria-label="Tema Sol" title="Sol"><i class="fa-solid fa-sun"></i></button>
        <button type="button" data-set-theme="eclipse" aria-label="Tema Eclipse" title="Eclipse"><i class="fa-solid fa-circle-half-stroke"></i></button>
        <button type="button" data-set-theme="dark" aria-label="Tema Luna" title="Luna"><i class="fa-solid fa-moon"></i></button>
      </div>
    </div>`;
  sheet.querySelector(".more-sheet-close").addEventListener("click", onClose);
}

// Repinta el bloque de cuenta (al arrancar y cada vez que cambia la sesión).
// players: la lista del deporte (PLAYERS o FC_PLAYERS).
export function paintMenuAccount(sheet, { players, onClose }) {
  const slot = sheet.querySelector("[data-menu-account]");
  if (!slot) return;
  if (!SUPABASE_CONFIGURED) {
    slot.hidden = true;
    return;
  }
  slot.hidden = false;
  const session = getSession();
  if (!session) {
    slot.innerHTML = `
      <a href="#/cuenta" data-tab="cuenta" class="menu-login">
        <i class="fa-solid fa-right-to-bracket" aria-hidden="true"></i> Acceder
      </a>`;
    return;
  }
  const playerId = getCurrentPlayerId();
  const player = playerId ? players.find((p) => p.id === playerId) : null;
  const who = player
    ? `<a href="#/jugador/${encodeURIComponent(player.id)}" data-tab="mi-perfil" class="menu-me">
        ${renderAvatar(player, 44, { jerseyInitials: true })}
        <span class="menu-me-text"><b>${escapeHtml(player.name)}</b><small>Ver mi perfil</small></span>
      </a>`
    : `<a href="#/cuenta" data-tab="cuenta" class="menu-me">
        <span class="menu-me-icon"><i class="fa-solid fa-user" aria-hidden="true"></i></span>
        <span class="menu-me-text"><b>Mi cuenta</b><small>${escapeHtml(session.user?.email ?? "")}</small></span>
      </a>`;
  slot.innerHTML = `
    ${who}
    <div class="menu-me-actions">
      ${isAdmin() ? `<a href="${adminHref()}" class="menu-chip-btn"><i class="fa-solid fa-user-gear" aria-hidden="true"></i> Admin</a>` : ""}
      <button type="button" class="menu-chip-btn" data-menu-signout><i class="fa-solid fa-right-from-bracket" aria-hidden="true"></i> Salir</button>
    </div>`;
  // Cierra el menú de inmediato, sin esperar a que signOut() (async)
  // dispare el repintado por "caimanes:auth-changed".
  slot.querySelector("[data-menu-signout]").addEventListener("click", () => {
    onClose();
    signOut();
  });
}

// Marca la sección abierta (mosaico y, en tu propio perfil, tu tarjeta).
export function markMenuActive(sheet, tab) {
  for (const link of sheet.querySelectorAll("a[data-tab]")) link.classList.toggle("active", link.dataset.tab === tab);
}
