// Edge Function "spotify-track": con el link de una canción de Spotify
// regresa { title, artist } para llenar solos esos campos en
// #/editar-perfil (js/views/editar-perfil.js).
//
// No usa la API de Spotify (no hay claves): lee la página pública del
// reproductor incrustado (open.spotify.com/embed/track/<id>), que trae el
// título y los artistas en su JSON (__NEXT_DATA__). Si eso falla, usa las
// etiquetas og: de la página normal de la canción. Si Spotify cambia sus
// páginas esto puede dejar de funcionar — el jugador igual puede escribir
// título y artista a mano.
//
// Deploy: Supabase → Edge Functions → Deploy a new function → Via Editor,
// nombre "spotify-track", pegar este archivo y Deploy.

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};

const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS, "Content-Type": "application/json", "Cache-Control": "public, max-age=86400" },
  });
}

// open.spotify.com/(intl-xx/)track/<id>(?si=...) → id
function trackId(raw: string): string | null {
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== "https:" || u.hostname !== "open.spotify.com") return null;
    return u.pathname.match(/^\/(?:intl-[a-z-]+\/)?track\/([A-Za-z0-9]{10,40})\/?$/)?.[1] ?? null;
  } catch {
    return null;
  }
}

function decodeEntities(s: string) {
  return s
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

async function fromEmbed(id: string) {
  const res = await fetch(`https://open.spotify.com/embed/track/${id}`, { headers: { "User-Agent": UA } });
  if (!res.ok) return null;
  const html = await res.text();
  const m = html.match(/<script id="__NEXT_DATA__" type="application\/json">([\s\S]*?)<\/script>/);
  if (!m) return null;
  const entity = JSON.parse(m[1])?.props?.pageProps?.state?.data?.entity;
  const title = entity?.name ?? entity?.title;
  const artists = (entity?.artists ?? []).map((a: { name?: string }) => a?.name).filter(Boolean);
  if (!title) return null;
  return { title: String(title), artist: artists.join(", ") };
}

async function fromTrackPage(id: string) {
  const res = await fetch(`https://open.spotify.com/track/${id}`, { headers: { "User-Agent": UA } });
  if (!res.ok) return null;
  const html = await res.text();
  const meta = (prop: string) =>
    html.match(new RegExp(`<meta[^>]+property="${prop}"[^>]+content="([^"]*)"`))?.[1];
  const title = meta("og:title");
  // og:description: "Artista · Álbum · Song · 2013"
  const artist = meta("og:description")?.split(" · ")[0] ?? "";
  if (!title) return null;
  return { title: decodeEntities(title), artist: decodeEntities(artist) };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });

  let url = new URL(req.url).searchParams.get("url") ?? "";
  if (!url && req.method === "POST") {
    try {
      url = (await req.json())?.url ?? "";
    } catch {
      // cuerpo vacío o no-JSON
    }
  }
  const id = trackId(String(url));
  if (!id) return json({ error: "No es un link de canción de Spotify." }, 400);

  try {
    const data = (await fromEmbed(id).catch(() => null)) ?? (await fromTrackPage(id).catch(() => null));
    if (!data) return json({ error: "No se pudo leer la canción." }, 502);
    return json(data);
  } catch {
    return json({ error: "No se pudo leer la canción." }, 502);
  }
});
