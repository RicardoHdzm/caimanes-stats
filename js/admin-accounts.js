// admin.html → Cuentas (una sección por deporte). Cada quien crea su cuenta
// en el sitio (#/cuenta) y aquí se liga a su jugador: en sóftbol
// accounts.player_id, en fútbol accounts.fc_player_id — independientes, una
// misma cuenta puede estar ligada en los dos. Sin jugador ligado la cuenta
// no puede editar su perfil (ni votar MVP en sóftbol). Se guarda al momento.
//
// Orden: primero las que faltan por ligar (registradas en este deporte),
// luego las ligadas, y al final, plegadas, las registradas en el otro
// deporte (por si alguien juega los dos).
import { escapeHtml } from "./ui.js";
import { getSession, refreshAccount, isFullAdmin, isMaster } from "./auth.js";
import { listAccounts, updateAccount, deleteAccount } from "./admin-data.js";

// Las dos listas (sóftbol y fútbol) muestran las mismas cuentas: si una
// cambia algo (borrar), la otra se vuelve a cargar.
const accountsBus = new EventTarget();

// Nivel de admin de una cuenta (accounts.is_admin + admin_sport, ver
// supabase/v9.sql): "" | "softbol" | "futbol" | "both".
const ADMIN_LEVELS = [
  ["", "No es admin"],
  ["softbol", "Admin Sóftbol"],
  ["futbol", "Admin Fútbol"],
  ["both", "Admin de los dos"],
];
const adminLevel = (a) => (!a.is_admin ? "" : a.admin_sport || "both");
const levelFields = (level) => ({
  is_admin: level !== "",
  admin_sport: level === "softbol" || level === "futbol" ? level : null,
});

// Solo el admin master (supabase/v10.sql) puede cambiar quién es admin; los
// demás nada más ven la etiqueta. Al master nadie le cambia el rol.
function adminControl(account, me, label) {
  const level = adminLevel(account);
  if (account.is_master) return `<span class="account-admin-flag account-admin-master"><i class="fa-solid fa-crown"></i> Admin master</span>`;
  if (!isMaster()) {
    const text = ADMIN_LEVELS.find(([v]) => v === level)?.[1];
    return `<span class="account-admin-flag">${level ? escapeHtml(text) : ""}</span>`;
  }
  return `<select data-account-admin aria-label="Admin: ${label}"${me ? ' disabled title="No puedes quitarte el admin a ti mismo"' : ""}>${ADMIN_LEVELS.map(
    ([v, text]) => `<option value="${v}"${v === level ? " selected" : ""}>${text}</option>`
  ).join("")}</select>`;
}

// Eliminar: admins de los dos deportes, cuentas de jugadores; la de un
// admin, solo el master; la del master, nadie (supabase/v10.sql).
const canDelete = (account, me) =>
  !me && !account.is_master && isFullAdmin() && (!account.is_admin || isMaster());

const dateLabel = (iso) => new Date(iso).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });

// Último inicio de sesión (ver listAccounts en js/admin-data.js): "hoy
// 9:14 p.m.", "ayer 8:02 a.m.", "hace 5 días", o la fecha si fue hace más
// de una semana. undefined = sin supabase/v18.sql (no se muestra).
function lastSignInLabel(iso) {
  if (iso === undefined) return "";
  if (!iso) return "Nunca ha iniciado sesión";
  const d = new Date(iso);
  const time = d.toLocaleTimeString("es-MX", { hour: "numeric", minute: "2-digit" });
  const day = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate());
  const days = Math.round((day(new Date()) - day(d)) / 86400000);
  if (days <= 0) return `Último acceso: hoy ${time}`;
  if (days === 1) return `Último acceso: ayer ${time}`;
  if (days < 7) return `Último acceso: hace ${days} días`;
  return `Último acceso: ${dateLabel(iso)}`;
}

