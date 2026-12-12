// Service worker: hace que la página abra sin señal (en el campo casi nunca
// hay datos) sin servir stats viejas cuando sí hay internet.
//
// Estrategia por tipo de archivo:
//   - código y datos (html/js/css): red primero, caché solo si la red falla.
//     Así un push a data.js se ve en cuanto haya señal, no dos visitas después.
//   - imágenes y fuentes: caché primero, porque el logo no cambia.
//
// Al cambiar cualquier archivo del proyecto sube CACHE_VERSION: eso tira la
// caché vieja completa y evita mezclas de versiones.
const CACHE_VERSION = "v890";
const CACHE_NAME = `caimanes-${CACHE_VERSION}`;

// Lo mínimo para que la app arranque estando offline desde cero.
const APP_SHELL = [
  "./",
  "./index.html",
  "./css/styles.css",
  "./js/main.js",
  "./js/data.js",
  "./js/stats.js",
  "./js/ui.js",
  "./js/charts.js",
  "./js/lineup.js",
  "./js/supabase-config.js",
  "./js/auth.js",
  "./js/db.js",
  "./js/theme.js",
  "./js/remote-data.js",
  "./js/recovery.js",
  "./js/flyers.js",
  "./js/scorecards.js",
  "./js/views/home.js",
  "./js/views/sports.js",
  "./js/sponsors.js",
  "./js/footer.js",
  "./js/fc/alineacion.js",
  "./js/sport-switch.js",
  "./js/menu-sheet.js",
  "./js/push.js",
  "./js/install-prompt.js",
  "./futbol",
  "./js/fc/main.js",
  "./js/fc/data.js",
  "./js/fc/stats.js",
  "./js/fc/ui.js",
  "./js/fc/views.js",
  "./js/fc/medals.js",
  "./js/fc/votes.js",
  "./js/fc/share.js",
  "./js/fc/temporada.js",
  "./js/views/cuenta.js",
  "./js/views/editar-perfil.js",
  "./js/avatars.js",
  "./js/avatar-crop.js",
  "./js/cursor.js",
  "./js/player-admin.js",
  "./js/views/resumen.js",
  "./js/views/roster.js",
  "./js/views/estadisticas.js",
  "./js/views/bateo.js",
  "./js/views/pitcheo.js",
  "./js/views/fildeo.js",
  "./js/views/juegos.js",
  "./js/views/playoffs.js",
  "./js/views/temporadas.js",
  "./js/views/records.js",
  "./js/views/juego.js",
  "./js/views/jugador.js",
  "./js/views/medallas.js",
  "./js/views/calendario.js",
  "./js/views/standing.js",
  "./js/views/alineacion.js",
  "./js/views/comparar.js",
  "./js/views/playlist.js",
  "./js/miniplayer.js",
  "./js/app-refresh.js",
  "./js/views/fanzone.js",
  "./js/views/vlogs.js",
  "./js/views/powerranking.js",
  "./assets/logo.png",
  "./assets/logos/caimanes-team.png",
  "./assets/caimanes-team-icon.png",
  "./assets/sponsors/sponsor00.png",
  "./assets/sponsors/sponsor002.png",
  "./assets/sponsors/sponsor003.png",
  "./assets/sponsors/sponsor004.png",
  "./assets/sponsors/sponsor005.png",
  "./assets/fonts/barlow-condensed-600.woff2",
  "./assets/fonts/barlow-condensed-700.woff2",
  "./assets/fonts/barlow-condensed-700-italic.woff2",
  "./assets/fonts/legend-m54.ttf",
  "./assets/fonts/teko-600.woff2",
  "./assets/fonts/saira-latin.woff2",
  "./assets/logos/whitelogo@2x.png",
  "./assets/logos/caimanes-white.png",
  "./assets/logos/caimanes-red.png",
  "./assets/logo-futbol.png?v=3",
  "./assets/logos/caimanes-fc-white.png?v=3",
  "./assets/textures/croc-skin.png",
  "./manifest.webmanifest",
  "./fc.webmanifest",
  "./softbol.webmanifest",
  "./assets/fc-icon-192.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      // addAll falla completo si un solo archivo falla, así que se cachea uno
      // por uno y los que fallen simplemente se piden a la red después.
      .then((cache) => Promise.all(APP_SHELL.map((url) => cache.add(url).catch(() => null))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function isImageOrFont(request, url) {
  return request.destination === "image" || request.destination === "font" || /\.(png|jpe?g|svg|webp|woff2?)$/i.test(url.pathname);
}

// Con copia guardada, la red tiene NETWORK_TIMEOUT_MS para contestar; si
// no (señal mala en el campo), se usa la copia y la red sigue en segundo
// plano para dejar guardada la nueva. Antes se esperaba a la red sin límite
// y con señal colgada la página se quedaba en blanco hasta recargar.
const NETWORK_TIMEOUT_MS = 4000;

async function networkFirst(event) {
  const { request } = event;
  const cache = await caches.open(CACHE_NAME);
  const network = fetch(request, { cache: "no-cache" }).then((response) => {
    if (response.ok) cache.put(request, response.clone());
    return response;
  });
  const cached = await cache.match(request);
  if (cached) {
    try {
      event.waitUntil(network.catch(() => {}));
    } catch {
      network.catch(() => {});
    }
    const timeout = new Promise((resolve) => setTimeout(() => resolve(null), NETWORK_TIMEOUT_MS));
    try {
      const response = await Promise.race([network, timeout]);
      if (response) return response;
    } catch {
      // Sin red: la copia.
    }
    return cached;
  }
  try {
    // `no-cache` obliga a revalidar contra el servidor. Sin esto la caché HTTP
    // del navegador puede devolver el archivo viejo sin preguntar (GitHub
    // Pages manda max-age=600) y "red primero" no serviría de nada: un push a
    // data.js tardaría hasta 10 minutos en verse. No implica volver a
    // descargar: si no cambió, el servidor contesta 304.
    return await network;
  } catch (error) {
    // Sin red y sin caché: si venían navegando, al menos devuelve el shell.
    if (request.mode === "navigate") {
      const shell = await cache.match("./index.html");
      if (shell) return shell;
    }
    throw error;
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);
  // Font Awesome viene de un CDN; se deja pasar sin tocar para no cachear
  // respuestas opacas de otro origen.
  if (url.origin !== self.location.origin) return;

  // El video de la bienvenida (assets/video.mp4, ver index.html/js/splash.js)
  // se deja pasar directo a la red, sin tocarlo: es pesado a propósito (no
  // va en APP_SHELL, nadie lo descarga hasta que de veras se muestra la
  // pantalla de bienvenida) y el navegador lo pide en pedazos (Range) para
  // reproducirlo — cachear una respuesta 206 truena (Cache.put no acepta
  // parciales), así que ni vale la pena intentarlo.
  if (/\.(mp4|webm)$/i.test(url.pathname)) return;

  event.respondWith(isImageOrFont(request, url) ? cacheFirst(request) : networkFirst(event));
});

// ---- Notificaciones (ver js/push.js y supabase/functions/send-push) ----
self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "Caimanes de Villas", {
      body: data.body || "",
      icon: "./assets/icon-192.png",
      tag: data.tag || undefined,
      data: { url: data.url || "./softbol" },
    })
  );
});

// Al tocarla: abre (o enfoca) el sitio en la página que trae.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "./softbol", self.registration.scope).href;
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      for (const client of windows) {
        if (new URL(client.url).origin !== self.location.origin) continue;
        try {
          const navigated = client.navigate ? await client.navigate(target) : null;
          await (navigated ?? client).focus();
          return;
        } catch {
          // Si no se deja navegar, se abre una ventana nueva abajo.
        }
      }
      await self.clients.openWindow(target);
    })()
  );
});
