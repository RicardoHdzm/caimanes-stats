// Congela a la izquierda las columnas marcadas con `sticky` para que la
// identidad de la fila (nombre, fecha) siga a la vista al scrollear la tabla
// en horizontal. Deben ser contiguas desde la primera columna: el `left` de
// cada una es la suma del ancho de las anteriores, y solo se sabe ya que la
// tabla está en el DOM y medida.
function applyStickyOffsets(table, columns) {
  const headCells = table.tHead.rows[0].cells;
  const bodyRows = table.tBodies[0].rows;
  let offset = 0;
  for (let i = 0; i < columns.length && columns[i].sticky; i++) {
    const left = `${offset}px`;
    headCells[i].style.left = left;
    for (const row of bodyRows) {
      // La fila de "sin datos" es una sola celda con colspan.
      if (row.cells.length === columns.length) row.cells[i].style.left = left;
    }
    offset += headCells[i].getBoundingClientRect().width;
  }
}

// Tabla ordenable simple, reutilizada por las vistas de stats.
// columns: [{ key, label, numeric?, render?, sticky? }]
//   render(value, row) puede devolver HTML (ej. para badges) en vez de texto plano.
//   sticky marca la columna como congelada (ver applyStickyOffsets).
// rows: arreglo de objetos con esas keys
// defaultSort: key por la que ordena al cargar (descendente si numeric)
// sortable: false deja las columnas fijas (sin click para reordenar), útil para
// tablas donde el orden importa (ej. line-up de un juego).
// rowClass(row) permite marcar filas concretas (ej. resaltar al equipo propio
// en la tabla de posiciones). Devuelve una clase o nada.
export function renderSortableTable(container, { columns, rows, defaultSort, defaultDir, onRowClick, rowClass, sortable = true }) {
  let sortKey = defaultSort ?? columns[0].key;
  let sortDir = defaultDir ?? -1;

  function sortedRows() {
    const col = columns.find((c) => c.key === sortKey);
    return [...rows].sort((a, b) => {
      const av = a[sortKey], bv = b[sortKey];
      const an = col?.numeric ? Number(av) : av;
      const bn = col?.numeric ? Number(bv) : bv;
      if (an < bn) return -1 * sortDir;
      if (an > bn) return 1 * sortDir;
      return 0;
    });
  }

  const firstLooseIndex = columns.findIndex((c) => !c.sticky);
  const lastStickyIndex = firstLooseIndex === -1 ? columns.length - 1 : firstLooseIndex - 1;

  // Clases de la columna congelada: la primera lleva la barra de acento al
  // pasar el mouse (queda encima de la de la fila) y la última, el filo que
  // la separa de las columnas que sí se mueven.
  function stickyClasses(index) {
    if (!columns[index].sticky) return [];
    const classes = ["sticky-col"];
    if (index === 0) classes.push("sticky-col-first");
    if (index === lastStickyIndex) classes.push("sticky-col-last");
    return classes;
  }

  function draw() {
    container.innerHTML = "";
    const wrap = document.createElement("div");
    wrap.className = "table-wrap";

    const table = document.createElement("table");
    table.className = sortable ? "stats-table" : "stats-table not-sortable";

    const thead = document.createElement("thead");
    const headRow = document.createElement("tr");
    for (const [index, col] of columns.entries()) {
      const th = document.createElement("th");
      th.textContent = col.label;
      th.dataset.key = col.key;
      // col-<key>: estilos por columna (p. ej. el nombre a la izquierda);
      // sorted-col: la columna por la que se está ordenando (resaltada).
      th.classList.add(`col-${col.key}`);
      if (sortable && col.key === sortKey) th.classList.add("sorted-col");
      if (col.numeric) th.classList.add("numeric");
      th.classList.add(...stickyClasses(index));
      if (sortable) {
        if (col.key === sortKey) th.classList.add(sortDir === 1 ? "sort-asc" : "sort-desc");
        th.addEventListener("click", () => {
          if (sortKey === col.key) sortDir *= -1;
          else {
            sortKey = col.key;
            sortDir = -1;
          }
          draw();
        });
      }
      headRow.appendChild(th);
    }
    thead.appendChild(headRow);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");
    for (const row of sortedRows()) {
      const tr = document.createElement("tr");
      for (const [index, col] of columns.entries()) {
        const td = document.createElement("td");
        td.classList.add(`col-${col.key}`);
        if (sortable && col.key === sortKey) td.classList.add("sorted-col");
        if (col.numeric) td.classList.add("numeric");
        td.classList.add(...stickyClasses(index));
        const value = row[col.key] ?? "";
        if (col.render) td.innerHTML = col.render(value, row);
        else td.textContent = value;
        tr.appendChild(td);
      }
      if (onRowClick) {
        tr.classList.add("clickable-row");
        tr.addEventListener("click", () => onRowClick(row));
      }
      const extra = rowClass?.(row);
      if (extra) tr.classList.add(extra);
      tbody.appendChild(tr);
    }
    if (rows.length === 0) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = columns.length;
      td.className = "empty";
      td.textContent = "Sin datos todavía — el caimán está calentando.";
      tr.appendChild(td);
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    wrap.appendChild(table);
    container.appendChild(wrap);
    if (lastStickyIndex >= 0) applyStickyOffsets(table, columns);
  }

  draw();

  // Al cambiar el ancho de la ventana cambian los anchos de columna, así que
  // los `left` calculados se recalculan. El observer muere junto con la tabla
  // cuando el router reemplaza la vista.
  if (lastStickyIndex >= 0 && typeof ResizeObserver !== "undefined") {
    const observer = new ResizeObserver(() => {
      const table = container.querySelector("table");
      if (table) applyStickyOffsets(table, columns);
    });
    observer.observe(container);
  }
}

