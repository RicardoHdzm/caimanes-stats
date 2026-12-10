// admin.html → Fútbol → Jugadores: formulario normal (antes era un editor
// de JSON). Nombre, número (los ocupados salen bloqueados), posición,
// capitán, su jugador del sóftbol (medalla "Two-Way") y temporadas. El ID
// sale solo del nombre ("carlos-borboa") y no se toca. Las llaves que el
// formulario no conoce (foto, cumpleaños, canción...) se conservan al
// guardar. Tabla fc_players (ver js/fc/data.js para el formato).
import { PLAYERS } from "./data.js";
import { FC_POSITIONS } from "./fc/data.js";
import { currentSeason } from "./fc/stats.js";
import { escapeHtml } from "./ui.js";
import { listRows, saveRow, deleteRow, nextSort, reloadFc } from "./admin-data.js";

const POSITIONS = [
  ["POR", "Portero"],
  ["DEF", "Defensa"],
  ["MED", "Medio"],
  ["DEL", "Delantero"],
];
const JERSEYS = [...Array.from({ length: 10 }, (_, i) => `0${i}`), ...Array.from({ length: 99 }, (_, i) => String(i + 1))];

const normalize = (s) => (s ?? "").normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const slug = (s) => normalize(s).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const label = (d) => `${d.number != null && d.number !== "" ? `#${d.number} ` : ""}${d.name ?? "?"}`;

// "00"–"09" se quedan como texto; los demás, número.
function parseNumber(raw) {
  if (raw === "") return null;
  return /^0\d$/.test(raw) ? raw : Number(raw);
}

function markup() {
  return `
    <div class="admin-game-top">
      <label class="game-select-label">Jugador
        <select data-fcp-select><option value="">— Nuevo jugador —</option></select>
      </label>
    </div>
    <form class="admin-form admin-game-form" data-fcp-form>
      <fieldset class="admin-fieldset">
        <legend>Datos</legend>
        <div class="admin-grid">
          <label class="admin-span-2">Nombre<input type="text" name="name" required placeholder="Nombre y apellido" autocomplete="off" /></label>
          <label>Número<select name="number"></select></label>
          <label>Posición
            <select name="position">
              <option value="">Sin definir</option>
              ${POSITIONS.map(([v, text]) => `<option value="${v}">${escapeHtml(FC_POSITIONS[v] ?? text)}</option>`).join("")}
            </select>
          </label>
          <label class="playoff-final-label"><input type="checkbox" name="captain" /> Capitán</label>
        </div>
      </fieldset>
      <fieldset class="admin-fieldset">
        <legend>¿También juega sóftbol?</legend>
        <div class="admin-grid">
          <label class="admin-span-2">Su jugador del sóftbol<select name="softbolId"></select></label>
        </div>
      </fieldset>
      <fieldset class="admin-fieldset">
        <legend>Temporadas</legend>
        <div class="seasons-admin-checks" data-fcp-seasons></div>
      </fieldset>
    </form>
    <div class="admin-save-row">
      <button type="button" class="generate-btn save-btn" data-fcp-save><i class="fa-solid fa-floppy-disk"></i> Guardar jugador</button>
      <button type="button" class="generate-btn danger-btn" data-fcp-delete hidden><i class="fa-solid fa-trash"></i> Borrar jugador</button>
    </div>
  `;
}

