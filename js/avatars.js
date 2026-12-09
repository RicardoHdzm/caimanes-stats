// Fotos de perfil subidas por cada jugador (Supabase Storage, bucket
// "avatars"). La "llave" es la carpeta: "<id>" en sóftbol y "fc/<id>" en
// fútbol, con el archivo "avatar" adentro (se sobrescribe al cambiarla).
// Lectura pública; subirla exige sesión y ser ese jugador (políticas en
// supabase/schema.sql y v3.sql). Sin importar datos de ningún deporte, para
// que lo usen los dos sitios.
import { getClient, getSession } from "./auth.js";

// Un reintento con pausa: en el campo la señal es intermitente.
async function withRetry(fn) {
  let result = await fn();
  if (result.error) {
    await new Promise((r) => setTimeout(r, 800));
    result = await fn();
  }
  return result;
}

// getPublicUrl() no avisa si el archivo existe, así que se comprueba con
// list() primero (null = "no tiene foto"). Cache en memoria por sesión; un
// error de red no se cachea.
const cache = new Map();

// Sin sesión, null: las fotos solo las ven los jugadores (a petición expresa).
export async function getAvatarUrl(key) {
  if (!getSession()) return null;
  if (cache.has(key)) return cache.get(key);
  const client = getClient();
  if (!client) return null;
  const { data, error } = await withRetry(() => client.storage.from("avatars").list(key, { search: "avatar" }));
  if (error) return null;
  if (!data || data.length === 0) {
    cache.set(key, null);
    return null;
  }
  const publicUrl = client.storage.from("avatars").getPublicUrl(`${key}/avatar`).data.publicUrl;
  // "?v=" con la fecha real de modificación: misma foto = misma URL (el
  // navegador la cachea); foto nueva = URL nueva.
  const version = data[0]?.updated_at ? new Date(data[0].updated_at).getTime() : null;
  const url = version ? `${publicUrl}?v=${version}` : publicUrl;
  cache.set(key, url);
  return url;
}

export async function uploadAvatar(key, file) {
  const client = getClient();
  if (!client) throw new Error("No hay conexión con la base de datos.");
  const { error } = await withRetry(() =>
    client.storage.from("avatars").upload(`${key}/avatar`, file, { upsert: true, contentType: file.type })
  );
  if (error) throw error;
  cache.delete(key);
}

// Comprime la foto en el navegador antes de subirla (máx. 640px por lado,
// JPEG): una foto de celular pesa varios MB y aquí se ve chica.
export async function compressAvatar(file, maxSize = 640, quality = 0.82) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No se pudo procesar la imagen."))), "image/jpeg", quality);
  });
}