// Escapa texto que va a meterse como HTML. Hace falta para datos libres que
// no controla el código, como títulos de canciones ("Sex & Candy").
export function escapeHtml(text) {
  return String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

// Colorea un valor numérico (ej. rojo para ponches/errores, verde para
// carreras) solo cuando es distinto de 0 — el 0 se queda en blanco.
export function coloredStat(value, colorClass) {
  return Number(value) > 0 ? `<span class="${colorClass}">${value}</span>` : String(value);
}

const INFIELD_POSITIONS = new Set(["1B", "2B", "3B", "SS"]);
const OUTFIELD_POSITIONS = new Set(["LF", "CF", "RF"]);
const SPECIAL_POSITIONS = new Set(["JC"]);

// Clase de color según el tipo de posición: pitcher (azul), catcher (morado),
// infield (amarillo), outfield (verde), JD (naranja), JC (rosa).
// DH/UTIL quedan neutros.
function positionBadgeClass(code) {
  if (code === "P") return "pos-badge-p";
  if (code === "C") return "pos-badge-c";
  if (INFIELD_POSITIONS.has(code)) return "pos-badge-if";
  if (OUTFIELD_POSITIONS.has(code)) return "pos-badge-of";
  if (code === "JD") return "pos-badge-jd";
  if (SPECIAL_POSITIONS.has(code)) return "pos-badge-special";
  return "";
}

// Nombre completo de cada posición (el perfil las muestra así, a petición
// expresa; el resto del sitio sigue con la abreviatura).
export const POSITION_NAMES = {
  P: "Pitcher",
  C: "Catcher",
  "1B": "Primera base",
  "2B": "Segunda base",
  "3B": "Tercera base",
  SS: "Shortstop",
  LF: "Jardín izquierdo",
  CF: "Jardín central",
  RF: "Jardín derecho",
  JD: "Jugador designado",
  JC: "Jugador de cortesía",
  DH: "Bateador designado",
  UTIL: "Utility",
};

// `full`: el nombre completo en vez de la abreviatura (mismo color de badge).
export function renderPositionBadge(value, { full = false } = {}) {
  if (!value) return "";
  const label = full ? (POSITION_NAMES[value] ?? value) : value;
  return `<span class="pos-badge ${positionBadgeClass(value)}" title="${POSITION_NAMES[value] ?? value}">${label}</span>`;
}

// Un jugador puede jugar hasta 3 posiciones en el mismo juego (ej. "2B/SS").
// Convierte ese string en uno o varios pos-badge, uno por posición.
export function renderPositionBadges(value, opts) {
  if (!value) return "";
  return value
    .split("/")
    .map((v) => v.trim())
    .filter(Boolean)
    .slice(0, 3)
    .map((v) => renderPositionBadge(v, opts))
    .join(" ");
}

// Abreviatura coloquial de ordinal en español ("2da", "8va") — no es un
// ordinal lingüístico estricto, es la misma forma corta que ya usa el pie
// de página para las temporadas ("Liga Valle Alto 4ta Temporada - 8va
// Temporada"). Cubre 1-10; más allá cae en "va" en vez de tronar.
const ORDINAL_SUFFIXES = { 1: "ra", 2: "da", 3: "ra", 4: "ta", 5: "ta", 6: "ta", 7: "ma", 8: "va", 9: "na", 10: "ma" };
export function ordinalTemporada(n) {
  return `${n}${ORDINAL_SUFFIXES[n] ?? "va"}`;
}

// "19:00" -> "7:00 pm". Solo se usa para mostrar; el valor crudo (24h) es
// el que se sigue guardando/capturando en Admin.
export function formatGameTime(timeStr) {
  if (!timeStr) return "";
  const [h, m] = timeStr.split(":").map(Number);
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
}

// Fotos de perfil: un archivo por jugador en assets/players/, con el ID del
// jugador como nombre — assets/players/p12.png (o .jpg). No hay que tocar
// data.js: si el archivo existe se usa, si no salen las iniciales. Se
// intenta .png, luego .jpg, y si ninguno existe se cambia por el círculo de
// iniciales (ver avatarFallback abajo). `player.photo` en data.js, si
// está, sigue teniendo prioridad. La ruta se arma desde este archivo (no
// desde la página) para que funcione igual en lineup/, que vive en una
// subcarpeta.
const PLAYER_PHOTO_EXTS = ["png", "jpg"];
function playerPhotoUrl(playerId, ext) {
  return new URL(`../assets/players/${playerId}.${ext}`, import.meta.url).href;
}

// Se llama desde el onerror del <img>: prueba la siguiente extensión y, si
// ya no hay, pone las iniciales en su lugar.
if (typeof window !== "undefined") {
  window.__avatarFallback = (img) => {
    const next = Number(img.dataset.ext ?? 0) + 1;
    if (next < PLAYER_PHOTO_EXTS.length && img.dataset.player) {
      img.dataset.ext = String(next);
      img.src = playerPhotoUrl(img.dataset.player, PLAYER_PHOTO_EXTS[next]);
      return;
    }
    img.onerror = null;
    const span = document.createElement("span");
    // Con número de jersey: el número (ver .avatar-number en styles.css);
    // sin número, las iniciales de siempre.
    span.className = `avatar avatar-initials${img.dataset.number ? " avatar-number" : ""}`;
    span.style.cssText = img.style.cssText;
    span.textContent = img.dataset.number || img.dataset.initials || "";
    img.replaceWith(span);
  };
}

function initialsOf(player) {
  return (player.name ?? "")
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
}

// Avatar de un jugador: su foto (player.photo, o la de assets/players/) y,
// si no hay, un círculo con sus iniciales. `size` en px (default 40).
// Nombre en dos renglones: nombre(s) arriba y apellido abajo (la última
// palabra, igual que en el perfil). Para las tarjetas del Roster/Plantilla.
export function twoLineName(name) {
  const words = String(name ?? "").trim().split(/\s+/);
  const last = words.length > 1 ? words.pop() : "";
  return last ? `${escapeHtml(words.join(" "))}<br>${escapeHtml(last)}` : escapeHtml(words[0] ?? "");
}

export function renderAvatar(player, size = 40) {
  const style = `width:${size}px;height:${size}px;font-size:${size * 0.4}px;`;
  const initials = initialsOf(player);
  const alt = escapeHtml(player.name ?? "");
  // El 0 es "todavía sin número": ese sigue con iniciales.
  const numberAttr = player.number ? ` data-number="${player.number}"` : "";
  const id = player.id ?? player.playerId;
  // La foto que subió el propio jugador (sóftbol: players.data.avatar, ver
  // supabase/v4.sql). Si no carga, sigue con la fija de siempre
  // (data-ext="-1": __avatarFallback pasa a la primera extensión).
  if (player.avatar) {
    return `<img class="avatar" src="${escapeHtml(player.avatar)}" alt="${alt}" style="${style}"${id ? ` data-player="${id}" data-ext="-1"` : ""} data-initials="${initials}"${numberAttr} onerror="window.__avatarFallback(this)">`;
  }
  if (player.photo) {
    return `<img class="avatar" src="${player.photo}" alt="${alt}" style="${style}" data-initials="${initials}"${numberAttr} onerror="window.__avatarFallback(this)">`;
  }
  if (id) {
    return `<img class="avatar" src="${playerPhotoUrl(id, PLAYER_PHOTO_EXTS[0])}" alt="${alt}" style="${style}" data-player="${id}" data-ext="0" data-initials="${initials}"${numberAttr} onerror="window.__avatarFallback(this)">`;
  }
  return player.number
    ? `<span class="avatar avatar-initials avatar-number" style="${style}">${player.number}</span>`
    : `<span class="avatar avatar-initials" style="${style}">${initials}</span>`;
}

// Icono según de dónde venga el link de la canción de entrada (walk-up
// song) — usado en el perfil (js/views/jugador.js) y en la playlist del
// equipo (js/views/playlist.js).
const WALKUP_PLATFORMS = [
  { match: /(^|\.)spotify\.com$/, icon: "fa-brands fa-spotify" },
  { match: /(^|\.)(youtube\.com|youtu\.be)$/, icon: "fa-brands fa-youtube" },
  { match: /(^|\.)music\.apple\.com$/, icon: "fa-brands fa-apple" },
  { match: /(^|\.)deezer\.com$/, icon: "fa-brands fa-deezer" },
  { match: /(^|\.)soundcloud\.com$/, icon: "fa-brands fa-soundcloud" },
];

// Solo se aceptan links http(s): un `javascript:` en data.js correría al
// abrirlo. Devuelve null si la URL no sirve, y entonces se pinta sin link.
// Exportada para que la playlist del equipo (js/views/playlist.js) arme su
// propio botón de play sin duplicar esta validación.
export function safeWalkupUrl(url) {
  if (!url) return null;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed : null;
  } catch {
    return null;
  }
}

