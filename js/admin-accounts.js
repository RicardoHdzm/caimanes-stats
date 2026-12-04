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
import { getSession, refreshAccount } from "./auth.js";
import { listAccounts, updateAccount, deleteAccount } from "./admin-data.js";

// Las dos listas (sóftbol y fútbol) muestran las mismas cuentas: si una
// cambia algo (borrar), la otra se vuelve a cargar.
const accountsBus = new EventTarget();

const dateLabel = (iso) => new Date(iso).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });

// listEl: contenedor; sport: "softbol" | "futbol"; field: columna de
// accounts; players(): jugadores de ese deporte (lista actual); run: ver
// admin.js.
export function createAccountsSection({ listEl, sport, field, players, run }) {
  let accounts = [];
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
          <span>${escapeHtml(account.email)} · ${dateLabel(account.created_at)}</span>
        </div>
        <select data-account-player aria-label="Jugador de ${escapeHtml(account.display_name || account.email)}">${playerOptions(account)}</select>
        <label class="account-admin-flag"><input type="checkbox" data-account-admin${account.is_admin ? " checked" : ""}${me ? ' disabled title="No puedes quitarte el admin a ti mismo"' : ""}> Admin</label>
        ${
          me
            ? ""
            : `<button type="button" class="account-admin-delete" data-account-delete title="Eliminar cuenta" aria-label="Eliminar la cuenta de ${escapeHtml(account.display_name || account.email)}"><i class="fa-solid fa-trash-can"></i></button>`
        }
      </div>
    `;
  }

  function render() {
    if (!accounts.length) {
      listEl.innerHTML = `<p class="auth-hint">Todavía no hay cuentas.</p>`;
      return;
    }
    const fromHere = (a) => !a.signup_sport || a.signup_sport === sport;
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
      fields = { is_admin: e.target.checked };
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