// listEl: contenedor; sport: "softbol" | "futbol"; field: columna de
// accounts; players(): jugadores de ese deporte (lista actual); run: ver
// admin.js.
// onRender(pending): avisa cuántas faltan por ligar (para "Hoy" y el
// numerito de la barra lateral).
export function createAccountsSection({ listEl, sport, field, players, run, onRender }) {
  let accounts = [];
  const fromHere = (a) => !a.signup_sport || a.signup_sport === sport;
  const pendingCount = () => accounts.filter((a) => !a[field] && fromHere(a)).length;
  const otherLabel = sport === "futbol" ? "sóftbol" : "fútbol";

  function playerOptions(account) {
    const takenByOthers = new Set(accounts.filter((a) => a.user_id !== account.user_id && a[field]).map((a) => a[field]));
    const list = players()
      .filter((p) => !takenByOthers.has(p.id))
      .sort((a, b) => a.name.localeCompare(b.name, "es"));
    return (
      `<option value="">— Sin ligar —</option>` +
      list
        .map(
          (p) =>
            `<option value="${escapeHtml(p.id)}"${p.id === account[field] ? " selected" : ""}>${p.number != null && p.number !== "" ? `#${escapeHtml(String(p.number))} ` : ""}${escapeHtml(p.name)}</option>`
        )
        .join("")
    );
  }

  function rowMarkup(account) {
    const me = account.user_id === getSession()?.user?.id;
    return `
      <div class="account-admin-row${account[field] ? "" : " pending"}" data-user="${account.user_id}">
        <div class="account-admin-who">
          <strong>${escapeHtml(account.display_name || "(sin nombre)")}${me ? " · tú" : ""}</strong>
          <span>${escapeHtml(account.email)} · Creada ${dateLabel(account.created_at)}</span>
          ${account.last_sign_in_at !== undefined ? `<span class="account-admin-last" title="${account.last_sign_in_at ? escapeHtml(new Date(account.last_sign_in_at).toLocaleString("es-MX")) : ""}">${lastSignInLabel(account.last_sign_in_at)}</span>` : ""}
        </div>
        <select data-account-player aria-label="Jugador de ${escapeHtml(account.display_name || account.email)}">${playerOptions(account)}</select>
        ${adminControl(account, me, escapeHtml(account.display_name || account.email))}
        ${
          !canDelete(account, me)
            ? ""
            : `<button type="button" class="account-admin-delete" data-account-delete title="Eliminar cuenta" aria-label="Eliminar la cuenta de ${escapeHtml(account.display_name || account.email)}"><i class="fa-solid fa-trash-can"></i></button>`
        }
      </div>
    `;
  }

  function render() {
    onRender?.(pendingCount());
    if (!accounts.length) {
      listEl.innerHTML = `<p class="auth-hint">Todavía no hay cuentas.</p>`;
      return;
    }
    const pending = accounts.filter((a) => !a[field] && fromHere(a));
    const linked = accounts.filter((a) => a[field]);
    const others = accounts.filter((a) => !a[field] && !fromHere(a));
    listEl.innerHTML =
      (pending.length ? `<p class="accounts-admin-note">${pending.length} cuenta${pending.length === 1 ? "" : "s"} sin ligar</p>` : "") +
      [...pending, ...linked].map(rowMarkup).join("") +
      (others.length
        ? `<details class="accounts-admin-others">
             <summary>Registradas en ${otherLabel} (${others.length})</summary>
             ${others.map(rowMarkup).join("")}
           </details>`
        : "");
  }

  async function load() {
    accounts = await listAccounts();
    render();
  }

  listEl.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-account-delete]");
    if (!btn) return;
    const row = btn.closest(".account-admin-row");
    const account = accounts.find((a) => a.user_id === row.dataset.user);
    if (!account) return;
    const who = account.display_name ? `${account.display_name} (${account.email})` : account.email;
    if (!confirm(`¿Eliminar la cuenta de ${who}?

Ya no podrá iniciar sesión con ese correo (puede volver a registrarse). Su jugador, stats y foto NO se borran. No se puede deshacer.`)) return;
    run(btn, "Cuenta eliminada", async () => {
      try {
        await deleteAccount(account.user_id);
      } finally {
        await load();
        accountsBus.dispatchEvent(new CustomEvent("changed", { detail: sport }));
      }
    });
  });

  accountsBus.addEventListener("changed", (e) => {
    if (e.detail !== sport) load().catch(() => {});
  });

  listEl.addEventListener("change", (e) => {
    const row = e.target.closest(".account-admin-row");
    if (!row) return;
    const account = accounts.find((a) => a.user_id === row.dataset.user);
    let fields = null;
    let okMessage = "Guardado";
    if (e.target.matches("[data-account-player]")) {
      fields = { [field]: e.target.value || null };
      okMessage = e.target.value ? "Cuenta ligada" : "Cuenta desligada";
    } else if (e.target.matches("[data-account-admin]")) {
      fields = levelFields(e.target.value);
      okMessage = ADMIN_LEVELS.find(([v]) => v === e.target.value)?.[1] ?? "Guardado";
    }
    if (!fields) return;
    run(e.target, okMessage, async () => {
      try {
        await updateAccount(account.user_id, fields);
      } finally {
        await load();
      }
      if (account.user_id === getSession()?.user?.id) await refreshAccount();
    });
  });

  return {
    load,
    // Repinta (p. ej. si cambiaron los nombres de los jugadores).
    render: () => accounts.length && render(),
  };
}
