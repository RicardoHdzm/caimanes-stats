// Admin → Fútbol → Partidos: formulario para crear / editar un partido
// (tabla fc_matches), con los mismos estilos que el del sóftbol. Formato de
// un partido en js/fc/data.js (FC_MATCHES). Las llaves que el formulario no
// conoce se conservan al guardar.
import { FC_PLAYERS } from "./fc/data.js";
import { escapeHtml } from "./ui.js";
import { listRows, saveRow, deleteRow, nextSort, reloadFc } from "./admin-data.js";

const OWN_GOAL = "og";
// Posición en ESE partido (match.positions[id]); la del perfil es solo la
// sugerencia para los partidos viejos que no la traen.
const MATCH_POSITIONS = [
  ["POR", "Portero"],
  ["DEF", "Defensa"],
  ["MED", "Mediocampista"],
  ["DEL", "Delantero"],
]; // gol que nos regaló el rival (ver playerName en js/fc/stats.js)

function markup() {
  return `
    <div class="admin-game-top">
      <label class="game-select-label">Partido
        <select data-fc-select><option value="">— Nuevo partido —</option></select>
      </label>
    </div>
    <form class="admin-form admin-game-form" data-fc-form>
      <fieldset class="admin-fieldset">
        <legend>Datos del partido</legend>
        <div class="admin-grid">
          <label>Jornada (opcional)<input type="number" name="matchday" min="1" /></label>
          <label>Fecha<input type="date" name="date" required /></label>
          <label>Hora (opcional)<input type="time" name="time" /></label>
          <label class="admin-span-2">Rival<input type="text" name="opponent" required /></label>
          <label class="admin-span-2">Cancha (opcional)<input type="text" name="venue" /></label>
          <label>Temporada<input type="number" name="season" min="1" /></label>
          <label>Liguilla (opcional)
            <select name="round">
              <option value="">— Temporada regular —</option>
              <option>Octavos de final</option>
              <option>Cuartos de final</option>
              <option>Semifinal</option>
              <option>Final</option>
            </select>
          </label>
          <label class="admin-span-2">Video de YouTube (opcional)<input type="url" name="vlogUrl" placeholder="https://youtu.be/…" /></label>
        </div>
      </fieldset>
      <!-- El ID se pone solo (m12, m13...): casi nunca hay que tocarlo. -->
      <details class="admin-advanced">
        <summary>Avanzado</summary>
        <div class="admin-grid">
          <label>ID (único)<input type="text" name="id" required pattern="[A-Za-z0-9_\\-]+" /></label>
        </div>
      </details>
      <fieldset class="admin-fieldset">
        <legend>Marcador</legend>
        <div class="admin-grid">
          <label>¿Ya se jugó?
            <select name="played" data-fc-played>
              <option value="yes">Sí</option>
              <option value="no">No todavía</option>
            </select>
          </label>
          <label>MVP (opcional; sin él, lo votan los jugadores)
            <select name="mvp" data-fc-mvp></select>
          </label>
          <label data-fc-score>Goles nosotros<input type="number" name="goalsFor" min="0" /></label>
          <label data-fc-score>Goles rival<input type="number" name="goalsAgainst" min="0" /></label>
        </div>
      </fieldset>
    </form>

    <div data-fc-played-only>
      <h3>Alineación (quién jugó y en qué posición)</h3>
      <div class="fc-lineup-admin" data-fc-lineup></div>

      <h3>Goles</h3>
      <div class="rows-table-wrap">
        <table class="rows-table">
          <thead><tr><th><span class="th-abbr">Anotó</span></th><th><span class="th-abbr">Asistencia</span></th><th><span class="th-abbr">Min</span><span class="th-full">opcional</span></th><th></th></tr></thead>
          <tbody data-fc-goals></tbody>
        </table>
      </div>
      <button type="button" class="add-row-btn" data-fc-add-goal><i class="fa-solid fa-plus"></i> Agregar gol</button>

      <h3>Tarjetas</h3>
      <div class="rows-table-wrap">
        <table class="rows-table">
          <thead><tr><th><span class="th-abbr">Jugador</span></th><th><span class="th-abbr">Tarjeta</span></th><th><span class="th-abbr">Min</span><span class="th-full">opcional</span></th><th></th></tr></thead>
          <tbody data-fc-cards></tbody>
        </table>
      </div>
      <button type="button" class="add-row-btn" data-fc-add-card><i class="fa-solid fa-plus"></i> Agregar tarjeta</button>
    </div>

    <div class="admin-save-row">
      <button type="button" class="generate-btn save-btn" data-fc-save><i class="fa-solid fa-floppy-disk"></i> Guardar partido</button>
      <button type="button" class="generate-btn danger-btn" data-fc-delete hidden><i class="fa-solid fa-trash"></i> Borrar partido</button>
    </div>
  `;
}

