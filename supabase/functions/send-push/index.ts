// Edge Function "send-push": manda las notificaciones de la app (Sóftbol y
// Fútbol).
//
// Acciones (POST con JSON):
//   · { action: "public-key" }  → { key } — la llave pública VAPID que usa
//     js/push.js para suscribir el aparato.
//   · { action: "send", sport?: "softbol" | "futbol", messages: [...] } →
//     solo admins de ese deporte (el admin las confirma al guardar, ver
//     js/admin-push.js). Cada mensaje:
//     { title, body, url?, tag?, to?: [playerId], except?: [playerId] }
//     Sin `to` va a todos los jugadores de ese deporte; `except` saca a
//     esos jugadores. Los ids son del deporte (players / fc_players).
//   · { action: "game-day" } → la tarea diaria de supabase/v16.sql (9 am de
//     Culiacán). Avisa, una sola vez por día, si hoy hay juego en el
//     calendario y si hoy cumple años alguien del roster (al festejado le
//     llega "¡Feliz cumpleaños!", a los demás que lo feliciten).
//   · { action: "new-signup", user_id } → lo llama la base sola al crearse
//     una cuenta (supabase/v17.sql). Avisa a los admins de ese deporte, una
//     sola vez por cuenta y solo si la cuenta es nueva (de los últimos 10
//     minutos), así que llamarlo a mano no sirve para mandar spam.
//
// Las suscripciones (push_subscriptions, una por aparato) solo cuentan si
// la cuenta está ligada a un jugador de ese deporte (accounts.player_id en
// Sóftbol, accounts.fc_player_id en Fútbol) — da igual desde qué sitio se
// activaron. Las que el navegador ya dio de baja (404/410) se borran solas.
//
// Deploy: Supabase → Edge Functions → Deploy a new function → Via Editor,
// nombre "send-push", pegar este archivo y Deploy. Antes, en Edge Functions
// → Secrets, agregar VAPID_PUBLIC_KEY y VAPID_PRIVATE_KEY (salen de
// `node scripts/vapid-keys.mjs`).

import { createClient } from "jsr:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const ANON_KEY = Deno.env.get("SUPABASE_ANON_KEY")!;
const SERVICE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const VAPID_PUBLIC_KEY = Deno.env.get("VAPID_PUBLIC_KEY") ?? "";
const VAPID_PRIVATE_KEY = Deno.env.get("VAPID_PRIVATE_KEY") ?? "";
const VAPID_SUBJECT = Deno.env.get("VAPID_SUBJECT") ?? "mailto:contacto@caimanes.team";
const TIME_ZONE = "America/Mazatlan"; // Culiacán

const admin = createClient(SUPABASE_URL, SERVICE_KEY, { auth: { persistSession: false } });

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

type Message = { title: string; body?: string; url?: string; tag?: string; to?: string[]; except?: string[] };
type Sub = { endpoint: string; p256dh: string; auth: string; playerId: string };

type Sport = "softbol" | "futbol";

// Aparatos suscritos de jugadores de ese deporte.
async function loadSubscriptions(sport: Sport = "softbol"): Promise<Sub[]> {
  const { data: subs, error } = await admin.from("push_subscriptions").select("endpoint, user_id, p256dh, auth");
  if (error) throw error;
  if (!subs?.length) return [];
  const column = sport === "futbol" ? "fc_player_id" : "player_id";
  const { data: accounts, error: accErr } = await admin
    .from("accounts")
    .select(`user_id, ${column}`)
    .in("user_id", [...new Set(subs.map((s) => s.user_id))]);
  if (accErr) throw accErr;
  const playerOf = new Map(
    ((accounts ?? []) as Record<string, string | null>[]).filter((a) => a[column]).map((a) => [a.user_id as string, a[column] as string])
  );
  return subs
    .filter((s) => playerOf.has(s.user_id))
    .map((s) => ({ endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth, playerId: playerOf.get(s.user_id)! }));
}

// Aparatos de los admins (de cualquier deporte en el que se hayan
// suscrito). sport: el deporte del aviso; los admins de "todo"
// (admin_sport null) también lo reciben.
async function loadAdminSubscriptions(sport: string): Promise<Sub[]> {
  const { data: admins, error } = await admin.from("accounts").select("user_id, admin_sport").eq("is_admin", true);
  if (error) throw error;
  const ids = (admins ?? []).filter((a) => !a.admin_sport || a.admin_sport === sport).map((a) => a.user_id);
  if (!ids.length) return [];
  const { data: subs, error: subErr } = await admin.from("push_subscriptions").select("endpoint, user_id, p256dh, auth").in("user_id", ids);
  if (subErr) throw subErr;
  return (subs ?? []).map((s) => ({ endpoint: s.endpoint, p256dh: s.p256dh, auth: s.auth, playerId: s.user_id }));
}

