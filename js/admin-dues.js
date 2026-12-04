// admin.html → Pagos: estado de pago de la temporada actual (DUES_PAID en
// site_data), editable y se guarda directo en la base. Valores por jugador:
// true (pagado), false (pendiente) o la cantidad que lleva abonada.
import { ROSTER, DUES_FEE, GAME_COST, LEAGUE_FEE, PAYMENT_ACCOUNT, TEAM, CURRENT_SEASON, DUES_PAID } from "./data.js";
import { getDuesDetail } from "./db.js";
import { currentSeasonGames } from "./stats.js";
import { duesFlyer, openFlyer, shareButton } from "./flyers.js";
import { ordinalTemporada, escapeHtml } from "./ui.js";
import { saveSite, reloadSoftbol } from "./admin-data.js";

const listEl = document.getElementById("dues-admin-list");
const summaryEl = document.getElementById("dues-admin-summary");
const shareEl = document.getElementById("dues-admin-share");
const saveBtn = document.getElementById("save-dues-btn");

const money = (n) => `$${n.toLocaleString("es-MX")}`;

function rowMarkup(player, { status, raw }) {
  const kind = status === "saldo" ? "saldo" : status ? "paid" : "pending";
  const amount = typeof raw === "number" ? raw : "";
  return `
    <div class="dues-admin-row dues-admin-row--edit${kind === "saldo" ? " partial" : kind === "paid" ? " paid" : ""}" data-player="${player.id}">
      <span>#${escapeHtml(String(player.number ?? "-"))} ${escapeHtml(player.name)}</span>
      <span class="dues-admin-edit">
        <select data-dues-kind aria-label="Estado de ${escapeHtml(player.name)}">
          <option value="paid"${kind === "paid" ? " selected" : ""}>Pagado</option>
          <option value="saldo"${kind === "saldo" ? " selected" : ""}>Abonando</option>
          <option value="pending"${kind === "pending" ? " selected" : ""}>Pendiente</option>
        </select>
        <input type="number" min="0" step="50" data-dues-amount value="${amount}" placeholder="$" aria-label="Cantidad abonada" ${kind === "saldo" ? "" : "hidden"}>
      </span>
    </div>
  `;
}

// Recaudado, inscripción a la liga, juegos ya pagados (los jugados de la
// temporada, GAME_COST c/u, salen solos de GAMES) y lo que queda en caja.
function duesTotals(detail) {
  const amounts = [...detail.values()].map((d) => d.amount);
  const total = amounts.reduce((sum, a) => sum + (a ?? 0), 0);
  const unknown = amounts.filter((a) => a === null).length;
  const played = currentSeasonGames().length;
  const spent = played * GAME_COST;
  return { total, unknown, played, spent, left: total - LEAGUE_FEE - spent };
}

function summaryMarkup(detail) {
  const { total, unknown, played, spent, left } = duesTotals(detail);
  const more = GAME_COST ? Math.floor(Math.max(left, 0) / GAME_COST) : 0;
  const stat = (label, value, note = "") =>
    `<div class="dues-admin-stat"><span>${label}</span><strong>${value}</strong>${note ? `<small>${note}</small>` : ""}</div>`;
  return [
    stat("Recaudado", money(total), unknown ? `sin contar ${unknown} abono${unknown === 1 ? "" : "s"} sin cantidad` : `de ${money(ROSTER.length * DUES_FEE)}`),
    stat("Inscripción liga", money(LEAGUE_FEE)),
    stat("Juegos pagados", `${played} de ${TEAM.gamesInSeason ?? "?"}`, `${money(spent)} (${money(GAME_COST)} por juego)`),
    stat(
      "Restante",
      left < 0 ? `−${money(-left)}` : money(left),
      left < 0 ? "Recaudado − inscripción − juegos · falta dinero" : `Recaudado − inscripción − juegos · alcanza para ${more} juego${more === 1 ? "" : "s"} más`
    ),
  ].join("");
}

export function renderDues() {
  const detail = getDuesDetail(ROSTER.map((p) => p.id));
  summaryEl.innerHTML = summaryMarkup(detail);
  listEl.innerHTML = ROSTER.map((p) => rowMarkup(p, detail.get(p.id))).join("");
  if (!shareEl.hasChildNodes()) shareEl.append(shareButton(openDuesFlyer, "Imagen para el grupo"));
}

listEl.addEventListener("change", (e) => {
  const select = e.target.closest("[data-dues-kind]");
  if (!select) return;
  const row = select.closest(".dues-admin-row");
  const amount = row.querySelector("[data-dues-amount]");
  amount.hidden = select.value !== "saldo";
  if (!amount.hidden) amount.focus();
  row.classList.toggle("paid", select.value === "paid");
  row.classList.toggle("partial", select.value === "saldo");
});

// Lo que se guarda: la temporada actual completa (todos los del roster,
// explícitos) sin tocar las demás temporadas.
function collectSeason() {
  const season = {};
  for (const row of listEl.querySelectorAll(".dues-admin-row")) {
    const kind = row.querySelector("[data-dues-kind]").value;
    const amount = Number(row.querySelector("[data-dues-amount]").value) || 0;
    season[row.dataset.player] = kind === "paid" ? true : kind === "pending" ? false : amount > 0 ? amount : false;
  }
  return season;
}

export function initDues({ run }) {
  saveBtn.addEventListener("click", () =>
    run(saveBtn, "Pagos guardados", async () => {
      const all = JSON.parse(JSON.stringify(DUES_PAID));
      all[String(CURRENT_SEASON)] = collectSeason();
      await saveSite("DUES_PAID", all);
      await reloadSoftbol();
    })
  );
}

// Imagen tipo anuncio para el grupo de WhatsApp (js/flyers.js): totales +
// cada jugador con su cantidad. Primero los que ya pagaron, luego los que
// van abonando y al final los pendientes.
const STATUS_ORDER = (s) => (s === false ? 2 : s === "saldo" ? 1 : 0);
function openDuesFlyer() {
  const detail = getDuesDetail(ROSTER.map((p) => p.id));
  const { total, played, left } = duesTotals(detail);
  const rows = ROSTER.map((p) => ({ name: p.name, ...detail.get(p.id) })).sort(
    (a, b) => STATUS_ORDER(a.status) - STATUS_ORDER(b.status) || a.name.localeCompare(b.name, "es")
  );
  const today = new Date().toLocaleDateString("es-MX", { day: "numeric", month: "long" }).toUpperCase();
  const data = { dateLabel: `CORTE AL ${today}`, total, leagueFee: LEAGUE_FEE, duesFee: DUES_FEE, gameCost: GAME_COST, played, gamesInSeason: TEAM.gamesInSeason, left, rows, account: PAYMENT_ACCOUNT };
  // La cuenta también va en el texto, para que la puedan copiar.
  const a = PAYMENT_ACCOUNT;
  openFlyer(
    (format, color) => duesFlyer(data, format, color),
    "estado-de-pago",
    `Estado de pago · ${ordinalTemporada(CURRENT_SEASON)} Temporada\n\n${a.bank}\nNombre: ${a.name}\nCuenta CLABE: ${a.clabe}`
  );
}
