// admin.html → Fútbol → Pagos. Independiente del sóftbol: cuota propia
// (FC_DUES_FEE) y estado por jugador de la temporada actual del fútbol
// (FC_DUES_PAID[FC_TEAM.season]). Valores: true (pagado), false (pendiente)
// o la cantidad abonada; quien no aparece cuenta como pendiente.
import { FC_PLAYERS, FC_TEAM, FC_DUES_PAID, FC_DUES_FEE } from "./fc/data.js";
import { escapeHtml } from "./ui.js";
import { saveSite, reloadFc } from "./admin-data.js";

const listEl = document.getElementById("fc-dues-list");
const summaryEl = document.getElementById("fc-dues-summary");
const feeInput = document.getElementById("fc-dues-fee");
const saveBtn = document.getElementById("save-fc-dues-btn");

const money = (n) => `$${n.toLocaleString("es-MX")}`;
const seasonKey = () => String(FC_TEAM.season ?? "1");
const byNumber = (a, b) => (Number(a.number) || 999) - (Number(b.number) || 999) || a.name.localeCompare(b.name, "es");

function kindOf(raw) {
  if (raw === true) return "paid";
  if (typeof raw === "number" && raw > 0) return "saldo";
  return "pending";
}

function rowMarkup(player, raw) {
  const kind = kindOf(raw);
  return `
    <div class="dues-admin-row dues-admin-row--edit${kind === "saldo" ? " partial" : kind === "paid" ? " paid" : ""}" data-player="${escapeHtml(player.id)}">
      <span>${player.number != null && player.number !== "" ? `#${escapeHtml(String(player.number))} ` : ""}${escapeHtml(player.name)}</span>
      <span class="dues-admin-edit">
        <select data-dues-kind aria-label="Estado de ${escapeHtml(player.name)}">
          <option value="paid"${kind === "paid" ? " selected" : ""}>Pagado</option>
          <option value="saldo"${kind === "saldo" ? " selected" : ""}>Abonando</option>
          <option value="pending"${kind === "pending" ? " selected" : ""}>Pendiente</option>
        </select>
        <input type="number" min="0" step="50" data-dues-amount value="${kind === "saldo" ? raw : ""}" placeholder="$" aria-label="Cantidad abonada" ${kind === "saldo" ? "" : "hidden"}>
      </span>
    </div>
  `;
}

function summaryMarkup(season) {
  const fee = Number(FC_DUES_FEE) || 0;
  let total = 0;
  let paid = 0;
  for (const p of FC_PLAYERS) {
    const raw = season[p.id];
    if (raw === true) {
      total += fee;
      paid++;
    } else if (typeof raw === "number") total += raw;
  }
  const stat = (label, value, note = "") =>
    `<div class="dues-admin-stat"><span>${label}</span><strong>${value}</strong>${note ? `<small>${note}</small>` : ""}</div>`;
  return [
    stat("Recaudado", money(total), fee ? `de ${money(FC_PLAYERS.length * fee)}` : "pon la cuota para ver el total"),
    stat("Pagaron completo", `${paid} de ${FC_PLAYERS.length}`),
  ].join("");
}

export function renderFcDues() {
  const season = FC_DUES_PAID[seasonKey()] ?? {};
  if (document.activeElement !== feeInput) feeInput.value = FC_DUES_FEE || "";
  summaryEl.innerHTML = summaryMarkup(season);
  listEl.innerHTML = FC_PLAYERS.length
    ? [...FC_PLAYERS].sort(byNumber).map((p) => rowMarkup(p, season[p.id])).join("")
    : `<p class="auth-hint">Todavía no hay jugadores de fútbol.</p>`;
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

function collectSeason() {
  const season = {};
  for (const row of listEl.querySelectorAll(".dues-admin-row")) {
    const kind = row.querySelector("[data-dues-kind]").value;
    const amount = Number(row.querySelector("[data-dues-amount]").value) || 0;
    season[row.dataset.player] = kind === "paid" ? true : kind === "pending" ? false : amount > 0 ? amount : false;
  }
  return season;
}

export function initFcDues({ run }) {
  saveBtn.addEventListener("click", () =>
    run(saveBtn, "Pagos guardados", async () => {
      const all = JSON.parse(JSON.stringify(FC_DUES_PAID));
      all[seasonKey()] = collectSeason();
      await saveSite("FC_DUES_PAID", all);
      const fee = Number(feeInput.value) || 0;
      if (fee !== (Number(FC_DUES_FEE) || 0)) await saveSite("FC_DUES_FEE", fee);
      await reloadFc();
    })
  );
}
