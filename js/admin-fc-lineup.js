// Generador de alineación de CAIMANES FC (admin.html → Fútbol → Alineación).
// Igual que el del sóftbol (js/lineup-tool.js): se marca a quien vino, se le
// elige posición para ese partido y se arma la alineación de fútbol 8 con el
// mismo motor de la Alineación ideal (idealLineup en js/fc/alineacion.js),
// pero solo con ellos. La formación se elige sola o se fija a mano. Lo último
// se guarda en este navegador; se comparte como imagen o como texto.
import { FC_PLAYERS, FC_POSITIONS } from "./fc/data.js";
import { idealLineup, FORMATIONS, PITCH_SVG, pitchSpot, lineupSpots, listRow } from "./fc/alineacion.js";
import { shareRow, shareLineup } from "./fc/share.js";
import { escapeHtml, renderAvatar } from "./ui.js";

const STORAGE_KEY = "caimanes-fc-lineup-tool";
const POSITIONS = ["POR", "DEF", "MED", "DEL"];
const ORDER = ["POR", "DEF", "MED", "DEL"];

// playerId -> posición de este partido ("" = que decida el motor).
const selection = new Map();
let formationName = "";
let generated = false;

function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: 1, selection: [...selection], formation: formationName, generated }));
  } catch {}
}

function load() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "null");
    if (!saved || saved.v !== 1) return;
    const ids = new Set(FC_PLAYERS.map((p) => p.id));
    for (const [id, pos] of saved.selection ?? []) if (ids.has(id)) selection.set(id, pos ?? "");
    formationName = FORMATIONS.some((f) => f.name === saved.formation) ? saved.formation : "";
    generated = !!saved.generated && selection.size > 0;
  } catch {}
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand("copy");
    ta.remove();
    return ok;
  }
}

function whatsappText(formation, lines, bench) {
  const names = (list) => list.map((e) => e.player.name).join(", ") || "—";
  const out = [`⚽ Alineación — Caimanes F.C. (${formation.name})`, ""];
  for (const pos of ORDER) out.push(`${pos}: ${names(lines[pos])}`);
  if (bench.length) out.push("", `Reservas: ${names(bench)}`);
  return out.join("\n");
}