const roster = () =>
  [...FC_PLAYERS].sort((a, b) => (Number(a.number) || 999) - (Number(b.number) || 999) || a.name.localeCompare(b.name));
const playerLabel = (p) => `${p.number != null && p.number !== "" ? `#${p.number} ` : ""}${p.name}`;

function playerOptions(selected, { empty = "—", ownGoal = false } = {}) {
  const opts = [`<option value="">${empty}</option>`];
  if (ownGoal) opts.push(`<option value="${OWN_GOAL}"${selected === OWN_GOAL ? " selected" : ""}>Autogol del rival</option>`);
  for (const p of roster()) {
    opts.push(`<option value="${escapeHtml(p.id)}"${p.id === selected ? " selected" : ""}>${escapeHtml(playerLabel(p))}</option>`);
  }
  // Alguien que ya no está en la plantilla: se conserva tal cual.
  if (selected && selected !== OWN_GOAL && !FC_PLAYERS.some((p) => p.id === selected)) {
    opts.push(`<option value="${escapeHtml(selected)}" selected>${escapeHtml(selected)}</option>`);
  }
  return opts.join("");
}

const toInt = (raw) => {
  const s = String(raw ?? "").trim();
  return s === "" ? null : Math.trunc(Number(s));
};

export function createFcMatchesEditor(container, { run }) {
  container.innerHTML = markup();
  const $ = (sel) => container.querySelector(sel);
  const select = $("[data-fc-select]");
  const form = $("[data-fc-form]");
  const field = (name) => form.elements[name];
  const playedSel = $("[data-fc-played]");
  const mvpSel = $("[data-fc-mvp]");
  const lineupEl = $("[data-fc-lineup]");
  const goalsBody = $("[data-fc-goals]");
  const cardsBody = $("[data-fc-cards]");
  const saveBtn = $("[data-fc-save]");
  const deleteBtn = $("[data-fc-delete]");
  let rows = [];

  function nextId() {
    const nums = rows.map((r) => Number(String(r.id).replace(/^\D+/, ""))).filter(Number.isFinite);
    const prefix = rows[0]?.id.match(/^\D+/)?.[0] ?? "m";
    return `${prefix}${(nums.length ? Math.max(...nums) : 0) + 1}`;
  }

  function syncPlayed() {
    const played = playedSel.value === "yes";
    for (const el of container.querySelectorAll("[data-fc-score]")) el.hidden = !played;
    $("[data-fc-played-only]").hidden = !played;
  }

  function removeBtn(tr) {
    tr.querySelector(".remove-row-btn").addEventListener("click", () => tr.remove());
  }

  function addGoal(g = {}) {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><select data-k="player">${playerOptions(g.player, { empty: "— Elige —", ownGoal: true })}</select></td>
      <td><select data-k="assist">${playerOptions(g.assist, { empty: "Sin asistencia" })}</select></td>
      <td><input data-k="minute" type="number" min="0" max="130" value="${g.minute ?? ""}" /></td>
      <td><button type="button" class="remove-row-btn" title="Quitar"><i class="fa-solid fa-xmark"></i></button></td>`;
    removeBtn(tr);
    goalsBody.appendChild(tr);
  }

  function addCard(c = {}) {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><select data-k="player">${playerOptions(c.player, { empty: "— Elige —" })}</select></td>
      <td><select data-k="type">
        <option value="yellow"${c.type !== "red" ? " selected" : ""}>Amarilla</option>
        <option value="red"${c.type === "red" ? " selected" : ""}>Roja</option>
      </select></td>
      <td><input data-k="minute" type="number" min="0" max="130" value="${c.minute ?? ""}" /></td>
      <td><button type="button" class="remove-row-btn" title="Quitar"><i class="fa-solid fa-xmark"></i></button></td>`;
    removeBtn(tr);
    cardsBody.appendChild(tr);
  }

  function fill() {
    const row = rows.find((r) => r.id === select.value);
    const m = row?.data ?? {};
    field("id").value = row ? row.id : nextId();
    field("id").readOnly = !!row;
    field("date").value = m.date ?? "";
    field("time").value = m.time ?? "";
    field("opponent").value = m.opponent ?? "";
    field("venue").value = m.venue ?? "";
    field("matchday").value = m.matchday ?? "";
    // Partido nuevo: la temporada del más reciente (o la 1ª).
    field("season").value = m.season ?? (row ? 1 : Math.max(1, ...rows.map((r) => Number(r.data.season) || 1)));
    field("round").value = m.round ?? "";
    field("vlogUrl").value = m.vlogUrl ?? "";
    const played = m.goalsFor != null && m.goalsAgainst != null;
    playedSel.value = row && !played ? "no" : "yes";
    field("goalsFor").value = m.goalsFor ?? "";
    field("goalsAgainst").value = m.goalsAgainst ?? "";
    mvpSel.innerHTML = playerOptions(m.mvp, { empty: "— Ninguno —" });
    const lineup = new Set(m.lineup ?? []);
    const positionOf = (p) => {
      if (!lineup.has(p.id)) return "";
      const pos = m.positions?.[p.id] ?? p.position;
      return MATCH_POSITIONS.some(([v]) => v === pos) ? pos : "MED";
    };
    lineupEl.innerHTML = roster().length
      ? roster()
          .map((p) => {
            const pos = positionOf(p);
            return `<label class="fc-lineup-admin-row${pos ? " is-in" : ""}">
              <span>${escapeHtml(playerLabel(p))}</span>
              <select data-player="${escapeHtml(p.id)}">
                <option value="">No jugó</option>
                ${MATCH_POSITIONS.map(([v, text]) => `<option value="${v}"${v === pos ? " selected" : ""}>${text}</option>`).join("")}
              </select>
            </label>`;
          })
          .join("")
      : `<p class="auth-hint">Todavía no hay jugadores en la plantilla.</p>`;
    goalsBody.innerHTML = "";
    cardsBody.innerHTML = "";
    for (const g of m.goals ?? []) addGoal(g);
    for (const c of m.cards ?? []) addCard(c);
    deleteBtn.hidden = !row;
    syncPlayed();
  }

  function buildMatch() {
    if (!form.reportValidity()) throw new Error("Faltan datos del partido (fecha y rival).");
    const id = field("id").value.trim();
    if (!/^[A-Za-z0-9_-]+$/.test(id)) throw new Error("El ID solo puede llevar letras, números, - y _ (sin espacios).");
    const existing = rows.find((r) => r.id === id);
    if (!select.value && existing) throw new Error(`Ya existe "${id}". Elígelo arriba para editarlo.`);

    const played = playedSel.value === "yes";
    const goalsFor = played ? toInt(field("goalsFor").value) : null;
    const goalsAgainst = played ? toInt(field("goalsAgainst").value) : null;
    if (played && (goalsFor == null || goalsAgainst == null)) {
      throw new Error('Pon el marcador (o elige "No todavía" si aún no se juega).');
    }

    const goals = played
      ? [...goalsBody.querySelectorAll("tr")]
          .map((tr) => ({
            player: tr.querySelector('[data-k="player"]').value,
            assist: tr.querySelector('[data-k="assist"]').value,
            minute: toInt(tr.querySelector('[data-k="minute"]').value),
          }))
          .filter((g) => g.player)
          .map((g) => ({
            player: g.player,
            ...(g.assist && g.assist !== g.player ? { assist: g.assist } : {}),
            ...(g.minute != null ? { minute: g.minute } : {}),
          }))
      : [];
    if (played && goals.length > goalsFor) {
      throw new Error(`Hay ${goals.length} goles capturados pero el marcador dice ${goalsFor}.`);
    }
    const cards = played
      ? [...cardsBody.querySelectorAll("tr")]
          .map((tr) => ({
            player: tr.querySelector('[data-k="player"]').value,
            type: tr.querySelector('[data-k="type"]').value,
            minute: toInt(tr.querySelector('[data-k="minute"]').value),
          }))
          .filter((c) => c.player)
          .map((c) => ({ player: c.player, type: c.type, ...(c.minute != null ? { minute: c.minute } : {}) }))
      : [];
    const picked = played ? [...lineupEl.querySelectorAll("select[data-player]")].filter((el) => el.value) : [];
    const lineup = picked.map((el) => el.dataset.player);
    const positions = Object.fromEntries(picked.map((el) => [el.dataset.player, el.value]));
    const mvp = mvpSel.value;

    const data = {
      ...(existing?.data ?? {}),
      date: field("date").value,
      time: field("time").value,
      opponent: field("opponent").value.trim(),
      venue: field("venue").value.trim(),
      matchday: toInt(field("matchday").value),
      goalsFor,
      goalsAgainst,
      goals,
      cards,
      lineup,
      positions,
    };
    if (mvp) data.mvp = mvp;
    else delete data.mvp;
    data.season = toInt(field("season").value) || 1;
    const round = field("round").value;
    if (round) data.round = round;
    else delete data.round;
    const vlogUrl = field("vlogUrl").value.trim();
    if (vlogUrl) data.vlogUrl = vlogUrl;
    else delete data.vlogUrl;
    return { id, data, existing };
  }

  async function load(keep = select.value) {
    rows = await listRows("fc_matches");
    // Más recientes arriba.
    const sorted = [...rows].sort((a, b) => String(b.data.date ?? "").localeCompare(String(a.data.date ?? "")));
    select.innerHTML =
      `<option value="">— Nuevo partido —</option>` +
      sorted
        .map((r) => `<option value="${escapeHtml(r.id)}">${escapeHtml(`${r.data.date || "?"} vs ${r.data.opponent || "?"}`)}</option>`)
        .join("");
    select.value = rows.some((r) => r.id === keep) ? keep : "";
    fill();
  }

  select.addEventListener("change", fill);
  lineupEl.addEventListener("change", (e) => {
    if (e.target.matches("select[data-player]")) e.target.closest(".fc-lineup-admin-row").classList.toggle("is-in", !!e.target.value);
  });
  playedSel.addEventListener("change", syncPlayed);
  $("[data-fc-add-goal]").addEventListener("click", () => addGoal());
  $("[data-fc-add-card]").addEventListener("click", () => addCard());

  saveBtn.addEventListener("click", () =>
    run(saveBtn, "Partido guardado", async () => {
      const { id, data, existing } = buildMatch();
      await saveRow("fc_matches", id, data, existing ? {} : { sort: await nextSort("fc_matches") });
      await reloadFc();
      await load(id);
    })
  );

  deleteBtn.addEventListener("click", () => {
    const id = select.value;
    const row = rows.find((r) => r.id === id);
    if (!row || !confirm(`¿Borrar el partido vs ${row.data.opponent || id}? Se guarda una copia en el historial de la base.`)) return;
    run(deleteBtn, "Partido borrado", async () => {
      await deleteRow("fc_matches", id);
      await reloadFc();
      await load("");
    });
  });

  fill();
  // Al cambiar los datos (p. ej. jugadores nuevos) se repinta solo un
  // partido nuevo que no se esté capturando, para no perder lo escrito.
  return {
    load,
    discard: fill,
    // Abre un partido (o uno nuevo con id ""), p. ej. desde "Hoy".
    open: (id) => {
      select.value = rows.some((r) => r.id === id) ? id : "";
      fill();
    },
    render: () => {
      if (!select.value && !container.contains(document.activeElement)) fill();
    },
  };
}
