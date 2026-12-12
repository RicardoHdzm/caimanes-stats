// Flyers para compartir en redes (próximo juego, lineup, resultado de un
// juego, y las stats de un jugador: de la temporada o de un juego). Se dibujan en un <canvas> de 1080×1350 ("post", 4:5 de
// Instagram/Facebook, también se ve bien en WhatsApp) o 1080×1920
// ("historia", 9:16) y se abren en una ventanita con la vista previa +
// "Compartir" (menú nativo del celular, con la imagen adjunta) y
// "Descargar". Todo sale de data.js y de assets/ — no hay servidor ni nada
// externo de por medio.
//
// Los colores (fondo, texto, rojo) se eligen en la vista previa: Clásico
// (azul marino) o Moderno (negro) — ver FLYER_COLORS.
//
// Las rutas a assets/ se arman con import.meta.url (no relativas a la
// página) porque esto también lo usa lineup/index.html, que vive en una
// subcarpeta. Las fuentes (Barlow Condensed) ya las declara css/styles.css
// con @font-face; aquí solo se espera a que carguen antes de dibujar.
import { TEAM, SEASONS, CURRENT_SEASON, SPONSORS, PLAYERS, PLAYOFFS, GAMES, SCHEDULE } from "./data.js";
import { gameMvp, battingTotals, pitchingTotals, fieldingTotals } from "./stats.js";
import { ordinalTemporada } from "./ui.js";
import { getAvatarUrl } from "./avatars.js";

const W = 1080;
// H = alto del CONTENIDO (el diseño del post). En historia el lienzo mide
// 1920: el logo crece y va arriba, y el resto del contenido se recorre
// debajo (ver drawHeader y STORY_SHIFT).
const H = 1350;
const FORMAT_HEIGHT = { post: 1350, story: 1920 };
const FONT = '"Barlow Condensed", "Arial Narrow", sans-serif';
const GOLD = "#f5b942";

const asset = (path) => new URL(`../${path}`, import.meta.url).href;

// ---- colores del tema activo ----

// Paleta del flyer que se está dibujando (la pone newFlyer()).
let P = null;