// Un mensaje a un aparato. Regresa false si el aparato ya no existe.
async function sendOne(sub: Sub, msg: Message): Promise<"ok" | "gone" | "error"> {
  const payload = JSON.stringify({ title: msg.title, body: msg.body ?? "", url: msg.url ?? "./softbol", tag: msg.tag });
  try {
    // generateRequestDetails cifra el mensaje; el envío va con fetch (más
    // confiable en Deno que el https de Node).
    const req = webpush.generateRequestDetails({ endpoint: sub.endpoint, keys: { p256dh: sub.p256dh, auth: sub.auth } }, payload, {
      TTL: 60 * 60 * 24,
      vapidDetails: { subject: VAPID_SUBJECT, publicKey: VAPID_PUBLIC_KEY, privateKey: VAPID_PRIVATE_KEY },
    });
    const res = await fetch(req.endpoint, { method: req.method, headers: req.headers as Record<string, string>, body: req.body });
    if (res.status === 404 || res.status === 410) return "gone";
    return res.ok ? "ok" : "error";
  } catch (err) {
    console.error("push error", err);
    return "error";
  }
}

async function deliver(messages: Message[], subsOverride?: Sub[], sport: Sport = "softbol") {
  const subs = subsOverride ?? (await loadSubscriptions(sport));
  const gone = new Set<string>();
  let sent = 0;
  let failed = 0;
  const jobs: Promise<void>[] = [];
  for (const msg of messages) {
    if (!msg?.title) continue;
    const to = msg.to?.length ? new Set(msg.to) : null;
    const except = new Set(msg.except ?? []);
    for (const sub of subs) {
      if (to && !to.has(sub.playerId)) continue;
      if (except.has(sub.playerId)) continue;
      jobs.push(
        sendOne(sub, msg).then((r) => {
          if (r === "ok") sent++;
          else if (r === "gone") gone.add(sub.endpoint);
          else failed++;
        })
      );
    }
  }
  await Promise.all(jobs);
  if (gone.size) await admin.from("push_subscriptions").delete().in("endpoint", [...gone]);
  return { sent, failed, removed: gone.size, devices: subs.length };
}

// ¿Quien llama es admin de ese deporte (o de todo)?
async function isSportAdmin(req: Request, sport: Sport) {
  const authHeader = req.headers.get("Authorization") ?? "";
  if (!authHeader) return false;
  const client = createClient(SUPABASE_URL, ANON_KEY, {
    global: { headers: { Authorization: authHeader } },
    auth: { persistSession: false },
  });
  const { data: userData } = await client.auth.getUser();
  const userId = userData?.user?.id;
  if (!userId) return false;
  const { data } = await admin.from("accounts").select("is_admin, admin_sport").eq("user_id", userId).maybeSingle();
  return !!data?.is_admin && (!data.admin_sport || data.admin_sport === sport);
}

// "21:00" → "9:00 pm"
function formatTime(time?: string) {
  if (!time) return "";
  const [h, m] = time.split(":").map(Number);
  if (!Number.isFinite(h)) return time;
  const suffix = h >= 12 ? "pm" : "am";
  return `${h % 12 || 12}:${String(m || 0).padStart(2, "0")} ${suffix}`;
}

function todayInCuliacan() {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(new Date());
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  return { date: `${get("year")}-${get("month")}-${get("day")}`, hour: Number(get("hour")) };
}

async function gameDay() {
  const { date, hour } = todayInCuliacan();
  // Solo de día: aunque alguien llame esto de madrugada, el aviso sale a su hora.
  if (hour < 8) return { skipped: "temprano" };
  const { data } = await admin.from("site_data").select("data").eq("key", "SCHEDULE").maybeSingle();
  const today = ((data?.data ?? []) as { id: string; date: string; time?: string; opponent?: string }[]).filter((s) => s.date === date);
  if (!today.length) return { skipped: "sin juego" };

  // Una sola vez por día.
  const { error: logErr } = await admin.from("push_log").insert({ key: `gameday:${date}` });
  if (logErr) return { skipped: "ya avisado" };

  const lines = today
    .sort((a, b) => (a.time ?? "").localeCompare(b.time ?? ""))
    .map((s) => `vs ${s.opponent ?? "Por definir"}${s.time ? ` a las ${formatTime(s.time)}` : ""}`);
  return deliver([
    {
      title: "¡Hoy hay juego!",
      body: `Caimanes ${lines.join(" y ")}. ¡A darle!`,
      url: "./softbol#/calendario",
      tag: `gameday-${date}`,
    },
  ]);
}