function walkupIcon(parsedUrl) {
  if (!parsedUrl) return "fa-solid fa-music";
  const host = parsedUrl.hostname.toLowerCase();
  return WALKUP_PLATFORMS.find((p) => p.match.test(host))?.icon ?? "fa-solid fa-music";
}

// El placeholder de PLAYERS[].walkup en data.js ("Canción" / "Artista", sin
// url) es el valor por default de quien todavía no tiene la suya — no
// cuenta como canción real (ni en el perfil ni en la Playlist).
export function hasRealWalkup(walkup) {
  if (!walkup?.title) return false;
  if (walkup.title === "Canción" && walkup.artist === "Artista" && !walkup.url) return false;
  return true;
}

// Canción de entrada (walk-up song): la que suena cuando el jugador va al
// bat. Sin canción real (ver hasRealWalkup) no se pinta nada.
export function renderWalkup(walkup) {
  if (!hasRealWalkup(walkup)) return "";

  const parsed = safeWalkupUrl(walkup.url);
  const icon = walkupIcon(parsed);
  const title = escapeHtml(walkup.title);
  // Formato de un solo renglón: "Walkup Song: [icono] - Título - Artista".
  // Sin artista se corta después del título, sin dejar un guion colgado.
  const artist = walkup.artist
    ? `<span class="walkup-sep">-</span><span class="walkup-artist">${escapeHtml(walkup.artist)}</span>`
    : "";

  const body = `
    <span class="walkup-label">Walkup Song:</span>
    <i class="${icon} walkup-icon"></i>
    <span class="walkup-sep">-</span>
    <span class="walkup-title">${title}</span>
    ${artist}
  `;

  if (!parsed) return `<div class="walkup">${body}</div>`;
  // Mismo icono de play que el botón "Ver replay" del detalle de juego.
  return `<a class="walkup walkup-link" href="${escapeHtml(parsed.href)}" target="_blank" rel="noopener noreferrer">${body}<i class="fa-solid fa-circle-play walkup-play"></i></a>`;
}

