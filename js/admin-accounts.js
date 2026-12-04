// admin.html → Cuentas: cada quien crea su cuenta en el sitio (#/cuenta) y
// aquí se liga a su jugador. Sin jugador ligado la cuenta no puede votar MVP
// ni editar un perfil. Cada cambio se guarda al momento.
import { PLAYERS, CURRENT_SEASON } from "./data.js";
import { escapeHtml } from "./ui.js";
import { getSession, refreshAccount } from "./auth.js";
import { listAccounts, updateAccount } from "./admin-data.js";

const listEl = document.getElementById("accounts-admin-list");
let accounts = [];
let runAction = null;

const dateLabel = (iso) => new Date(iso).toLocaleDateString("es-MX", { day: "numeric", month: "short", year: "numeric" });

function playerOptions(account) {
  const takenByOthers = new Set(accounts.filter((a) => a.user_id !== account.user_id && a.player_id).map((a) => a.player_id));
  const players = PLAYERS.filter((p) => !takenByOthers.has(p.id)).sort(
    (a, b) =>
      Number(!!b.seasons?.includes(CURRENT_SEASON)) - Number(!!a.seasons?.includes(CURRENT_SEASON)) ||
      a.name.localeCompare(b.name, "es")
  );
  return (
    `<option value="">— Sin ligar —</option>` +
    players
      .map(
        (p) =>
          `<option value="${p.id}"${p.id === account.player_id ? " selected" : ""}>#${escapeHtml(String(p.number ?? "-"))} ${escapeHtml(p.name)}</option>`
      )
      .join("")
  );
}

function rowMarkup(account) {
  const me = account.user_id === getSession()?.user?.id;
  return `
    <div class="account-admin-row${account.player_id ? "" : " pending"}" data-user="${account.user_id}">
      <div class="account-admin-who">
        <strong>${escapeHtml(account.display_name || "(sin nombre)")}${me ? " · tú" : ""}</strong>
        <span>${escapeHtml(account.email)} · ${dateLabel(account.created_at)}</span>
      </div>
      <select data-account-player aria-label="Jugador de ${escapeHtml(account.display_name || account.email)}">${playerOptions(account)}</select>
      <label class="account-admin-flag"><input type="checkbox" data-account-admin${account.is_admin ? " checked" : ""}${me ? " disabled title=\"No puedes quitarte el admin a ti mismo\"" : ""}> Admin</label>
    </div>
  `;
}

function render() {
  if (!accounts.length) {
    listEl.innerHTML = `<p class="auth-hint">Todavía no hay cuentas.</p>`;
    return;
  }
  // Las pendientes (sin jugador) primero.
  const sorted = [...accounts].sort((a, b) => Number(!!a.player_id) - Number(!!b.player_id));
  const pending = sorted.filter((a) => !a.player_id).length;
  listEl.innerHTML =
    (pending ? `<p class="accounts-admin-note">${pending} cuenta${pending === 1 ? "" : "s"} sin ligar</p>` : "") +
    sorted.map(rowMarkup).join("");
}

export async function loadAccounts() {
  accounts = await listAccounts();
  render();
}

export function initAccounts({ run }) {
  runAction = run;
  listEl.addEventListener("change", (e) => {
    const row = e.target.closest(".account-admin-row");
    if (!row) return;
    const account = accounts.find((a) => a.user_id === row.dataset.user);
    const fields = e.target.matches("[data-account-player]")
      ? { player_id: e.target.value || null }
      : e.target.matches("[data-account-admin]")
        ? { is_admin: e.target.checked }
        : null;
    if (!fields) return;
    runAction(e.target, fields.player_id !== undefined ? (fields.player_id ? "Cuenta ligada" : "Cuenta desligada") : "Guardado", async () => {
      try {
        await updateAccount(account.user_id, fields);
      } finally {
        await loadAccounts();
      }
      if (account.user_id === getSession()?.user?.id) await refreshAccount();
    });
  });
}

// Para repintar los nombres si cambian los jugadores.
export function renderAccounts() {
  if (accounts.length) render();
}