// Cumpleaños de hoy entre los jugadores del roster actual (los que tienen la
// temporada actual en `seasons`, igual que ROSTER en js/data.js).
async function birthdays() {
  const { date, hour } = todayInCuliacan();
  if (hour < 8) return { skipped: "temprano" };
  const [, month, day] = date.split("-").map(Number);

  const { data: site } = await admin.from("site_data").select("key, data").in("key", ["TEAM", "SEASONS"]);
  const team = site?.find((r) => r.key === "TEAM")?.data ?? {};
  const seasons = site?.find((r) => r.key === "SEASONS")?.data ?? [];
  const current = team.seasonsTotal ?? seasons.length;

  const { data: players, error } = await admin.from("players").select("id, data");
  if (error) throw error;
  const today = (players ?? [])
    .map((p) => ({ id: p.id as string, ...(p.data as { name?: string; seasons?: number[]; birthdayMonth?: number; birthdayDay?: number }) }))
    .filter((p) => p.seasons?.includes(current) && Number(p.birthdayMonth) === month && Number(p.birthdayDay) === day);
  if (!today.length) return { skipped: "sin cumpleaños" };

  const { error: logErr } = await admin.from("push_log").insert({ key: `birthday:${date}` });
  if (logErr) return { skipped: "ya avisado" };

  const ids = today.map((p) => p.id);
  const names = today.map((p) => p.name ?? "un Caimán");
  const who = names.length === 1 ? names[0] : `${names.slice(0, -1).join(", ")} y ${names.at(-1)}`;
  const messages: Message[] = today.map((p) => ({
    title: "¡Feliz cumpleaños! 🎂",
    body: `Todos los Caimanes te desean un gran día, ${(p.name ?? "").split(" ")[0] || "Caimán"}.`,
    url: `./softbol#/jugador/${p.id}`,
    tag: `birthday-${date}`,
    to: [p.id],
  }));
  messages.push({
    title: "Hoy hay cumpleañero 🎂",
    body: `Hoy ${today.length === 1 ? "cumple" : "cumplen"} años ${who}. ¡Felicítalo${today.length === 1 ? "" : "s"}!`,
    url: today.length === 1 ? `./softbol#/jugador/${today[0].id}` : "./softbol#/roster",
    tag: `birthday-${date}`,
    except: ids,
  });
  return deliver(messages);
}

// Alguien se acaba de registrar: avisa a los admins para que liguen su
// cuenta con su jugador (admin.html → Cuentas).
async function newSignup(userId?: string) {
  if (!userId) return { skipped: "sin usuario" };
  const { data: acc } = await admin
    .from("accounts")
    .select("user_id, email, display_name, signup_sport, created_at, player_id, fc_player_id, is_admin")
    .eq("user_id", userId)
    .maybeSingle();
  if (!acc) return { skipped: "no existe" };
  if (Date.now() - new Date(acc.created_at).getTime() > 10 * 60 * 1000) return { skipped: "no es nueva" };
  if (acc.player_id || acc.fc_player_id || acc.is_admin) return { skipped: "ya ligada" };

  const { error: logErr } = await admin.from("push_log").insert({ key: `signup:${userId}` });
  if (logErr) return { skipped: "ya avisado" };

  const sport = acc.signup_sport === "futbol" ? "futbol" : "softbol";
  const who = acc.display_name?.trim() || acc.email;
  return deliver(
    [
      {
        title: "Nueva cuenta por aprobar",
        body: `${who} se registró en ${sport === "futbol" ? "Fútbol" : "Sóftbol"}. Liga su cuenta con su jugador.`,
        url: sport === "futbol" ? "./admin.html#fc-cuentas" : "./admin.html#cuentas",
        tag: `signup-${userId}`,
      },
    ],
    await loadAdminSubscriptions(sport)
  );
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  if (req.method !== "POST") return json({ error: "Usa POST" }, 405);

  let body: { action?: string; sport?: string; messages?: Message[]; user_id?: string } = {};
  try {
    body = await req.json();
  } catch {
    return json({ error: "JSON inválido" }, 400);
  }

  try {
    if (body.action === "public-key") {
      if (!VAPID_PUBLIC_KEY) return json({ error: "Falta VAPID_PUBLIC_KEY en los secrets" }, 500);
      return json({ key: VAPID_PUBLIC_KEY });
    }
    if (!VAPID_PUBLIC_KEY || !VAPID_PRIVATE_KEY) return json({ error: "Faltan las llaves VAPID en los secrets" }, 500);

    if (body.action === "new-signup") return json(await newSignup(body.user_id));
    if (body.action === "game-day") return json({ gameDay: await gameDay(), birthdays: await birthdays() });

    if (body.action === "send") {
      const sport: Sport = body.sport === "futbol" ? "futbol" : "softbol";
      if (!(await isSportAdmin(req, sport))) {
        return json({ error: `Solo un admin de ${sport === "futbol" ? "Fútbol" : "Sóftbol"} puede mandar notificaciones` }, 403);
      }
      const messages = (body.messages ?? []).slice(0, 100);
      if (!messages.length) return json({ sent: 0, failed: 0, removed: 0, devices: 0 });
      return json(await deliver(messages, undefined, sport));
    }
    return json({ error: "Acción desconocida" }, 400);
  } catch (err) {
    console.error(err);
    return json({ error: (err as Error)?.message ?? "Error" }, 500);
  }
});