function hexToRgb(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec((hex ?? "").trim());
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgba(hex, alpha) {
  const rgb = hexToRgb(hex) ?? [226, 32, 47];
  return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha})`;
}

// Colores del flyer: se ELIGEN en la vista previa (Clásico / Moderno /
// Claro, ver openFlyer). Mismos valores que los temas Eclipse, Luna y Sol de
// css/styles.css. Con el sitio en Sol la vista previa arranca en Claro (a
// petición expresa: el tema claro también aplica a las imágenes).
export const FLYER_COLORS = [
  {
    id: "clasico",
    label: "Clásico",
    bg: "#0a0e18",
    text: "#f2f3f4",
    muted: "#a3a5a4",
    accent: "#bf0f35",
    accentDark: "#7d0924",
    accentText: "#e8375c",
    // El resplandor rojo y la viñeta negra lo volvían guinda/morado: aquí
    // el resplandor es tenue y la viñeta azul marino, para que se lea el
    // azul del sitio (y el rojo quede en franjas y textos).
    glow: 0.05,
    vignette: "3, 6, 14",
  },
  {
    id: "moderno",
    label: "Moderno",
    bg: "#0d0d0d",
    // Resplandor rojo tenue, igual que en Clásico.
    glow: 0.05,
    text: "#f2f3f4",
    muted: "#8d96a0",
    accent: "#bf0f35",
    accentDark: "#7d0924",
    accentText: "#e8375c",
  },
  {
    id: "claro",
    label: "Claro",
    bg: "#eef1f6",
    text: "#0f1729",
    muted: "#586276",
    accent: "#bf0f35",
    accentDark: "#7d0924",
    accentText: "#a30c2d",
    light: true,
  },
];

function flyerPalette(colorId) {
  const c = FLYER_COLORS.find((x) => x.id === colorId) ?? FLYER_COLORS[0];
  const light = !!c.light;
  return {
    ...c,
    light,
    // Velo sutil para cajas/rayas: blanco sobre los fondos oscuros, azul
    // marino sobre el claro.
    tint: (a) => (light ? `rgba(15, 23, 41, ${a})` : `rgba(255, 255, 255, ${a})`),
    // Sombras (más suaves en claro) y el dorado para TEXTO (el claro de
    // siempre no se lee sobre blanco).
    shade: (a) => `rgba(${light ? "15, 23, 41" : "0, 0, 0"}, ${light ? a * 0.35 : a})`,
    gold: light ? "#b07a12" : GOLD,
  };
}

// ---- carga de recursos ----

function loadImage(src, { cors = false } = {}) {
  return new Promise((resolve) => {
    const img = new Image();
    // Imágenes de otro dominio (fotos subidas a Supabase Storage): sin esto
    // el canvas queda "manchado" y ya no se puede exportar la imagen.
    if (cors) img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

// Números de los flyers en Teko, la misma letra de los números del sitio
// (a petición expresa; antes Legend M54, que se quedó solo en los
// wallpapers). La declara css/styles.css; si la página no la trae (o no
// cargó), se agrega aquí desde el mismo archivo.
const NUM_FONT = '"Teko", "Barlow Condensed", "Arial Narrow", sans-serif';
async function loadNumberFont() {
  try {
    await document.fonts.load('600 40px "Teko"');
    if (document.fonts.check('600 40px "Teko"')) return;
    const face = new FontFace("Teko", `url("${asset("assets/fonts/teko-600.woff2")}")`, { weight: "400 700" });
    await face.load();
    document.fonts.add(face);
  } catch {
    // Sin la fuente se dibuja con Barlow Condensed (respaldo de NUM_FONT).
  }
}

let assetsPromise = null;
function loadAssets() {
  assetsPromise ??= (async () => {
    await Promise.all([
      ...["600 40px", "700 40px", "italic 700 40px"].map((spec) => document.fonts?.load(`${spec} ${FONT}`).catch(() => null)),
      loadNumberFont(),
    ]);
    const [logo, orgLogo, ...sponsors] = await Promise.all([
      loadImage(asset("assets/logo.png")),
      loadImage(asset("assets/logos/caimanes-team.png")),
      ...SPONSORS.map((s) => loadImage(asset(s.logo))),
    ]);
    ORG_LOGO = orgLogo;
    return { logo, sponsors: sponsors.map(sponsorVariants).filter(Boolean) };
  })();
  return assetsPromise;
}

// Escudo y patrocinadores de OTRO equipo (Caimanes FC): `brand` = { key,
// logo, sponsors: [{ logo }] }. Las fuentes y el logo de la organización
// salen de loadAssets(). Imágenes de otro dominio (Supabase) con CORS.
const brandAssets = new Map();
function loadBrandAssets(brand) {
  if (!brandAssets.has(brand.key)) {
    brandAssets.set(
      brand.key,
      (async () => {
        const base = await loadAssets();
        const load = (src) => {
          const url = asset(src);
          return loadImage(url, { cors: new URL(url).origin !== location.origin });
        };
        const [logo, ...sponsors] = await Promise.all([brand.logo ? load(brand.logo) : null, ...(brand.sponsors ?? []).map((s) => load(s.logo))]);
        return { logo: logo ?? base.logo, sponsors: sponsors.map(sponsorVariants).filter(Boolean) };
      })()
    );
  }
  return brandAssets.get(brand.key);
}

// Logo de patrocinador (negro sobre transparente, ver SPONSORS en data.js)
// → recortado a su contenido, en dos versiones: negro (tema claro) y
// blanco (temas oscuros).
function sponsorVariants(img) {
  if (!img?.naturalWidth) return null;
  const w = img.naturalWidth;
  const h = img.naturalHeight;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(img, 0, 0);
  let box = { x: 0, y: 0, w, h };
  try {
    const a = ctx.getImageData(0, 0, w, h).data;
    let minX = w, minY = h, maxX = -1, maxY = -1;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (a[(y * w + x) * 4 + 3] > 16) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    if (maxX >= minX) box = { x: minX, y: minY, w: maxX - minX + 1, h: maxY - minY + 1 };
  } catch {
    // Sin lectura de píxeles: se queda sin recortar.
  }
  const make = (color) => {
    const out = document.createElement("canvas");
    out.width = box.w;
    out.height = box.h;
    const o = out.getContext("2d");
    o.drawImage(c, box.x, box.y, box.w, box.h, 0, 0, box.w, box.h);
    o.globalCompositeOperation = "source-in";
    o.fillStyle = color;
    o.fillRect(0, 0, box.w, box.h);
    return out;
  };
  return { dark: make("#ffffff"), light: make("#111111"), ratio: box.w / box.h };
}

// ---- helpers de dibujo ----

function font(size, { weight = 700, italic = false } = {}) {
  return `${italic ? "italic " : ""}${weight} ${size}px ${FONT}`;
}

// Achica el tamaño hasta que el texto quepa en maxWidth.
function fitFont(ctx, str, maxWidth, size, opts) {
  let s = size;
  ctx.font = font(s, opts);
  while (s > 20 && ctx.measureText(str).width > maxWidth) {
    s -= 4;
    ctx.font = font(s, opts);
  }
  return s;
}

function text(ctx, str, x, y, { size, color = P.text, align = "center", maxWidth = W - 120, ...opts }) {
  fitFont(ctx, str, maxWidth, size, opts);
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(str, x, y);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function formatDate(dateStr) {
  const d = new Date(`${dateStr}T00:00:00`);
  return d.toLocaleDateString("es-MX", { weekday: "long", day: "numeric", month: "long" }).toUpperCase();
}

function formatTime(timeStr) {
  if (!timeStr) return "";
  const [h, m] = timeStr.split(":").map(Number);
  return new Date(2000, 0, 1, h, m).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
}

function playerById(id) {
  return PLAYERS.find((p) => p.id === id) ?? null;
}

// ---- fondo, encabezado y pie (iguales en todos los flyers) ----
//
// Diseño "con más estilo" (a petición expresa, primero en el resultado y
// luego en todos): piel de caimán de fondo (la de los wallpapers de
// Fanzone), encabezado con el logo a la izquierda y los datos a la derecha,
// un título grande en blanco, franjas rojas con escamas, números en la
// fuente de jersey y, abajo, el Instagram y los patrocinadores.
// En historia (1920 de alto) el logo va grande al centro con los datos
// debajo, y el resto del diseño se recorre STORY_SHIFT hacia abajo.

const INSTAGRAM = "CAIMANES.TEAM";

// Logo de la organización (assets/logos/caimanes-team.png, blanco sobre
// transparente) encima del Instagram, pintado del mismo color que ese texto
// para que también se vea en los temas claros. Se carga en loadAssets().
let ORG_LOGO = null;
const orgLogoTints = new Map();
function orgLogoTinted(color) {
  if (!ORG_LOGO?.naturalWidth) return null;
  if (!orgLogoTints.has(color)) {
    const c = document.createElement("canvas");
    c.width = ORG_LOGO.naturalWidth;
    c.height = ORG_LOGO.naturalHeight;
    const g = c.getContext("2d");
    g.drawImage(ORG_LOGO, 0, 0);
    g.globalCompositeOperation = "source-in";
    g.fillStyle = color;
    g.fillRect(0, 0, c.width, c.height);
    orgLogoTints.set(color, c);
  }
  return orgLogoTints.get(color);
}
const STORY_SHIFT = 500;
// Donde empieza el pie (logo, Instagram y patrocinadores): el contenido de
// cada imagen se acomoda arriba de esta línea.
const FOOTER_TOP = 1110;

function drawBackground(ctx, CH) {
  ctx.fillStyle = P.bg;
  ctx.fillRect(0, 0, W, CH);
  ctx.save();
  ctx.globalAlpha = P.light ? 0.12 : 0.7;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(crocSkinLayer(), (W - WALL_W) / 2, (CH - WALL_H) / 2, WALL_W, WALL_H);
  ctx.restore();

  const glow = ctx.createRadialGradient(W / 2, CH * 0.45, 60, W / 2, CH * 0.45, 820);
  glow.addColorStop(0, rgba(P.accent, P.glow ?? (P.light ? 0.1 : 0.3)));
  glow.addColorStop(1, rgba(P.accent, 0));
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, W, CH);

  const vignette = ctx.createRadialGradient(W / 2, CH / 2, 300, W / 2, CH / 2, CH * 0.8);
  vignette.addColorStop(0, P.vignette ? `rgba(${P.vignette}, 0)` : P.shade(0));
  vignette.addColorStop(1, P.vignette ? `rgba(${P.vignette}, 0.65)` : P.shade(0.65));
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, W, CH);

  const bar = ctx.createLinearGradient(0, 0, W, 0);
  bar.addColorStop(0, P.accentDark);
  bar.addColorStop(0.5, P.accent);
  bar.addColorStop(1, P.accentDark);
  ctx.fillStyle = bar;
  ctx.fillRect(0, CH - 14, W, 14);
  ctx.fillRect(0, 0, W, 8);
}

function drawLogo(ctx, logo, cx, y, size) {
  if (!logo) return;
  ctx.save();
  ctx.shadowColor = P.shade(0.55);
  ctx.shadowBlur = 30;
  ctx.drawImage(logo, cx - size / 2, y, size, size);
  ctx.restore();
}

// Logo de la organización, Instagram + sitio y la tira de patrocinadores, siempre pegados a la orilla
// de abajo del lienzo (también en historia: quita el desplazamiento).
function drawFooter(ctx, sponsors, CH) {
  ctx.setTransform(1, 0, 0, 1, 0, CH - H);
  // Logo y CAIMANES.TEAM en blanco puro (en Claro, del color del texto para
  // que se vean sobre el fondo claro).
  const signColor = P.light ? P.text : "#fff";
  const org = orgLogoTinted(signColor);
  // El contenido de cada imagen termina antes de FOOTER_TOP. Debajo: logo e
  // Instagram juntos (como una firma) y los patrocinadores centrados entre
  // la firma y la franja roja de abajo.
  if (org) {
    const h = 38;
    const w = (h * org.width) / org.height;
    ctx.drawImage(org, (W - w) / 2, FOOTER_TOP + 14, w, h);
  }
  text(ctx, INSTAGRAM, W / 2, FOOTER_TOP + 88, { size: 30, color: signColor, weight: 700 });
  if (sponsors.length === 0) return;

  // Mismo criterio que fitSponsorLogo() de la portada: peso visual
  // parejo (alto = base / proporción^0.6) en vez de altura pareja.
  const BASE = 72;
  const GAP = 48;
  let items = sponsors.map((s) => {
    const h = Math.min(BASE / s.ratio ** 0.6, BASE);
    return { c: P.light ? s.light : s.dark, w: h * s.ratio, h };
  });
  const total = items.reduce((sum, i) => sum + i.w, 0) + GAP * (items.length - 1);
  const scale = Math.min(1, (W - 140) / total);
  items = items.map((i) => ({ ...i, w: i.w * scale, h: i.h * scale }));
  let x = (W - total * scale) / 2;
  const midY = FOOTER_TOP + 160;
  ctx.globalAlpha = 0.85;
  for (const i of items) {
    ctx.drawImage(i.c, x, midY - i.h / 2, i.w, i.h);
    x += i.w + GAP * scale;
  }
  ctx.globalAlpha = 1;
}

// Lienzo del formato pedido con la paleta elegida y el fondo ya pintado.
// También espera la fuente de jersey y regresa logo + patrocinadores.
// `brand` (opcional): escudo y patrocinadores de otro equipo (ver
// loadBrandAssets).
async function newFlyer(format, color, brand = null) {
  const [{ logo, sponsors }] = await Promise.all([brand ? loadBrandAssets(brand) : loadAssets(), loadWallpaperAssets()]);
  P = flyerPalette(color);
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = FORMAT_HEIGHT[format] ?? H;
  const ctx = canvas.getContext("2d");
  drawBackground(ctx, canvas.height);
  return { canvas, ctx, story: format === "story", CH: canvas.height, logo, sponsors };
}

// Encabezado: `title` (blanco), `sub` (gris, opcional) y `league` (rojo, o
// dorado en playoffs). En historia, además, recorre el resto hacia abajo.
function drawHeader(ctx, logo, story, { title, sub, league, leagueColor = P.accentText }) {
  const lines = [
    { str: title, size: story ? 48 : 50, italic: true, color: P.text },
    sub && { str: sub, size: story ? 34 : 32, weight: 600, color: P.muted },
    league && { str: league, size: story ? 32 : 30, color: leagueColor },
  ].filter(Boolean);
  if (story) {
    drawLogo(ctx, logo, W / 2, 110, 380);
    lines.forEach((l, i) => text(ctx, l.str, W / 2, 565 + i * 48, { ...l }));
    ctx.translate(0, STORY_SHIFT);
  } else {
    drawLogo(ctx, logo, 130, 40, 170);
    lines.forEach((l, i) => text(ctx, l.str, W - 70, 98 + i * 46, { ...l, align: "right", maxWidth: 640 }));
  }
}

// Título grande en blanco con brillo rojo (VICTORIA, PRÓXIMO JUEGO…).
function bigTitle(ctx, str, y, size) {
  const s = fitFont(ctx, str, W - 120, size, { italic: true });
  ctx.font = font(s, { italic: true });
  ctx.textAlign = "center";
  ctx.save();
  // En Claro el resplandor es blanco (a petición expresa); rojo en los oscuros.
  ctx.shadowColor = P.light ? "rgba(255, 255, 255, 0.95)" : rgba(P.accent, 0.55);
  ctx.shadowBlur = 45;
  ctx.fillStyle = P.light ? P.text : "#fff";
  ctx.fillText(str, W / 2, y);
  ctx.restore();
}

// Franja roja de orilla a orilla, con las escamas encima.
function redBand(ctx, y, h) {
  const band = document.createElement("canvas");
  band.width = W;
  band.height = h;
  const bctx = band.getContext("2d");
  const grad = bctx.createLinearGradient(0, 0, W, 0);
  grad.addColorStop(0, P.accentDark);
  grad.addColorStop(0.5, P.accent);
  grad.addColorStop(1, P.accentDark);
  bctx.fillStyle = grad;
  bctx.fillRect(0, 0, W, h);
  applySkin(bctx, 0.9);
  ctx.save();
  ctx.shadowColor = P.shade(0.5);
  ctx.shadowBlur = 40;
  ctx.drawImage(band, 0, y);
  ctx.restore();
}

// Línea vertical delgada que se desvanece en las puntas.
function fadeLine(ctx, x, y1, y2) {
  const g = ctx.createLinearGradient(0, y1, 0, y2);
  g.addColorStop(0, "rgba(255, 255, 255, 0)");
  g.addColorStop(0.5, "rgba(255, 255, 255, 0.55)");
  g.addColorStop(1, "rgba(255, 255, 255, 0)");
  ctx.fillStyle = g;
  ctx.fillRect(x - 2, y1, 4, y2 - y1);
}

// Teko se ve ~30% más chica que la fuente de jersey al mismo tamaño: los
// tamaños de abajo se pensaron para aquella, así que aquí se escalan.
function jerseyFont(size) {
  return `600 ${Math.round(size * 1.3)}px ${NUM_FONT}`;
}

// Texto en la fuente de jersey, achicado hasta caber en maxWidth.
function jerseyText(ctx, str, x, y, { size, maxWidth = W - 120, color = "#fff", align = "center", shadow = true }) {
  let s = size;
  ctx.font = jerseyFont(s);
  while (s > 30 && ctx.measureText(str).width > maxWidth) {
    s -= 4;
    ctx.font = jerseyFont(s);
  }
  ctx.save();
  if (shadow) {
    ctx.shadowColor = P.shade(0.45);
    ctx.shadowBlur = 20;
    ctx.shadowOffsetX = 8;
    ctx.shadowOffsetY = 10;
  }
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = "alphabetic";
  ctx.fillText(str, x, y);
  ctx.restore();
}

// ---- temporada, liga y número de juego ----

function seasonLeague(season = CURRENT_SEASON) {
  return (SEASONS[season - 1]?.league ?? TEAM.league).toUpperCase();
}

function seasonTitle(season = CURRENT_SEASON) {
  return `${ordinalTemporada(season).toUpperCase()} TEMPORADA`;
}

const byDate = (a, b) => a.date.localeCompare(b.date) || (a.time ?? "").localeCompare(b.time ?? "");

// Número del juego dentro de la temporada regular (por fecha); 0 si no está.
function regularGameNo(game) {
  const regular = GAMES.filter((g) => g.season === game.season && !g.playoff).sort(byDate);
  return regular.findIndex((g) => g.id === game.id) + 1;
}

// Número que le toca a un juego del calendario (SCHEDULE): los ya jugados
// de la temporada actual + su lugar entre los que faltan.
function scheduledGameNo(entry) {
  const played = GAMES.filter((g) => g.season === CURRENT_SEASON && !g.playoff).length;
  const idx = [...SCHEDULE].sort(byDate).findIndex((s) => s === entry || (s.date === entry.date && s.opponent === entry.opponent));
  return played + Math.max(0, idx) + 1;
}

// Encabezado de un juego ya jugado: "JUEGO 2 · 9NA TEMPORADA" + fecha + liga;
// en playoffs, "PLAYOFFS · 8VA TEMPORADA" + fecha + la ronda en dorado.
function gameHeader(game, playoffRound) {
  const no = regularGameNo(game);
  const season = game.season ? ` · ${seasonTitle(game.season)}` : "";
  return {
    title: playoffRound ? `PLAYOFFS${season}` : no ? `JUEGO ${no}${season}` : `RESULTADO${season}`,
    sub: `${formatDate(game.date)}${game.time ? ` · ${formatTime(game.time)}` : ""}`,
    league: playoffRound ? playoffRound.toUpperCase() : seasonLeague(game.season),
    leagueColor: playoffRound ? P.gold : P.accentText,
  };
}

// ---- próximo juego ----

// `game`: una entrada de SCHEDULE ({ date, time, opponent }).
export async function nextGameFlyer(game, format = "post", color) {
  const { canvas, ctx, story, CH, logo, sponsors } = await newFlyer(format, color);
  drawHeader(ctx, logo, story, {
    title: `JUEGO ${scheduledGameNo(game)} · ${seasonTitle()}`,
    league: seasonLeague(),
  });

  // El mismo día del juego dice "HOY" (a petición expresa).
  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  bigTitle(ctx, game.date === today ? "HOY" : "PRÓXIMO JUEGO", 395, 180);

  // Franja con los dos equipos y "VS" al centro.
  redBand(ctx, 443, 270);
  text(ctx, "CAIMANES", W * 0.27, 612, { size: 100, italic: true, color: "#fff", maxWidth: 400 });
  text(ctx, (game.opponent ?? "RIVAL").toUpperCase(), W * 0.73, 612, { size: 100, italic: true, color: "#fff", maxWidth: 400 });
  fadeLine(ctx, W / 2, 462, 548);
  fadeLine(ctx, W / 2, 610, 696);
  text(ctx, "VS", W / 2, 598, { size: 52, italic: true, color: "#fff" });

  // Día y hora, grandes.
  text(ctx, formatDate(game.date), W / 2, 850, { size: 78, italic: true, maxWidth: W - 140 });
  if (game.time) jerseyText(ctx, formatTime(game.time), W / 2, 1040, { size: 140, color: P.accentText, shadow: false, maxWidth: W - 200 });

  drawFooter(ctx, sponsors, CH);
  return canvas;
}

// ---- lineup ----

// `order`: filas del orden al bat ({ name, position, slotDisplay }) — la
// última puede ser el pitcher (slot "P"). `game` (opcional): próximo juego
// de SCHEDULE, para el número de juego y el "vs Rival · fecha".
export async function lineupFlyer(order, game = null, format = "post", color) {
  const { canvas, ctx, story, CH, logo, sponsors } = await newFlyer(format, color);
  drawHeader(ctx, logo, story, {
    title: game ? `JUEGO ${scheduledGameNo(game)} · ${seasonTitle()}` : seasonTitle(),
    sub: game
      ? `VS ${(game.opponent ?? "").toUpperCase()} · ${formatDate(game.date)}${game.time ? ` · ${formatTime(game.time)}` : ""}`
      : null,
    league: seasonLeague(),
  });

  bigTitle(ctx, "LINEUP", 345, 170);

  const top = 385;
  const bottom = 1090;
  const rowH = Math.min(76, (bottom - top) / Math.max(order.length, 1));
  const left = 90;
  const right = W - 90;
  order.forEach((row, i) => {
    const y = top + i * rowH;
    const mid = y + rowH / 2;
    // Renglón: caja tenue con una raya roja a la izquierda.
    roundRect(ctx, left, y + 4, right - left, rowH - 8, 12);
    ctx.fillStyle = P.tint(i % 2 === 0 ? 0.07 : 0.04);
    ctx.fill();
    ctx.fillStyle = P.accent;
    ctx.fillRect(left, y + 4, 8, rowH - 8);

    // Turno (o "P" para el pitcher que no batea), en la fuente de jersey.
    const slot = row.slotDisplay ?? String(i + 1);
    jerseyText(ctx, slot, left + 62, mid + rowH * 0.24, { size: Math.round(rowH * 0.66), color: P.accentText, shadow: false, maxWidth: 80 });

    // Nombre.
    const name = (row.name ?? "").toUpperCase();
    text(ctx, name, left + 120, mid + rowH * 0.2, { size: Math.min(46, Math.round(rowH * 0.6)), italic: true, align: "left", maxWidth: right - left - 260 });

    // Posición: badge con contorno blanco.
    const pos = row.position ?? "";
    if (pos) {
      const bw = 86;
      const bh = Math.min(44, rowH - 22);
      const bx = right - 24 - bw;
      roundRect(ctx, bx, mid - bh / 2, bw, bh, 10);
      ctx.fillStyle = P.tint(0.1);
      ctx.fill();
      ctx.strokeStyle = P.text;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = P.text;
      ctx.font = font(30);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(pos, bx + bw / 2, mid + 1);
      ctx.textBaseline = "alphabetic";
    }
  });

  drawFooter(ctx, sponsors, CH);
  return canvas;
}

// ---- resultado de un juego ----

// Foto (o iniciales) como en el perfil del sitio (a petición expresa; antes
// en paralelogramo): rectángulo con esquinas redondeadas, marco de color y
// un brillo del mismo color. Ocupa de `x` a `x + w + skew` (el ancho de
// antes, para no mover lo que va alrededor).
function drawSkewedPhoto(ctx, img, name, x, y, w, h, skew, border) {
  const bw = w + skew;
  const radius = Math.round(Math.min(bw, h) * 0.08);
  const path = () => roundRect(ctx, x, y, bw, h, radius);
  ctx.save();
  ctx.shadowColor = rgba(border, 0.45);
  ctx.shadowBlur = 36;
  path();
  ctx.fillStyle = border;
  ctx.fill();
  ctx.restore();
  ctx.save();
  path();
  ctx.clip();
  if (img) {
    const scale = Math.max(bw / img.naturalWidth, h / img.naturalHeight);
    const dw = img.naturalWidth * scale;
    const dh = img.naturalHeight * scale;
    ctx.drawImage(img, x + (bw - dw) / 2, y + (h - dh) / 2, dw, dh);
  } else {
    ctx.fillStyle = P.tint(0.12);
    ctx.fillRect(x, y, bw, h);
    const initials = (name ?? "")
      .split(" ")
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0].toUpperCase())
      .join("");
    ctx.fillStyle = P.text;
    ctx.font = font(h * 0.4);
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(initials, x + bw / 2, y + h / 2);
    ctx.textBaseline = "alphabetic";
  }
  ctx.restore();
  path();
  ctx.strokeStyle = border;
  ctx.lineWidth = 6;
  ctx.stroke();
}

// Nombre en dos renglones: todo menos el apellido en blanco, el apellido en
// rojo ("AXEL / MEDINA", "LUIS FERNANDO / LUGO").
function twoToneName(ctx, fullName, x, y1, y2, size, maxWidth) {
  const words = (fullName ?? "").toUpperCase().split(" ").filter(Boolean);
  const last = words.length > 1 ? words.pop() : "";
  text(ctx, words.join(" "), x, y1, { size, italic: true, align: "left", maxWidth });
  if (last) text(ctx, last, x, y2, { size, italic: true, align: "left", maxWidth, color: P.accentText });
}

// Las 4 stats más importantes del MVP en ese juego, como fichas. Bateo:
// siempre H-AB; luego HR si pegó, y lo demás que sí hizo (bateo y outs a la
// defensiva), de mayor a menor (a igual número, en el orden de la lista). Si
// pitcheó: entradas y ponches primero, y el bateo después.
function mvpTiles(game, playerId) {
  const tiles = [];
  const p = pitchingTotals([game]).find((r) => r.playerId === playerId && r.outs > 0);
  if (p) {
    tiles.push({ value: p.IP, label: "ENTRADAS" }, { value: p.SO, label: "PONCHES" });
  }
  const b = battingTotals([game]).find((r) => r.playerId === playerId);
  const fld = fieldingTotals([game]).find((r) => r.playerId === playerId);
  const rest = [];
  if (b) {
    tiles.push({ value: `${b.H}-${b.AB}`, label: "H-AB" });
    if (b.HR) tiles.push({ value: b.HR, label: "HR" });
    rest.push(
      { value: b.RBI, label: "IMPULSADAS" },
      { value: b.R, label: "CARRERAS" },
      { value: b.SB, label: "ROBADAS" },
      { value: b["3B"], label: "TRIPLES" },
      { value: b["2B"], label: "DOBLES" },
      { value: b.BB, label: "BASES X BOLA" }
    );
  } else if (p) {
    tiles.push({ value: p.H, label: "HITS" }, { value: p.R, label: "CARRERAS" });
  }
  if (fld) rest.push({ value: fld.PO, label: "OUTS" });
  const best = rest.filter((t) => t.value > 0).sort((x, y) => y.value - x.value);
  tiles.push(...best);
  return tiles.slice(0, 4);
}

// Fichas chicas en una fila (las del MVP, a la derecha de su foto): mismo
// estilo que statTiles, más bajitas. Siempre del ancho de 4, alineadas a la
// izquierda.
function miniTiles(ctx, tiles, x0, top, width) {
  const gap = 12;
  const h = 84;
  const tw = (width - gap * 3) / 4;
  tiles.forEach((t, i) => {
    const x = x0 + i * (tw + gap);
    roundRect(ctx, x, top, tw, h, 14);
    ctx.fillStyle = P.tint(0.07);
    ctx.fill();
    ctx.strokeStyle = P.tint(0.12);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = P.accent;
    ctx.fillRect(x + 14, top, tw - 28, 4);
    text(ctx, String(t.value), x + tw / 2, top + 52, { size: 48, italic: true, maxWidth: tw - 16 });
    text(ctx, t.label, x + tw / 2, top + h - 10, { size: 19, color: P.muted, weight: 600, maxWidth: tw - 12 });
  });
}

// Un lado del marcador: nombre del equipo arriba y las carreras en grande
// (Teko). Ganador en blanco; perdedor en blanco apagado.
function scoreSide(ctx, name, score, cx, solid) {
  text(ctx, name, cx, 502, { size: 44, color: "#fff", maxWidth: 400 });
  if (solid) {
    jerseyText(ctx, String(score), cx, 692, { size: 210 });
    return;
  }
  // El que pierde: relleno sólido pero apagado (blanco translúcido sobre la
  // franja roja; a petición expresa, antes solo en contorno).
  jerseyText(ctx, String(score), cx, 692, { size: 210, color: "rgba(255, 255, 255, 0.42)", shadow: false });
}

// `game`: un juego de GAMES/PLAYOFFS. `playoffRound` (opcional): nombre de
// la ronda si es de playoffs. VICTORIA/DERROTA en blanco (a petición
// expresa: sin verde y sin eco), el marcador sobre la franja roja con una
// línea delgada de separador, y el MVP con foto grande — en derrota no hay
// MVP y van los números del equipo.
export async function resultFlyer(game, playoffRound = null, format = "post", color) {
  const mvpId = gameMvp(game); // derrota = sin MVP (ver gameMvp en js/stats.js)
  const mvp = mvpId ? playerById(mvpId) : null;
  const mvpPhoto = mvpId ? await loadPlayerPhoto(mvpId) : null;
  const { canvas, ctx, story, CH, logo, sponsors } = await newFlyer(format, color);
  drawHeader(ctx, logo, story, gameHeader(game, playoffRound));

  const us = game.scoreUs;
  const them = game.scoreThem;
  bigTitle(ctx, us > them ? "VICTORIA" : us < them ? "DERROTA" : "EMPATE", 395, 210);

  redBand(ctx, 443, 270);
  fadeLine(ctx, W / 2, 468, 690);
  scoreSide(ctx, "CAIMANES", us, W * 0.27, us >= them);
  scoreSide(ctx, (game.opponent ?? "Rival").toUpperCase(), them, W * 0.73, them >= us);

  if (mvpId) {
    drawSkewedPhoto(ctx, mvpPhoto, mvp?.name, 110, 782, 260, 280, 32, GOLD);
    const tx = 440;
    const maxW = W - tx - 70;
    const tiles = mvpTiles(game, mvpId);
    if (tiles.length) {
      text(ctx, "★ MVP DEL JUEGO", tx, 818, { size: 36, color: P.gold, align: "left", maxWidth: maxW });
      twoToneName(ctx, mvp?.name ?? mvpId, tx, 892, 964, 78, maxW);
      miniTiles(ctx, tiles, tx, 984, maxW);
    } else {
      text(ctx, "★ MVP DEL JUEGO", tx, 834, { size: 40, color: P.gold, align: "left", maxWidth: maxW });
      twoToneName(ctx, mvp?.name ?? mvpId, tx, 920, 1002, 92, maxW);
    }
  } else {
    const rows = battingTotals([game]);
    const sum = (k) => rows.reduce((acc, r) => acc + (r[k] ?? 0), 0);
    statTiles(
      ctx,
      "EL EQUIPO",
      [
        { value: sum("H"), label: "HITS" },
        { value: sum("HR"), label: "HR" },
        { value: sum("RBI"), label: "IMPULSADAS" },
        { value: sum("SB"), label: "ROBADAS" },
      ],
      Math.round(713 + (FOOTER_TOP - 10 - 713 - SECTION_LABEL - TILE_H) / 2 + SECTION_LABEL)
    );
  }

  drawFooter(ctx, sponsors, CH);
  return canvas;
}

// ---- Stats de un jugador (perfil, ver js/views/jugador.js) ----
//
// Mismo esqueleto en los dos: foto grande a la izquierda con número y
// nombre, una franja roja (resultado del juego o juegos jugados) y hasta dos
// bloques de "fichas" (valor grande + etiqueta) — bateo arriba y pitcheo o
// fildeo abajo. En la imagen POR JUEGO los errores no se muestran (a
// petición expresa); en la de la temporada sí.

const TILE_TOP = 690;
const TILE_H = 104;
const TILE_GAP = 18;

// `mvp`: fue el MVP del juego (imagen por juego): foto con borde dorado y
// sello "★ MVP DEL JUEGO" sobre la orilla de abajo de la foto.
function playerHero(ctx, player, photo, bandText, { mvp = false } = {}) {
  drawSkewedPhoto(ctx, photo, player.name, 90, 232, 240, 270, 30, mvp ? GOLD : P.accent);
  if (mvp) {
    const cx = 90 + (240 + 30) / 2;
    const label = "★ MVP DEL JUEGO";
    ctx.font = font(30, { italic: true });
    const pw = Math.min(ctx.measureText(label).width + 44, 320);
    roundRect(ctx, cx - pw / 2, 474, pw, 52, 26);
    ctx.fillStyle = "#0a0e18";
    ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 3;
    ctx.stroke();
    text(ctx, label, cx, 511, { size: 30, italic: true, color: GOLD, maxWidth: pw - 24 });
  }
  const tx = 410;
  const maxW = W - tx - 70;
  // El 0 en data.js es "todavía sin número", no se pinta.
  // Sin "#": la fuente de jersey no lo trae.
  if (player.number) jerseyText(ctx, String(player.number), tx, 318, { size: 92, color: P.accentText, align: "left", maxWidth: maxW });
  twoToneName(ctx, player.name, tx, player.number ? 405 : 360, player.number ? 487 : 450, 84, maxW);
  redBand(ctx, 540, 90);
  text(ctx, bandText, W / 2, 601, { size: 46, italic: true, color: "#fff", maxWidth: W - 120 });
}

// `tiles`: [{ value, label }]. `cols` por fila (4 por default); si la última
// fila queda incompleta, se centra. Regresa dónde terminó.
function statTiles(ctx, label, tiles, top, cols = Math.min(4, tiles.length)) {
  const left = 90;
  const width = W - left * 2;
  const tw = (width - TILE_GAP * (cols - 1)) / cols;
  const lastRowStart = Math.floor((tiles.length - 1) / cols) * cols;
  const lastRowShift = ((cols - (tiles.length - lastRowStart)) * (tw + TILE_GAP)) / 2;
  text(ctx, label, left, top - 18, { size: 34, color: P.accentText, align: "left" });
  tiles.forEach((t, i) => {
    const x = left + (i % cols) * (tw + TILE_GAP) + (i >= lastRowStart ? lastRowShift : 0);
    const y = top + Math.floor(i / cols) * (TILE_H + TILE_GAP);
    roundRect(ctx, x, y, tw, TILE_H, 18);
    ctx.fillStyle = P.tint(0.07);
    ctx.fill();
    ctx.strokeStyle = P.tint(0.12);
    ctx.lineWidth = 2;
    ctx.stroke();
    // Raya roja arriba de cada ficha.
    ctx.fillStyle = P.accent;
    ctx.fillRect(x + 18, y, tw - 36, 4);
    text(ctx, String(t.value), x + tw / 2, y + 64, { size: 64, italic: true, maxWidth: tw - 24 });
    text(ctx, t.label, x + tw / 2, y + TILE_H - 14, { size: 24, color: P.muted, weight: 600, maxWidth: tw - 20 });
  });
  const rows = Math.ceil(tiles.length / cols);
  return top + rows * (TILE_H + TILE_GAP) - TILE_GAP;
}

// Alto de un bloque de fichas (sin su etiqueta).
function tilesHeight(count, cols = Math.min(4, count)) {
  const rows = Math.ceil(count / cols);
  return rows * (TILE_H + TILE_GAP) - TILE_GAP;
}

// Hasta dos bloques, uno debajo del otro, centrados entre `from` y el pie
// (con pocas fichas ya no queda el hueco abajo). TILE_TOP es lo más arriba
// que pueden empezar.
const SECTION_LABEL = 46; // etiqueta (BATEO…) arriba del primer bloque
const SECTION_GAP = 70; // del fin de un bloque al siguiente (con su etiqueta)
function statSections(ctx, sections, from = 640) {
  const list = sections.slice(0, 2);
  if (!list.length) return;
  const total = SECTION_LABEL + list.reduce((sum, s) => sum + tilesHeight(s.tiles.length, s.cols), 0) + SECTION_GAP * (list.length - 1);
  let top = Math.max(TILE_TOP, from + (FOOTER_TOP - 10 - from - total) / 2 + SECTION_LABEL);
  for (const s of list) {
    top = statTiles(ctx, s.label, s.tiles, top, s.cols) + SECTION_GAP;
  }
}

const DECISION_LABEL = { W: "VICTORIA", L: "DERROTA", SV: "SALVAMENTO" };

// `stats`: { player, seasonLabel ("9na Temporada"), gamesPlayed, batting,
// pitching, fielding } — las filas de battingTotals/pitchingTotals/
// fieldingTotals (js/stats.js) del jugador, o null si no tiene.
export async function playerStatsFlyer(stats, format = "post", color) {
  const { player, batting, pitching, fielding } = stats;
  const photo = await loadPlayerPhoto(player.id);
  const { canvas, ctx, story, CH, logo, sponsors } = await newFlyer(format, color);
  drawHeader(ctx, logo, story, { title: "ESTADÍSTICAS", sub: stats.seasonLabel.toUpperCase(), league: seasonLeague() });

  const g = stats.gamesPlayed;
  playerHero(ctx, player, photo, `${g} ${g === 1 ? "JUEGO JUGADO" : "JUEGOS JUGADOS"}`);

  const sections = [];
  if (batting) {
    sections.push({
      label: "BATEO",
      tiles: [
        { value: batting.AVG, label: "AVG" },
        { value: batting.OPS, label: "OPS" },
        { value: batting.H, label: "HITS" },
        { value: batting.HR, label: "HR" },
        { value: batting.RBI, label: "IMPULSADAS" },
        { value: batting.R, label: "CARRERAS" },
        { value: batting.BB, label: "BASES X BOLA" },
        { value: batting.SB, label: "ROBADAS" },
      ],
    });
  }
  if (pitching) {
    sections.push({
      label: "PITCHEO",
      tiles: [
        { value: pitching.IP, label: "ENTRADAS" },
        { value: pitching.SO, label: "PONCHES" },
        { value: `${pitching.W}-${pitching.L}`, label: "RÉCORD" },
        { value: pitching.WHIP, label: "WHIP" },
      ],
    });
  }
  if (fielding) {
    sections.push({
      label: "FILDEO",
      tiles: [
        { value: fielding.FPCT, label: "FPCT" },
        { value: fielding.PO, label: "OUTS (PO)" },
        { value: fielding.A, label: "ASISTENCIAS" },
        { value: fielding.E, label: "ERRORES" },
      ],
    });
  }
  statSections(ctx, sections);

  drawFooter(ctx, sponsors, CH);
  return canvas;
}

// `game`: un juego de GAMES o de PLAYOFFS (con `playoff`), `player`: el
// jugador. Su línea sale de los mismos totales de js/stats.js aplicados a
// ese único juego (así dos salidas del mismo pitcher se suman bien).
// `mvp`: el jugador fue el MVP de ese juego (oficial o votado, lo decide
// js/views/jugador.js).
export async function playerGameFlyer(player, game, format = "post", color, { mvp = false } = {}) {
  const photo = await loadPlayerPhoto(player.id);
  const { canvas, ctx, story, CH, logo, sponsors } = await newFlyer(format, color);
  const round = game.playoff
    ? PLAYOFFS.find((e) => e.season === game.season)?.rounds.find((r) => r.games?.some((g) => g.id === game.id))
    : null;
  drawHeader(ctx, logo, story, gameHeader(game, round?.name ?? null));

  const us = game.scoreUs;
  const them = game.scoreThem;
  const result = us > them ? "VICTORIA" : us < them ? "DERROTA" : "EMPATE";
  playerHero(ctx, player, photo, `${result} ${us}-${them} VS ${(game.opponent ?? "Rival").toUpperCase()}`, { mvp });

  const batting = battingTotals([game]).find((r) => r.playerId === player.id);
  const pitching = pitchingTotals([game]).find((r) => r.playerId === player.id && r.outs + r.H + r.R + r.BB + r.SO > 0);
  const fielding = fieldingTotals([game]).find((r) => r.playerId === player.id);
  const sections = [];
  if (batting) {
    sections.push({
      label: "BATEO",
      // 9 fichas: de 5 en 5 para que quepan en dos filas (con pitcheo abajo
      // no hay espacio para una tercera).
      cols: 5,
      tiles: [
        { value: batting.AVG, label: "AVG" },
        { value: `${batting.H}-${batting.AB}`, label: "H-AB" },
        { value: batting["2B"], label: "DOBLES" },
        { value: batting["3B"], label: "TRIPLES" },
        { value: batting.HR, label: "HR" },
        { value: batting.RBI, label: "IMPULSADAS" },
        { value: batting.R, label: "CARRERAS" },
        { value: batting.BB, label: "BASES X BOLA" },
        { value: batting.SB, label: "ROBADAS" },
      ],
    });
  }
  if (pitching) {
    const lines = (game.pitching ?? []).filter((l) => l.playerId === player.id);
    const decision = lines.map((l) => DECISION_LABEL[l.decision]).find(Boolean);
    sections.push({
      label: `PITCHEO${decision ? ` · ${decision}` : ""}`,
      tiles: [
        { value: pitching.IP, label: "ENTRADAS" },
        { value: pitching.H, label: "HITS" },
        { value: pitching.R, label: "CARRERAS" },
        { value: pitching.SO, label: "PONCHES" },
      ],
    });
  }
  if (fielding) {
    sections.push({
      label: "FILDEO",
      tiles: [
        { value: fielding.PO, label: "OUTS (PO)" },
        { value: fielding.A, label: "ASISTENCIAS" },
      ],
    });
  }
  statSections(ctx, sections);

  drawFooter(ctx, sponsors, CH);
  return canvas;
}

// ---- Líderes de la temporada (Resumen, ver js/views/resumen.js) ----

// Foto del jugador: la que subió él mismo (Supabase Storage, la misma de
// todo el sitio); null si no tiene.
async function loadPlayerPhoto(playerId) {
  const uploaded = (await getAvatarUrl(playerId).catch(() => null)) ?? PLAYERS.find((p) => p.id === playerId)?.avatar;
  if (uploaded) {
    // "cors=1": que no reuse la copia que el navegador ya bajó para un <img>
    // normal (sin permiso de CORS), que mancharía el canvas.
    const img = await loadImage(`${uploaded}${uploaded.includes("?") ? "&" : "?"}cors=1`, { cors: true });
    if (img) return img;
  }
  return null;
}

// `data`: { seasonLabel ("9na Temporada"), leaders: [{ label, value,
// playerId, name }] } — el #1 de cada categoría, máximo 6 (dos columnas de
// tres).
export async function leadersFlyer(data, format = "post", color) {
  const leaders = data.leaders.slice(0, 6);
  const photos = await Promise.all(leaders.map((l) => loadPlayerPhoto(l.playerId)));
  const { canvas, ctx, story, CH, logo, sponsors } = await newFlyer(format, color);
  drawHeader(ctx, logo, story, { title: data.seasonLabel.toUpperCase(), league: seasonLeague() });

  bigTitle(ctx, "LÍDERES", 345, 170);

  const left = 90;
  const gap = 22;
  const cols = 2;
  const tw = (W - left * 2 - gap) / cols;
  const th = 214;
  const top = 395;
  leaders.forEach((l, i) => {
    const x = left + (i % cols) * (tw + gap);
    const y = top + Math.floor(i / cols) * (th + gap);
    roundRect(ctx, x, y, tw, th, 22);
    ctx.fillStyle = P.tint(0.07);
    ctx.fill();
    ctx.strokeStyle = P.tint(0.12);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = P.accent;
    ctx.fillRect(x + 22, y, tw - 44, 4);

    const pw = 140;
    const ph = 168;
    drawSkewedPhoto(ctx, photos[i], l.name, x + 22, y + (th - ph) / 2, pw, ph, 18, P.accent);
    const tx = x + 22 + pw + 18 + 28;
    const maxW = x + tw - 20 - tx;
    text(ctx, l.label, tx, y + 58, { size: 30, color: P.accentText, align: "left", maxWidth: maxW });
    text(ctx, String(l.value), tx, y + 140, { size: 80, italic: true, align: "left", maxWidth: maxW });
    text(ctx, (l.name ?? "").toUpperCase(), tx, y + 184, { size: 30, weight: 600, color: P.muted, align: "left", maxWidth: maxW });
  });

  drawFooter(ctx, sponsors, CH);
  return canvas;
}

// ---- Power Ranking (ver js/views/powerranking.js) ----

const PODIUM_COLORS = { 1: GOLD, 2: "#c0c6cf", 3: "#cd7f4a" };

// `data`: { seasonLabel ("9na Temporada"), gamesCount, early, rows: [{ rank,
// move (null = nuevo), playerId, name, score, line }] } — se pintan los
// primeros 10 (antes 5; a petición expresa).
export async function powerRankingFlyer(data, format = "post", color) {
  const rows = data.rows.slice(0, 10);
  const photos = await Promise.all(rows.map((r) => loadPlayerPhoto(r.playerId)));
  const { canvas, ctx, story, CH, logo, sponsors } = await newFlyer(format, color);
  drawHeader(ctx, logo, story, {
    title: data.seasonLabel.toUpperCase(),
    sub: `DESPUÉS DE ${data.gamesCount} ${data.gamesCount === 1 ? "JUEGO" : "JUEGOS"}${data.early ? " · TEMPORADA TEMPRANA" : ""}`,
    league: seasonLeague(),
  });

  bigTitle(ctx, "POWER RANKING", 345, 160);

  const left = 90;
  const right = W - 90;
  const rowH = 62;
  const gap = 9;
  const top = 392;
  rows.forEach((r, i) => {
    const y = top + i * (rowH + gap);
    const mid = y + rowH / 2;
    roundRect(ctx, left, y, right - left, rowH, 12);
    ctx.fillStyle = P.tint(0.07);
    ctx.fill();
    ctx.strokeStyle = P.tint(0.12);
    ctx.lineWidth = 2;
    ctx.stroke();
    const podium = PODIUM_COLORS[r.rank];
    if (podium) {
      ctx.save();
      roundRect(ctx, left, y, right - left, rowH, 12);
      ctx.clip();
      ctx.fillStyle = podium;
      ctx.fillRect(left, y, 7, rowH);
      ctx.restore();
    }

    // Lugar (Teko) y, a su lado, el movimiento.
    jerseyText(ctx, String(r.rank), left + 46, mid + 17, { size: 40, color: r.rank === 1 ? P.gold : P.text, shadow: false, maxWidth: 70 });
    const move =
      r.move == null
        ? { t: "NUEVO", c: P.gold }
        : r.move > 0
          ? { t: `▲${r.move}`, c: "#3fb56f" }
          : r.move < 0
            ? { t: `▼${-r.move}`, c: P.accentText }
            : { t: "=", c: P.muted };
    text(ctx, move.t, left + 112, mid + 8, { size: 22, color: move.c, maxWidth: 76 });

    // Foto, nombre y su último juego.
    drawSkewedPhoto(ctx, photos[i], r.name, left + 156, y + 6, 44, 50, 0, P.accent);
    const tx = left + 222;
    const maxW = right - 120 - tx;
    text(ctx, (r.name ?? "").toUpperCase(), tx, mid + 1, { size: 30, italic: true, align: "left", maxWidth: maxW });
    if (r.line) text(ctx, r.line.toUpperCase(), tx, mid + 23, { size: 17, weight: 600, color: P.muted, align: "left", maxWidth: maxW });

    // Puntos.
    jerseyText(ctx, String(r.score), right - 24, mid + 16, { size: 42, color: P.text, align: "right", shadow: false, maxWidth: 100 });
  });

  drawFooter(ctx, sponsors, CH);
  return canvas;
}

// ---- Tabla de posiciones (Standing del sóftbol y Tabla de FC) ----

// Columnas del sóftbol (js/views/standing.js); FC manda las suyas. `strong`:
// la columna que decide (en blanco y negritas); `diff`: con signo y en
// verde/rojo.
const SOFTBOL_STANDING_COLS = [
  { key: "JJ" },
  { key: "JG", strong: true },
  { key: "JE" },
  { key: "JP" },
  { key: "CF" },
  { key: "CC" },
  { key: "DIF", diff: true },
];

// `data`: { dateLabel ("al 9 de diciembre"), teams (ya en orden, con pos y
// `us`), columns?, title?, league?, brand? (FC: ver loadBrandAssets) }.
// Cada renglón: lugar, equipo y los números; el nuestro resaltado en rojo.
// El alto de los renglones se ajusta a cuántos equipos haya.
export async function standingsFlyer(data, format = "post", color) {
  const { canvas, ctx, story, CH, logo, sponsors } = await newFlyer(format, color, data.brand ?? null);
  drawHeader(ctx, logo, story, {
    title: data.title ?? seasonTitle(),
    sub: data.dateLabel?.toUpperCase(),
    league: data.league ?? seasonLeague(),
  });

  bigTitle(ctx, "STANDING", 345, 170);

  const teams = data.teams.slice(0, 20);
  const cols = data.columns ?? SOFTBOL_STANDING_COLS;
  const left = 80;
  const right = W - 80;
  const colW = cols.length > 7 ? 62 : 70;
  const colX = (i) => right - 20 - (cols.length - 1 - i) * colW - colW / 2;
  const nameX = left + 96;
  const nameMax = colX(0) - colW / 2 - 16 - nameX;

  // Con pocos equipos (renglones al máximo) la tabla se centra en el
  // espacio entre el título y el pie, en vez de dejar el hueco abajo.
  const gap = 5;
  const bottom = FOOTER_TOP - 20;
  const rowH = Math.min(58, (bottom - 428) / Math.max(teams.length, 1));
  const shift = Math.max(0, (bottom - 428 - rowH * teams.length) / 2);
  const top = 428 + shift;

  // Encabezado de las columnas.
  const headY = 412 + shift;
  text(ctx, "EQUIPO", nameX, headY, { size: 22, color: P.muted, weight: 700, align: "left" });
  cols.forEach((c, i) => text(ctx, c.label ?? c.key, colX(i), headY, { size: 22, color: c.strong ? P.text : P.muted, weight: 700 }));

  const size = Math.min(30, Math.round(rowH * 0.6));
  teams.forEach((t, i) => {
    const y = top + i * rowH;
    const h = rowH - gap;
    const mid = y + h / 2;
    roundRect(ctx, left, y, right - left, h, 10);
    ctx.fillStyle = t.us ? rgba(P.accent, P.light ? 0.16 : 0.3) : P.tint(i % 2 === 0 ? 0.07 : 0.04);
    ctx.fill();
    if (t.us) {
      ctx.strokeStyle = P.accent;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }
    jerseyText(ctx, String(t.pos ?? i + 1), left + 48, mid + size * 0.42, { size: Math.round(size * 1.05), color: t.us ? P.accentText : P.text, shadow: false, maxWidth: 70 });
    text(ctx, (t.team ?? "").toUpperCase(), nameX, mid + size * 0.36, { size, italic: true, align: "left", maxWidth: nameMax, color: P.text });
    cols.forEach((c, j) => {
      const raw = Number(t[c.key] ?? 0);
      const v = c.diff && raw > 0 ? `+${raw}` : String(raw);
      const col = c.diff ? (raw > 0 ? "#3fb56f" : raw < 0 ? P.accentText : P.muted) : c.strong ? P.text : P.muted;
      text(ctx, v, colX(j), mid + size * 0.34, { size: Math.round(size * 0.9), weight: c.strong ? 700 : 600, color: col, maxWidth: colW - 6 });
    });
  });

  drawFooter(ctx, sponsors, CH);
  return canvas;
}

// Roster / Plantilla: número, nombre y posiciones de cada jugador, en dos
// columnas (tres si son muchos; ahí sin posiciones). `data`: { title?,
// sub?, league?, bigTitle ("ROSTER" / "PLANTILLA"), players: [{ number,
// name, positions }] (ya en orden), brand? (FC: ver loadBrandAssets) }.
export async function rosterFlyer(data, format = "post", color) {
  const { canvas, ctx, story, CH, logo, sponsors } = await newFlyer(format, color, data.brand ?? null);
  drawHeader(ctx, logo, story, {
    title: data.title ?? seasonTitle(),
    sub: data.sub?.toUpperCase(),
    league: data.league ?? seasonLeague(),
  });

  bigTitle(ctx, data.bigTitle ?? "ROSTER", 345, 170);

  const players = data.players.slice(0, 45);
  const cols = players.length > 24 ? 3 : players.length > 8 ? 2 : 1;
  const perCol = Math.ceil(players.length / cols) || 1;
  const left = 70;
  const right = W - 70;
  const colGap = 18;
  const colW = (right - left - colGap * (cols - 1)) / cols;
  const top0 = 410;
  const bottom = FOOTER_TOP - 20;
  const gap = 8;
  const rowH = Math.min(cols === 1 ? 74 : 64, (bottom - top0) / perCol);
  // Pocos jugadores: la lista se centra entre el título y el pie.
  const top = top0 + Math.max(0, (bottom - top0 - rowH * perCol) / 2);
  const size = Math.min(32, Math.round(rowH * 0.5));
  const numW = Math.round(size * 2.4);

  players.forEach((p, i) => {
    const col = Math.floor(i / perCol);
    const x = left + col * (colW + colGap);
    const y = top + (i % perCol) * rowH;
    const h = rowH - gap;
    const mid = y + h / 2;
    roundRect(ctx, x, y, colW, h, 10);
    ctx.fillStyle = P.tint(i % 2 === 0 ? 0.08 : 0.05);
    ctx.fill();
    // Número en la franja roja de la izquierda.
    roundRect(ctx, x, y, numW, h, 10);
    ctx.fillStyle = rgba(P.accent, P.light ? 0.9 : 0.85);
    ctx.fill();
    const num = p.number != null && p.number !== "" && p.number !== 0 ? String(p.number) : "–";
    jerseyText(ctx, num, x + numW / 2, mid + size * 0.45, { size: Math.round(size * 1.05), color: "#fff", shadow: false, maxWidth: numW - 10 });

    const showPos = cols < 3 && p.positions;
    const posW = showPos ? Math.min(150, colW * 0.3) : 0;
    const nameX = x + numW + 16;
    text(ctx, (p.name ?? "").toUpperCase(), nameX, mid + size * 0.36, {
      size,
      italic: true,
      align: "left",
      maxWidth: colW - numW - 32 - posW,
      color: P.text,
    });
    if (showPos) {
      text(ctx, p.positions, x + colW - 14, mid + size * 0.3, { size: Math.round(size * 0.68), weight: 700, align: "right", maxWidth: posW, color: P.muted });
    }
  });

  drawFooter(ctx, sponsors, CH);
  return canvas;
}

// ---- Caimanes FC (js/fc/share.js arma los datos) ----
//
// Mismo diseño que los del sóftbol, con el escudo y los patrocinadores de FC
// (`brand`, ver loadBrandAssets). Aquí no se leen datos de fútbol: todo
// llega ya armado en `d`. `d.header`: { title, sub?, league? }.

// Foto de un jugador de FC (la que subió, en Supabase): null si no tiene o
// no carga.
async function loadPhotoUrl(url) {
  if (!url) return null;
  const full = asset(url);
  if (new URL(full).origin === location.origin) return loadImage(full);
  return loadImage(`${full}${full.includes("?") ? "&" : "?"}cors=1`, { cors: true });
}

// `d`: { header, brand, opponent, date, time, venue? }.
export async function fcNextMatchFlyer(d, format = "post", color) {
  const { canvas, ctx, story, CH, logo, sponsors } = await newFlyer(format, color, d.brand);
  drawHeader(ctx, logo, story, d.header);

  const now = new Date();
  const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  bigTitle(ctx, d.date === today ? "HOY" : "PRÓXIMO PARTIDO", 395, 180);

  redBand(ctx, 443, 270);
  text(ctx, "CAIMANES", W * 0.27, 612, { size: 100, italic: true, color: "#fff", maxWidth: 400 });
  text(ctx, (d.opponent ?? "RIVAL").toUpperCase(), W * 0.73, 612, { size: 100, italic: true, color: "#fff", maxWidth: 400 });
  fadeLine(ctx, W / 2, 462, 548);
  fadeLine(ctx, W / 2, 610, 696);
  text(ctx, "VS", W / 2, 598, { size: 52, italic: true, color: "#fff" });

  text(ctx, formatDate(d.date), W / 2, 840, { size: 78, italic: true, maxWidth: W - 140 });
  if (d.time) jerseyText(ctx, formatTime(d.time), W / 2, d.venue ? 1000 : 1030, { size: 140, color: P.accentText, shadow: false, maxWidth: W - 200 });
  if (d.venue) text(ctx, d.venue.toUpperCase(), W / 2, 1080, { size: 38, color: P.muted, weight: 600, maxWidth: W - 160 });

  drawFooter(ctx, sponsors, CH);
  return canvas;
}

// `d`: { header, brand, goalsFor, goalsAgainst, opponent, scorers: [{ name,
// count }], mvp?: { name, photo, tiles: [{ value, label }] }, team: [{ value,
// label }] (fichas si no hay MVP) }.
export async function fcResultFlyer(d, format = "post", color) {
  const mvpPhoto = d.mvp ? await loadPhotoUrl(d.mvp.photo) : null;
  const { canvas, ctx, story, CH, logo, sponsors } = await newFlyer(format, color, d.brand);
  drawHeader(ctx, logo, story, d.header);

  const us = d.goalsFor;
  const them = d.goalsAgainst;
  bigTitle(ctx, us > them ? "VICTORIA" : us < them ? "DERROTA" : "EMPATE", 395, 210);

  redBand(ctx, 443, 270);
  fadeLine(ctx, W / 2, 468, 690);
  scoreSide(ctx, "CAIMANES", us, W * 0.27, us >= them);
  scoreSide(ctx, (d.opponent ?? "Rival").toUpperCase(), them, W * 0.73, them >= us);

  // Goleadores en una línea, debajo del marcador.
  const scorersLine = d.scorers.map((s) => `${s.name.toUpperCase()}${s.count > 1 ? ` ×${s.count}` : ""}`).join("  ·  ");

  if (d.mvp) {
    if (scorersLine) text(ctx, `⚽  ${scorersLine}`, W / 2, 768, { size: 32, color: P.muted, weight: 600, maxWidth: W - 140 });
    const top = scorersLine ? 800 : 782;
    drawSkewedPhoto(ctx, mvpPhoto, d.mvp.name, 110, top, 250, 270, 30, GOLD);
    const tx = 430;
    const maxW = W - tx - 70;
    text(ctx, "★ JUGADOR DEL PARTIDO", tx, top + 36, { size: 34, color: P.gold, align: "left", maxWidth: maxW });
    twoToneName(ctx, d.mvp.name, tx, top + 108, top + 178, 74, maxW);
    if (d.mvp.tiles.length) miniTiles(ctx, d.mvp.tiles.slice(0, 4), tx, top + 192, maxW);
  } else if (d.scorers.length) {
    statSections(ctx, [{ label: "GOLES", tiles: d.scorers.slice(0, 8).map((s) => ({ value: s.count, label: s.name.toUpperCase() })) }], 713);
  } else {
    statSections(ctx, [{ label: "EL PARTIDO", tiles: d.team }], 713);
  }

  drawFooter(ctx, sponsors, CH);
  return canvas;
}

// Alineación sobre una cancha dibujada. `d`: { header, brand, formation
// ("3-3-1"), spots: [{ x, y (0-100, el arco propio abajo), pos, name,
// number }] }.
export async function fcLineupFlyer(d, format = "post", color) {
  const { canvas, ctx, story, CH, logo, sponsors } = await newFlyer(format, color, d.brand);
  drawHeader(ctx, logo, story, d.header);
  bigTitle(ctx, "ALINEACIÓN", 330, 150);
  text(ctx, `FÚTBOL 8 · ${d.formation}`, W / 2, 380, { size: 34, color: P.accentText, weight: 700 });

  // Cancha: rectángulo, media cancha, círculo central y las dos áreas.
  const px = 170;
  const py = 405;
  const pw = W - px * 2;
  const ph = FOOTER_TOP - 22 - py;
  ctx.save();
  roundRect(ctx, px, py, pw, ph, 18);
  ctx.fillStyle = P.tint(0.05);
  ctx.fill();
  ctx.strokeStyle = rgba(P.accent, 0.85);
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = P.tint(0.22);
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(px, py + ph / 2);
  ctx.lineTo(px + pw, py + ph / 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(W / 2, py + ph / 2, 70, 0, Math.PI * 2);
  ctx.stroke();
  const areaW = pw * 0.5;
  const areaH = ph * 0.13;
  ctx.strokeRect(W / 2 - areaW / 2, py, areaW, areaH);
  ctx.strokeRect(W / 2 - areaW / 2, py + ph - areaH, areaW, areaH);
  ctx.restore();

  // Jugadores: círculo rojo con el número (o la posición) y el nombre abajo.
  const r = 44;
  for (const s of d.spots) {
    const cx = px + (pw * s.x) / 100;
    const cy = py + (ph * s.y) / 100 - 16;
    ctx.save();
    ctx.shadowColor = P.shade(0.5);
    ctx.shadowBlur = 20;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = s.name ? P.accent : P.tint(0.12);
    ctx.fill();
    ctx.restore();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = "#fff";
    ctx.lineWidth = 4;
    ctx.stroke();
    if (s.number) jerseyText(ctx, String(s.number), cx, cy + 22, { size: 48, color: "#fff", shadow: false, maxWidth: r * 1.7 });
    else text(ctx, s.pos, cx, cy + 11, { size: 30, color: "#fff", maxWidth: r * 1.7 });
    const surname = (s.name ?? "").split(" ").filter(Boolean).slice(-1)[0] ?? "";
    text(ctx, (surname || s.pos).toUpperCase(), cx, cy + r + 38, { size: 32, italic: true, maxWidth: 210 });
  }

  drawFooter(ctx, sponsors, CH);
  return canvas;
}

// Stats de un jugador (temporada). `d`: { header, brand, player: { name,
// number, photo }, bandText, sections: [{ label, tiles, cols? }] }.
export async function fcPlayerFlyer(d, format = "post", color) {
  const photo = await loadPhotoUrl(d.player.photo);
  const { canvas, ctx, story, CH, logo, sponsors } = await newFlyer(format, color, d.brand);
  drawHeader(ctx, logo, story, d.header);
  playerHero(ctx, d.player, photo, d.bandText);
  statSections(ctx, d.sections);
  drawFooter(ctx, sponsors, CH);
  return canvas;
}

// ---- Estado de pago (Admin, ver js/admin-dues.js) ----

const DUES_COLORS = { paid: "#3fb56f" };
const duesMoney = (n) => (n < 0 ? `−$${(-n).toLocaleString("es-MX")}` : `$${n.toLocaleString("es-MX")}`);

// `data`: { dateLabel, total, leagueFee, duesFee, gameCost, played, gamesInSeason, left, account ({ bank, name, clabe }), rows: [{ name,
// status (true | false | "saldo"), amount (número o null) }] } — los
// totales arriba y, abajo, cada jugador en dos columnas (de arriba hacia
// abajo) con su cantidad, del color de su estado.
export async function duesFlyer(data, format = "post", color) {
  const { canvas, ctx, story, CH, logo, sponsors } = await newFlyer(format, color);
  drawHeader(ctx, logo, story, { title: seasonTitle(), sub: data.dateLabel, league: seasonLeague() });

  bigTitle(ctx, "ESTADO DE PAGO", 296, 108);

  statTiles(
    ctx,
    "",
    [
      { value: duesMoney(data.total), label: "RECAUDADO" },
      { value: duesMoney(data.leagueFee), label: "INSCRIPCIÓN LIGA" },
      { value: `${data.played} DE ${data.gamesInSeason}`, label: "JUEGOS PAGADOS" },
      { value: duesMoney(data.left), label: "RESTANTE" },
    ],
    322,
    4
  );

  // Las dos cuotas, para que se entiendan las cuentas.
  text(ctx, `INSCRIPCIÓN POR JUGADOR: ${duesMoney(data.duesFee)}  ·  COSTO POR JUEGO: ${duesMoney(data.gameCost)}`, W / 2, 468, {
    size: 28,
    color: P.accentText,
  });

  const statusColor = (r) => (r.status === "saldo" ? P.gold : r.status ? DUES_COLORS.paid : P.accentText);
  const left = 90;
  const gap = 22;
  const cols = 2;
  const tw = (W - left * 2 - gap) / cols;
  const perCol = Math.ceil(data.rows.length / cols);
  const top = 490;
  const bottom = 942;
  const rowGap = 5;
  const rowH = Math.min(52, (bottom - top - rowGap * (perCol - 1)) / perCol);
  data.rows.forEach((r, i) => {
    const x = left + Math.floor(i / perCol) * (tw + gap);
    const y = top + (i % perCol) * (rowH + rowGap);
    const mid = y + rowH / 2;
    const c = statusColor(r);
    roundRect(ctx, x, y, tw, rowH, 10);
    ctx.fillStyle = P.tint(0.07);
    ctx.fill();
    ctx.save();
    roundRect(ctx, x, y, tw, rowH, 10);
    ctx.clip();
    ctx.fillStyle = c;
    ctx.fillRect(x, y, 6, rowH);
    ctx.restore();
    const value = r.amount === null ? "ABONANDO" : duesMoney(r.amount);
    text(ctx, value, x + tw - 18, mid + 9, { size: 26, italic: true, color: c, align: "right", maxWidth: 130 });
    text(ctx, (r.name ?? "").toUpperCase(), x + 24, mid + 9, { size: 26, weight: 600, align: "left", maxWidth: tw - 24 - 150 });
  });

  // Leyenda de colores, centrada debajo de la lista.
  const legend = [
    { c: DUES_COLORS.paid, t: "PAGADO" },
    { c: P.gold, t: "ABONANDO" },
    { c: P.accentText, t: "PENDIENTE" },
  ];
  ctx.font = font(22, { weight: 600 });
  const itemW = legend.map((l) => 24 + ctx.measureText(l.t).width);
  const legendGap = 36;
  let lx = (W - (itemW.reduce((a, b) => a + b, 0) + legendGap * (legend.length - 1))) / 2;
  const ly = 976;
  legend.forEach((l, i) => {
    ctx.fillStyle = l.c;
    ctx.beginPath();
    ctx.arc(lx + 7, ly - 8, 7, 0, Math.PI * 2);
    ctx.fill();
    text(ctx, l.t, lx + 24, ly, { size: 22, weight: 600, color: P.muted, align: "left", maxWidth: 400 });
    lx += itemW[i] + legendGap;
  });

  // Cuenta para depositar.
  if (data.account) {
    const a = data.account;
    const bx = 90;
    const by = 996;
    const bw = W - 180;
    const bh = 106;
    roundRect(ctx, bx, by, bw, bh, 16);
    ctx.fillStyle = P.tint(0.07);
    ctx.fill();
    ctx.strokeStyle = rgba(P.accent, 0.8);
    ctx.lineWidth = 2;
    ctx.stroke();
    text(ctx, `DEPÓSITOS: ${a.bank} · ${a.name}`, W / 2, by + 40, { size: 28, weight: 600, maxWidth: bw - 40 });
    text(ctx, `CLABE ${a.clabe}`, W / 2, by + 88, { size: 40, italic: true, color: P.accentText, maxWidth: bw - 40 });
  }

  drawFooter(ctx, sponsors, CH);
  return canvas;
}

// ---- Wallpaper de jersey (pestaña Fanzone, ver js/views/fanzone.js) ----
//
// Diseño de Ricardo: fondo con trama de piel de caimán, apellido (sin acentos) y
// número centrados en la fuente
// de jersey Legend M54 (assets/fonts/legend-m54.ttf) y, debajo, la cabeza
// del caimán (assets/logos/: caimanes-white.png en Clásico, caimanes-red.png en Moderno). El
// estilo Clásico lleva una sombra suave en las letras; el Moderno, plano.
// 1170×2532 = proporción de los celulares actuales (19.5:9).
const WALL_W = 1170;
const WALL_H = 2532;
// Fondo de escritorio (a petición expresa): 2560×1440 (16:9, pantallas 2K;
// en 1080p se ve igual de nítido, solo más chico). Mismo diseño que el de
// celular, acomodado al centro de una pantalla ancha.
const DESK_W = 2560;
const DESK_H = 1440;
const JERSEY_FONT = '"Legend M54", "Barlow Condensed", "Arial Narrow", sans-serif';

let wallAssetsPromise = null;
function loadWallpaperAssets() {
  wallAssetsPromise ??= (async () => {
    try {
      const face = new FontFace("Legend M54", `url("${asset("assets/fonts/legend-m54.ttf")}")`);
      await face.load();
      document.fonts.add(face);
    } catch {
      // Sin la fuente se dibuja con Barlow Condensed (respaldo de JERSEY_FONT).
    }
    const [white, red] = await Promise.all([
      loadImage(asset("assets/logos/caimanes-white.png")),
      loadImage(asset("assets/logos/caimanes-red.png")),
    ]);
    return { logos: { white, red } };
  })();
  return wallAssetsPromise;
}

// Sin acentos ni Ñ (a petición expresa): "HERNÁNDEZ" -> "HERNANDEZ",
// "MUÑOZ" -> "MUNOZ" — quita todas las marcas, tilde de la ñ incluida.
export function stripAccents(str) {
  return (str ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .normalize("NFC");
}

// Trama del fondo: piel de caimán. Escamas orgánicas (celdas de Voronoi
// sobre una cuadrícula con jitter, un poco más anchas que altas y más
// grandes al centro que en las orillas), con surco oscuro entre escamas y
// un relieve suave (más claro arriba de cada una). Se calcula píxel por
// píxel a media resolución y se escala — es una capa translúcida encima del
// color de fondo, así que funciona igual en Clásico y Moderno. Semilla
// fija: sale igual cada vez. Se cachea (es lo más pesado del wallpaper).
const crocSkinCache = new Map();
function crocSkinLayer(fullW = WALL_W, fullH = WALL_H) {
  const key = `${fullW}x${fullH}`;
  if (crocSkinCache.has(key)) return crocSkinCache.get(key);
  const SW = Math.round(fullW / 2);
  const SH = Math.round(fullH / 2);
  let seed = 20260;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // Tamaño de cada escama (a media resolución). Antes 44×34; más grandes
  // a petición expresa.
  const CELL_W = 96;
  const CELL_H = 74;
  const SCALE_UP = CELL_W / 44; // surco y relieve crecen con la escama
  const cols = Math.ceil(SW / CELL_W) + 2;
  const rows = Math.ceil(SH / CELL_H) + 2;
  // Un punto por celda (con jitter); filas impares recorridas media celda.
  const pts = new Float32Array(cols * rows * 2);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const i = (r * cols + c) * 2;
      pts[i] = (c - 1 + (r % 2 ? 0.5 : 0) + 0.5 + (rand() - 0.5) * 0.55) * CELL_W;
      pts[i + 1] = (r - 1 + 0.5 + (rand() - 0.5) * 0.5) * CELL_H;
    }
  }

  const layer = document.createElement("canvas");
  layer.width = SW;
  layer.height = SH;
  const lctx = layer.getContext("2d");
  const img = lctx.createImageData(SW, SH);
  const data = img.data;
  const ASPECT = 1.3; // escamas más anchas que altas

  for (let y = 0; y < SH; y++) {
    const gr = Math.floor(y / CELL_H) + 1;
    for (let x = 0; x < SW; x++) {
      // Más grandes al centro: se "comprime" la x hacia las orillas.
      const t = (x - SW / 2) / (SW / 2);
      const xs = SW / 2 + (t * Math.abs(t) * 0.18 + t * 0.82) * (SW / 2);
      const gc = Math.floor(xs / CELL_W) + 1;
      let d1 = 1e9;
      let d2 = 1e9;
      let ny = 0;
      for (let r = gr - 1; r <= gr + 1; r++) {
        if (r < 0 || r >= rows) continue;
        for (let c = gc - 2; c <= gc + 2; c++) {
          if (c < 0 || c >= cols) continue;
          const i = (r * cols + c) * 2;
          const dx = (xs - pts[i]) / ASPECT;
          const dy = y - pts[i + 1];
          const d = dx * dx + dy * dy;
          if (d < d1) {
            d2 = d1;
            d1 = d;
            ny = dy;
          } else if (d < d2) {
            d2 = d;
          }
        }
      }
      const e = Math.sqrt(d2) - Math.sqrt(d1); // distancia al borde de la escama
      const o = (y * SW + x) * 4;
      const groove = 1.6 * SCALE_UP;
      if (e < groove) {
        // Surco entre escamas.
        data[o + 3] = 120 - (e / groove) * 64;
      } else {
        // Relieve redondeado, con la luz desde arriba: gradual de claro
        // (parte de arriba de la escama, ny < 0) a oscuro (parte de abajo),
        // y más oscuro cerca del surco.
        const dome = Math.min(1, e / (12 * SCALE_UP));
        const shade = Math.max(-1, Math.min(1, -ny / (CELL_H * 0.55)));
        if (shade > 0) {
          data[o] = data[o + 1] = data[o + 2] = 255;
          data[o + 3] = shade * dome * 20;
        } else {
          data[o] = data[o + 1] = data[o + 2] = 0;
          data[o + 3] = -shade * 34 + (1 - dome) * 22;
        }
      }
    }
  }
  lctx.putImageData(img, 0, 0);
  crocSkinCache.set(key, layer);
  return layer;
}

function drawCrocSkin(ctx, alpha = 0.55) {
  const { width: cw, height: ch } = ctx.canvas;
  ctx.save();
  ctx.imageSmoothingQuality = "high";
  // Más transparente (a petición expresa): la piel se insinúa, no se impone.
  ctx.globalAlpha = alpha;
  ctx.drawImage(crocSkinLayer(cw, ch), 0, 0, cw, ch);
  ctx.globalAlpha = 1;
  // Más oscuro en las orillas, para que la piel no se vea plana.
  const reach = Math.max(cw, ch);
  const vignette = ctx.createRadialGradient(cw / 2, ch * 0.47, 250, cw / 2, ch * 0.47, reach * 0.75);
  vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
  vignette.addColorStop(1, "rgba(0, 0, 0, 0.55)");
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, cw, ch);
  ctx.restore();
}


// Texto centrado que se achica hasta caber en `maxWidth`.
//
// `skin` (0-1, opcional): la misma piel de caimán del fondo, encimada SOLO
// dentro de las letras (se dibuja el texto en un lienzo aparte, se le pone
// la piel con "source-atop" y luego se pega con su sombra). `skinScale`
// achica las escamas — en el apellido, con trazos delgados, escamas del
// tamaño del fondo se verían como manchas sueltas.
// Encima la piel de caimán SOLO sobre lo que ya está dibujado en `lctx`
// (letras, logo) — "source-atop" respeta la transparencia de lo de abajo.
function applySkin(lctx, alpha, scale = 1) {
  if (!(alpha > 0)) return;
  lctx.save();
  lctx.globalCompositeOperation = "source-atop";
  lctx.globalAlpha = alpha;
  const { width: cw, height: ch } = lctx.canvas;
  // Los flyers (1080 de ancho) usan la piel de celular; los wallpapers, la
  // de su propio tamaño.
  const isDesk = cw === DESK_W && ch === DESK_H;
  const tile = isDesk ? crocSkinLayer(DESK_W, DESK_H) : crocSkinLayer();
  const tw = (isDesk ? DESK_W : WALL_W) * scale;
  const th = (isDesk ? DESK_H : WALL_H) * scale;
  for (let y = 0; y < ch; y += th) {
    for (let x = 0; x < cw; x += tw) lctx.drawImage(tile, x, y, tw, th);
  }
  lctx.restore();
}

function wallText(ctx, str, baseline, { size, maxWidth, color, shadow, skin = 0, skinScale = 1 }) {
  const layer = document.createElement("canvas");
  layer.width = ctx.canvas.width;
  layer.height = ctx.canvas.height;
  const lctx = layer.getContext("2d");
  let s = size;
  lctx.font = `${s}px ${JERSEY_FONT}`;
  while (s > 40 && lctx.measureText(str).width > maxWidth) {
    s -= 6;
    lctx.font = `${s}px ${JERSEY_FONT}`;
  }
  lctx.fillStyle = color;
  lctx.textAlign = "center";
  lctx.textBaseline = "alphabetic";
  lctx.fillText(str, layer.width / 2, baseline);

  applySkin(lctx, skin, skinScale);

  ctx.save();
  if (shadow) {
    ctx.shadowColor = "rgba(0, 0, 0, 0.55)";
    ctx.shadowBlur = 18;
    ctx.shadowOffsetX = 10;
    ctx.shadowOffsetY = 12;
  }
  ctx.drawImage(layer, 0, 0);
  ctx.restore();
}

// Acomodo de cada formato: dónde va la línea base del nombre y del número,
// su tamaño y ancho máximo, y dónde y de qué ancho va el logo.
const WALL_LAYOUTS = {
  phone: { w: WALL_W, h: WALL_H, name: [955, 165, 0.62], number: [1490, 610, 0.72], logo: [1565, 340] },
  desktop: { w: DESK_W, h: DESK_H, name: [455, 150, 0.36], number: [960, 540, 0.36], logo: [1025, 290] },
};

// `name`: apellido (o lo que se quiera). `number`: texto del número.
// `style`: { bg, fg, logo: "white" | "red", shadow, skin, textSkin } — ver STYLES en
// js/views/fanzone.js. `format`: "phone" (celular) o "desktop" (escritorio).
const extraLogos = new Map();
export async function wallpaperCanvas({ name, number, style, format = "phone" }) {
  const { logos } = await loadWallpaperAssets();
  // `style.logoSrc`: otro logo (el escudo de FC), en vez del caimán.
  if (style.logoSrc && !extraLogos.has(style.logoSrc)) extraLogos.set(style.logoSrc, loadImage(asset(style.logoSrc)));
  const customLogo = style.logoSrc ? await extraLogos.get(style.logoSrc) : null;
  const L = WALL_LAYOUTS[format] ?? WALL_LAYOUTS.phone;
  const canvas = document.createElement("canvas");
  canvas.width = L.w;
  canvas.height = L.h;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = style.bg;
  ctx.fillRect(0, 0, L.w, L.h);
  drawCrocSkin(ctx, style.skin ?? 0.55);

  const nameText = stripAccents(name).trim().toUpperCase();
  // Piel también dentro de las letras (a petición expresa), más marcada que
  // en el fondo para que se lea sobre el color sólido.
  const textSkin = style.textSkin ?? 0.9;
  const [nameY, nameSize, nameMax] = L.name;
  const [numY, numSize, numMax] = L.number;
  if (nameText) wallText(ctx, nameText, nameY, { size: nameSize, maxWidth: L.w * nameMax, color: style.fg, shadow: style.shadow, skin: textSkin });
  const numText = String(number ?? "").trim();
  if (numText) wallText(ctx, numText, numY, { size: numSize, maxWidth: L.w * numMax, color: style.numberFg ?? style.fg, shadow: style.shadow, skin: textSkin });

  const logo = customLogo ?? logos[style.logo];
  if (logo) {
    // El logo también con la piel (a petición expresa), igual que las letras.
    const [logoY, fullW] = L.logo;
    const w = fullW * (style.logoScale ?? 1);
    const h = (w * logo.naturalHeight) / logo.naturalWidth;
    const layer = document.createElement("canvas");
    layer.width = L.w;
    layer.height = L.h;
    const lctx = layer.getContext("2d");
    lctx.drawImage(logo, (L.w - w) / 2, logoY, w, h);
    applySkin(lctx, style.logoSkin ?? textSkin);
    ctx.drawImage(layer, 0, 0);
  }
  return canvas;
}

// ---- ventanita de vista previa + compartir / descargar ----

function canvasToBlob(canvas) {
  return new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
}

let modalEl = null;
function closeModal() {
  if (!modalEl) return;
  URL.revokeObjectURL(modalEl.dataset.url ?? "");
  modalEl.remove();
  modalEl = null;
  document.removeEventListener("keydown", onEsc);
}
function onEsc(e) {
  if (e.key === "Escape") closeModal();
}

// `make(format, color)`: función async que regresa el canvas — `format`
// "post" o "story", `color` uno de FLYER_COLORS. `filename`: sin extensión.
const FLYER_COLOR_KEY = "caimanes-flyer-color";
export async function openFlyer(make, filename, shareText = "") {
  closeModal();
  modalEl = document.createElement("div");
  modalEl.className = "flyer-modal";
  modalEl.innerHTML = `
    <div class="flyer-sheet" role="dialog" aria-label="Compartir flyer">
      <button type="button" class="flyer-close" aria-label="Cerrar"><i class="fa-solid fa-xmark"></i></button>
      <div class="flyer-options">
        <div class="flyer-formats" data-group="format">
          <button type="button" class="flyer-format active" data-format="post"><i class="fa-regular fa-square"></i> Post</button>
          <button type="button" class="flyer-format" data-format="story"><i class="fa-solid fa-mobile-screen"></i> Historia</button>
        </div>
        <div class="flyer-formats" data-group="color">
          ${FLYER_COLORS.map(
            (c) => `<button type="button" class="flyer-format" data-color="${c.id}"><span class="flyer-color-dot" style="background:${c.bg};border-color:${c.accent}"></span> ${c.label}</button>`
          ).join("")}
        </div>
      </div>
      <div class="flyer-preview"><span class="spinner" aria-hidden="true"></span></div>
      <div class="flyer-actions" hidden>
        <button type="button" class="flyer-btn flyer-btn--share" hidden><i class="fa-solid fa-share-nodes"></i> Compartir</button>
        <a class="flyer-btn flyer-btn--download"><i class="fa-solid fa-download"></i> Descargar</a>
      </div>
    </div>
  `;
  document.body.appendChild(modalEl);
  document.addEventListener("keydown", onEsc);
  modalEl.addEventListener("click", (e) => {
    if (e.target === modalEl || e.target.closest(".flyer-close")) closeModal();
  });

  const sheet = modalEl;
  const preview = sheet.querySelector(".flyer-preview");
  const actions = sheet.querySelector(".flyer-actions");
  const download = actions.querySelector(".flyer-btn--download");
  const shareBtn = actions.querySelector(".flyer-btn--share");
  let currentFile = null;
  let renderToken = 0;
  let format = "post";
  // Con el sitio en Sol arranca en Claro; la elección se guarda aparte
  // (una para Sol y otra para los temas oscuros).
  const siteLight = document.documentElement.dataset.theme === "light";
  const colorKey = siteLight ? `${FLYER_COLOR_KEY}-light` : FLYER_COLOR_KEY;
  let color = siteLight ? "claro" : FLYER_COLORS[0].id;
  try {
    const saved = localStorage.getItem(colorKey);
    if (FLYER_COLORS.some((c) => c.id === saved)) color = saved;
  } catch {
    // Sin almacenamiento: el de default.
  }

  // Compartir con la imagen adjunta (menú nativo del celular: WhatsApp,
  // Instagram, Facebook...). Donde no se puede (casi todos los navegadores
  // de escritorio) el botón no aparece y queda "Descargar".
  shareBtn.addEventListener("click", async () => {
    if (!currentFile) return;
    try {
      await navigator.share({ files: [currentFile], text: shareText });
    } catch {
      // Cancelado por el usuario — nada que hacer.
    }
  });

  async function render() {
    const token = ++renderToken;
    for (const btn of sheet.querySelectorAll("[data-format]")) btn.classList.toggle("active", btn.dataset.format === format);
    for (const btn of sheet.querySelectorAll("[data-color]")) btn.classList.toggle("active", btn.dataset.color === color);
    preview.style.aspectRatio = format === "story" ? "9 / 16" : "4 / 5";
    preview.innerHTML = '<span class="spinner" aria-hidden="true"></span>';
    actions.hidden = true;

    const canvas = await make(format, color);
    const blob = await canvasToBlob(canvas);
    if (modalEl !== sheet || token !== renderToken || !blob) return;
    URL.revokeObjectURL(sheet.dataset.url ?? "");
    const url = URL.createObjectURL(blob);
    sheet.dataset.url = url;
    preview.innerHTML = `<img src="${url}" alt="Flyer">`;

    const name = `${filename}${format === "story" ? "-historia" : ""}-${color}.png`;
    download.href = url;
    download.download = name;
    currentFile = new File([blob], name, { type: "image/png" });
    shareBtn.hidden = !navigator.canShare?.({ files: [currentFile] });
    actions.hidden = false;
  }

  sheet.querySelector(".flyer-options").addEventListener("click", (e) => {
    const btn = e.target.closest(".flyer-format");
    if (!btn || btn.classList.contains("active")) return;
    if (btn.dataset.format) format = btn.dataset.format;
    if (btn.dataset.color) {
      color = btn.dataset.color;
      try {
        localStorage.setItem(colorKey, color);
      } catch {
        // Solo es una comodidad.
      }
    }
    render();
  });

  render();
}

// Botón "Compartir" listo para meter en cualquier vista.
export function shareButton(onClick, label = "Compartir") {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "share-flyer-btn";
  btn.innerHTML = `<i class="fa-solid fa-share-nodes"></i> ${label}`;
  btn.addEventListener("click", (e) => {
    e.stopPropagation();
    onClick();
  });
  return btn;
}