export function renderFcLineupTool(root) {
  load();
  const roster = [...FC_PLAYERS].sort((a, b) => a.name.localeCompare(b.name, "es"));

  root.innerHTML = `
    <div class="lu-toolbar">
      <button type="button" class="lu-chip-btn" data-act="all"><i class="fa-solid fa-check-double" aria-hidden="true"></i> Todos</button>
      <button type="button" class="lu-chip-btn" data-act="none"><i class="fa-solid fa-xmark" aria-hidden="true"></i> Ninguno</button>
      <label class="fc-lu-formation">Formación
        <select class="lu-card-pos">
          <option value="">Automática</option>
          ${FORMATIONS.map((f) => `<option value="${f.name}">${f.name}</option>`).join("")}
        </select>
      </label>
    </div>
    <div class="lu-grid"></div>
    <section class="lu-result"></section>
    <div class="lu-bar">
      <div class="lu-bar-inner">
        <span class="lu-bar-count"></span>
        <button type="button" class="lu-generate">
          <i class="fa-solid fa-futbol" aria-hidden="true"></i> <span></span>
        </button>
      </div>
    </div>`;

  const grid = root.querySelector(".lu-grid");
  const resultEl = root.querySelector(".lu-result");
  const countEl = root.querySelector(".lu-bar-count");
  const generateBtn = root.querySelector(".lu-generate");
  const generateLabel = generateBtn.querySelector("span");
  const formationSelect = root.querySelector(".fc-lu-formation select");
  formationSelect.value = formationName;

  if (!roster.length) {
    grid.innerHTML = `<p class="subtitle">Todavía no hay jugadores en la plantilla.</p>`;
  }

  const cards = new Map();
  for (const player of roster) {
    const card = document.createElement("div");
    card.className = "lu-card";
    card.innerHTML = `
      <label class="lu-card-hit">
        <input type="checkbox" class="lu-card-check-input" />
        <span class="lu-card-photo">${renderAvatar({ name: player.name, number: player.number, photo: player.photo }, 46)}</span>
        <span class="lu-card-info">
          ${player.number ? `<b class="lu-card-num">#${player.number}</b>` : ""}
          <span class="lu-card-name">${escapeHtml(player.name)}</span>
        </span>
        <span class="lu-card-check" aria-hidden="true"><i class="fa-solid fa-check"></i></span>
      </label>
      <select class="lu-card-pos" aria-label="Posición de ${escapeHtml(player.name)} en este partido">
        ${POSITIONS.map((pos) => `<option value="${pos}">${pos} — ${escapeHtml(FC_POSITIONS[pos] ?? pos)}</option>`).join("")}
        <option value="">Sin posición</option>
      </select>`;
    const checkbox = card.querySelector("input");
    const select = card.querySelector("select");
    card.addEventListener("click", (e) => {
      if (e.target.closest(".lu-card-hit") || (e.target.closest("select") && !select.disabled)) return;
      checkbox.click();
    });
    select.value = selection.get(player.id) ?? (POSITIONS.includes(player.position) ? player.position : "");
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) selection.set(player.id, select.value);
      else selection.delete(player.id);
      sync(player.id);
      changed();
    });
    select.addEventListener("change", () => {
      if (selection.has(player.id)) selection.set(player.id, select.value);
      changed();
    });
    grid.appendChild(card);
    cards.set(player.id, { card, checkbox, select });
  }

  function sync(id) {
    const { card, checkbox, select } = cards.get(id);
    const on = selection.has(id);
    checkbox.checked = on;
    card.classList.toggle("is-on", on);
    select.disabled = !on;
    if (on) select.value = selection.get(id);
  }

  function updateBar() {
    const n = selection.size;
    countEl.innerHTML = `<b>${n}</b> ${n === 1 ? "seleccionado" : "seleccionados"}`;
    generateBtn.disabled = n === 0;
    generateLabel.textContent = generated ? "Volver a generar" : "Generar alineación";
  }

  function changed() {
    updateBar();
    save();
  }

  root.querySelector('[data-act="all"]').addEventListener("click", () => {
    for (const p of roster) if (!selection.has(p.id)) selection.set(p.id, cards.get(p.id).select.value);
    for (const id of cards.keys()) sync(id);
    changed();
  });
  root.querySelector('[data-act="none"]').addEventListener("click", () => {
    selection.clear();
    for (const id of cards.keys()) sync(id);
    changed();
  });
  formationSelect.addEventListener("change", () => {
    formationName = formationSelect.value;
    save();
    if (generated) renderResult();
  });

  function renderResult() {
    const players = roster.filter((p) => selection.has(p.id)).map((p) => ({ ...p, position: selection.get(p.id) || null }));
    if (!players.length) {
      resultEl.innerHTML = "";
      return;
    }
    const { formation, lines, bench } = idealLineup(players, formationName || null);
    const spots = lineupSpots(formation, lines);

    resultEl.innerHTML = `
      <h3>Alineación</h3>
      <p class="fc-lineup-formation">Fútbol 8 · <b>${formation.name}</b></p>`;
    const actions = shareRow(() => shareLineup(formation.name, spots.map((s) => ({ ...s, player: s.entry?.player })), false), "Imagen");
    const copyBtn = document.createElement("button");
    copyBtn.type = "button";
    copyBtn.className = "share-flyer-btn";
    copyBtn.innerHTML = '<i class="fa-regular fa-copy" aria-hidden="true"></i> <span>Copiar texto</span>';
    copyBtn.addEventListener("click", async () => {
      const ok = await copyText(whatsappText(formation, lines, bench));
      const label = copyBtn.querySelector("span");
      label.textContent = ok ? "¡Copiado!" : "No se pudo copiar";
      setTimeout(() => (label.textContent = "Copiar texto"), 2000);
    });
    actions.appendChild(copyBtn);
    resultEl.appendChild(actions);

    const pitch = document.createElement("div");
    pitch.className = "lineup-field fc-lineup-pitch";
    pitch.innerHTML = PITCH_SVG + spots.map((s) => pitchSpot(s.x, s.y, s.pos, s.entry, false)).join("");
    resultEl.appendChild(pitch);

    resultEl.insertAdjacentHTML(
      "beforeend",
      `<h3>Titulares</h3>
      <ul class="lineup-order">${ORDER.flatMap((pos) => lines[pos].map((e) => listRow(e, pos, false))).join("")}</ul>
      ${bench.length ? `<h3>Reservas</h3><ul class="lineup-order">${bench.map((e) => listRow(e, e.player.position, false)).join("")}</ul>` : ""}`
    );
  }

  generateBtn.addEventListener("click", () => {
    generated = true;
    save();
    updateBar();
    renderResult();
    requestAnimationFrame(() => {
      const top = resultEl.getBoundingClientRect().top + window.scrollY - 76;
      window.scrollTo({ top: Math.max(0, top), behavior: "smooth" });
    });
  });

  for (const id of cards.keys()) sync(id);
  updateBar();
  if (generated) renderResult();
}
