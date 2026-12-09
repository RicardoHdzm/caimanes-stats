// Pie de página de los dos sitios (sóftbol y FC), con la estructura del de
// realmadrid.com (a petición expresa): links de las secciones, Caimanes.Team
// con los dos deportes (como los botones de "descarga la app"), los
// patrocinadores, las redes y, al final, el escudo con la temporada y el
// legal. El HTML fijo vive en index.html / fc.html; aquí se llenan las partes
// que salen de los datos. Estilos: .footer en css/styles.css.
import { escapeHtml } from "./ui.js";
import { fitSponsorLogo } from "./sponsors.js";

// `columns`: [[{ label, href }]] — cada arreglo es una columna de links.
// Si todas las columnas traen un solo link (FC), van juntos en una fila.
export function paintFooterNav(columns) {
  const nav = document.getElementById("footer-nav");
  nav.classList.toggle("footer-nav--row", columns.every((c) => c.length === 1));
  nav.innerHTML = columns
    .map((col) => `<div class="footer-col">${col.map((l) => `<a href="${l.href}">${escapeHtml(l.label)}</a>`).join("")}</div>`)
    .join("");
}

// `list`: SPONSORS / FC_SPONSORS ({ name, logo, url? }; logo negro sobre
// transparente, el pie lo pinta blanco). En la portada de cada equipo no se
// muestran: ahí ya está la sección de patrocinadores (ver setFooterHome).
export function paintFooterSponsors(list) {
  const el = document.getElementById("footer-sponsors");
  el.hidden = !list.length;
  el.innerHTML = list
    .map((s) => {
      const img = `<img class="footer-sponsor-logo" src="${escapeHtml(s.logo)}" alt="${escapeHtml(s.name)}" loading="lazy">`;
      return s.url ? `<a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer">${img}</a>` : `<span>${img}</span>`;
    })
    .join("");
  for (const img of el.querySelectorAll("img")) {
    if (img.complete && img.naturalWidth) fitSponsorLogo(img, 56);
    else img.addEventListener("load", () => fitSponsorLogo(img, 56), { once: true });
  }
}

export function paintFooterSeason(text) {
  const el = document.getElementById("season-label");
  el.textContent = text;
  el.hidden = !text;
}

// El interruptor de tema flota en la esquina; al llegar al final de la
// página se acomoda dentro del pie (junto al legal) para no taparlo, y al
// subir vuelve a flotar. Se mueve el mismo botón (conserva su listener).
export function dockThemeSwitch() {
  const toggle = document.getElementById("theme-toggle");
  const slot = document.getElementById("footer-theme-slot");
  const bottom = document.querySelector(".footer-bottom");
  if (!toggle || !slot || !bottom || !("IntersectionObserver" in window)) return;
  const home = document.createComment("theme-toggle");
  toggle.before(home);
  new IntersectionObserver(([entry]) => {
    const docked = entry.isIntersecting;
    if (docked === toggle.classList.contains("theme-switch--docked")) return;
    toggle.classList.toggle("theme-switch--docked", docked);
    if (docked) slot.appendChild(toggle);
    else home.after(toggle);
  }).observe(bottom);
}

// En la portada del equipo el pie no repite los patrocinadores.
export function setFooterHome(isHome) {
  document.body.classList.toggle("is-team-home", isHome);
}