// Glosario chiquito debajo de una tabla: "AB = Turnos al bat · H = Hits ...".
// Solo incluye las columnas que traen `full` definido.
export function renderGlossary(container, columns) {
  const withFull = columns.filter((c) => c.full);
  if (withFull.length === 0) return;
  const p = document.createElement("p");
  p.className = "glossary";
  p.innerHTML = withFull.map((c) => `<strong>${c.label}</strong> = ${c.full}`).join(" &nbsp;·&nbsp; ");
  container.appendChild(p);
}

// Título de página estilo lyon.gg: "RESUMEN DE **TEMPORADA** ///" — la
// última palabra en rojo y tres diagonales de remate. Con una sola palabra
// va completa en blanco. La palabra en rojo es solo presentación: el texto
// del título sigue siendo el mismo (lectores de pantalla, etc.).
export function heading(container, text, subtitle) {
  const h2 = document.createElement("h2");
  h2.className = "page-title";
  const words = String(text).trim().split(/\s+/);
  const last = words.length > 1 ? words.pop() : null;
  h2.innerHTML = `${escapeHtml(words.join(" "))}${last ? ` <span class="page-title-accent">${escapeHtml(last)}</span>` : ""} <i class="page-title-slashes" aria-hidden="true">///</i>`;
  container.appendChild(h2);
  if (subtitle) {
    const p = document.createElement("p");
    p.className = "subtitle";
    p.textContent = subtitle;
    container.appendChild(p);
  }
}

// Link de canción de entrada: solo canciones de Spotify
// (open.spotify.com/track/ID, con o sin /intl-es/ y ?si=...), que es lo
// que sabe tocar el minireproductor (js/miniplayer.js).
export function isSpotifyTrackUrl(raw) {
  try {
    const u = new URL(String(raw).trim());
    return (
      u.protocol === "https:" &&
      u.hostname === "open.spotify.com" &&
      /^\/(?:intl-[a-z-]+\/)?track\/[A-Za-z0-9]+\/?$/.test(u.pathname)
    );
  } catch {
    return false;
  }
}

// Saca el id del video de cualquier link de YouTube: watch?v=, youtu.be/,
// shorts/, live/ o embed/. Sin id válido el juego simplemente no sale.
export function youtubeId(url) {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^(www|m)\./, "");
    let id = null;
    if (host === "youtu.be") id = u.pathname.slice(1);
    else if (host === "youtube.com" || host === "youtube-nocookie.com") {
      id = u.searchParams.get("v") ?? u.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/)?.[1] ?? null;
    }
    return id && /^[\w-]{11}$/.test(id) ? id : null;
  } catch {
    return null;
  }
}