export function createFcPlayersEditor(container, { run }) {
  container.innerHTML = markup();
  const $ = (sel) => container.querySelector(sel);
  const select = $("[data-fcp-select]");
  const form = $("[data-fcp-form]");
  const field = (name) => form.elements[name];
  const seasonsEl = $("[data-fcp-seasons]");
  const saveBtn = $("[data-fcp-save]");
  const deleteBtn = $("[data-fcp-delete]");
  let rows = [];

  const current = () => rows.find((r) => r.id === select.value) ?? null;

  function numberOptions(mine) {
    const takenBy = new Map(rows.filter((r) => r.id !== select.value && r.data.number != null && r.data.number !== "").map((r) => [String(r.data.number), r.data.name]));
    return (
      `<option value="">Sin número</option>` +
      JERSEYS.map((n) => {
        const owner = n === mine ? null : takenBy.get(n);
        return `<option value="${n}"${n === mine ? " selected" : ""}${owner ? " disabled" : ""}>#${n}${owner ? ` — ${escapeHtml(owner)}` : ""}</option>`;
      }).join("")
    );
  }

  function softbolOptions(mine) {
    const linked = new Set(rows.filter((r) => r.id !== select.value && r.data.softbolId).map((r) => r.data.softbolId));
    return (
      `<option value="">No juega sóftbol</option>` +
      [...PLAYERS]
        .sort((a, b) => a.name.localeCompare(b.name, "es"))
        .filter((p) => p.id === mine || !linked.has(p.id))
        .map((p) => `<option value="${escapeHtml(p.id)}"${p.id === mine ? " selected" : ""}>${escapeHtml(p.name)}</option>`)
        .join("")
    );
  }

  function seasonChecks(mine) {
    const total = Math.max(currentSeason(), ...mine);
    return Array.from({ length: total }, (_, i) => i + 1)
      .map((n) => `<label class="season-check"><input type="checkbox" data-season="${n}" ${mine.includes(n) ? "checked" : ""}>${n}</label>`)
      .join("");
  }

  function fill() {
    const row = current();
    const d = row?.data ?? {};
    field("name").value = d.name ?? "";
    field("number").innerHTML = numberOptions(d.number != null ? String(d.number) : "");
    field("position").value = POSITIONS.some(([v]) => v === d.position) ? d.position : "";
    field("captain").checked = !!d.captain;
    field("softbolId").innerHTML = softbolOptions(d.softbolId ?? "");
    seasonsEl.innerHTML = seasonChecks(row ? (d.seasons ?? [1]) : [currentSeason()]);
    deleteBtn.hidden = !row;
  }

  // Jugador nuevo con el mismo nombre que uno del sóftbol: se sugiere ligarlo.
  field("name").addEventListener("change", () => {
    if (current() || field("softbolId").value) return;
    const match = PLAYERS.find((p) => normalize(p.name) === normalize(field("name").value));
    if (match && [...field("softbolId").options].some((o) => o.value === match.id)) field("softbolId").value = match.id;
  });

  async function load(keep = select.value) {
    rows = await listRows("fc_players");
    const sorted = [...rows].sort((a, b) => (Number(a.data.number) || 999) - (Number(b.data.number) || 999) || String(a.data.name).localeCompare(String(b.data.name), "es"));
    select.innerHTML = `<option value="">— Nuevo jugador —</option>` + sorted.map((r) => `<option value="${escapeHtml(r.id)}">${escapeHtml(label(r.data))}</option>`).join("");
    select.value = rows.some((r) => r.id === keep) ? keep : "";
    fill();
  }

  function newId(name) {
    const base = slug(name) || "jugador";
    let id = base;
    for (let i = 2; rows.some((r) => r.id === id); i++) id = `${base}-${i}`;
    return id;
  }

  select.addEventListener("change", fill);

  saveBtn.addEventListener("click", () =>
    run(saveBtn, "Jugador guardado", async () => {
      const row = current();
      const name = field("name").value.trim().replace(/\s+/g, " ");
      if (!name) throw new Error("Falta el nombre.");
      const data = row ? structuredClone(row.data) : {};
      data.name = name;
      data.number = parseNumber(field("number").value);
      data.position = field("position").value || null;
      if (field("captain").checked) data.captain = true;
      else delete data.captain;
      if (field("softbolId").value) data.softbolId = field("softbolId").value;
      else delete data.softbolId;
      data.seasons = [...seasonsEl.querySelectorAll("input:checked")].map((cb) => Number(cb.dataset.season));
      if (!data.seasons.length) throw new Error("Marca al menos una temporada.");
      const id = row?.id ?? newId(name);
      await saveRow("fc_players", id, data, row ? {} : { sort: await nextSort("fc_players") });
      await reloadFc();
      await load(id);
    })
  );

  deleteBtn.addEventListener("click", () => {
    const row = current();
    if (!row || !confirm(`¿Borrar a ${row.data.name}? Se guarda una copia en el historial de la base. Sus goles y partidos se quedan, pero ya no saldrá en la plantilla.`)) return;
    run(deleteBtn, "Jugador borrado", async () => {
      await deleteRow("fc_players", row.id);
      await reloadFc();
      await load("");
    });
  });

  fill();
  return { load, discard: fill };
}
