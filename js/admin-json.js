// Editores JSON del panel de admin: para lo que no tiene formulario propio
// (fútbol y los datos sueltos de site_data: TEAM, STANDINGS, SPONSORS...).
// Se edita el objeto tal cual vive en la base; al guardar se valida que sea
// JSON correcto. Cada cambio deja la versión anterior en data_history.
import { escapeHtml } from "./ui.js";
import { listRows, saveRow, deleteRow, nextSort, listSite, saveSite } from "./admin-data.js";

function editorMarkup({ selectLabel, newLabel, withId }) {
  return `
    <div class="admin-game-top">
      <label class="game-select-label">${selectLabel}
        <select data-json-select><option value="">${newLabel}</option></select>
      </label>
      ${withId ? `<label class="game-select-label json-id-label">ID<input type="text" data-json-id pattern="[A-Za-z0-9_\\-]+"></label>` : ""}
    </div>
    <textarea class="json-editor" data-json-text spellcheck="false" rows="16"></textarea>
    <div class="admin-save-row">
      <button type="button" class="generate-btn save-btn" data-json-save><i class="fa-solid fa-floppy-disk"></i> Guardar</button>
      ${withId ? `<button type="button" class="generate-btn danger-btn" data-json-delete hidden><i class="fa-solid fa-trash"></i> Borrar</button>` : ""}
    </div>
  `;
}

function parseJson(text) {
  try {
    return JSON.parse(text);
  } catch (err) {
    throw new Error(`El JSON tiene un error: ${err.message}`);
  }
}

// Una tabla de filas (fc_players, fc_matches): elegir una, editar su JSON,
// guardar / borrar, o crear una nueva desde `template()`.
export function rowsJsonEditor(container, { table, selectLabel, newLabel, label, template, nextId, reload, run }) {
  container.innerHTML = editorMarkup({ selectLabel, newLabel, withId: true });
  const select = container.querySelector("[data-json-select]");
  const idInput = container.querySelector("[data-json-id]");
  const text = container.querySelector("[data-json-text]");
  const saveBtn = container.querySelector("[data-json-save]");
  const deleteBtn = container.querySelector("[data-json-delete]");
  let rows = [];

  function fill() {
    const row = rows.find((r) => r.id === select.value);
    idInput.value = row ? row.id : nextId(rows);
    idInput.readOnly = !!row;
    text.value = JSON.stringify(row ? row.data : template(), null, 2);
    deleteBtn.hidden = !row;
  }

  async function load(keep = select.value) {
    rows = await listRows(table);
    select.innerHTML =
      `<option value="">${newLabel}</option>` +
      rows.map((r) => `<option value="${escapeHtml(r.id)}">${escapeHtml(label(r))}</option>`).join("");
    select.value = rows.some((r) => r.id === keep) ? keep : "";
    fill();
  }

  select.addEventListener("change", fill);

  saveBtn.addEventListener("click", () =>
    run(saveBtn, "Guardado", async () => {
      const id = idInput.value.trim();
      if (!/^[A-Za-z0-9_-]+$/.test(id)) throw new Error("El ID solo puede llevar letras, números, - y _ (sin espacios).");
      const data = parseJson(text.value);
      if (!data || typeof data !== "object" || Array.isArray(data)) throw new Error("Tiene que ser un objeto { ... }.");
      const existing = rows.find((r) => r.id === id);
      if (!select.value && existing) throw new Error(`Ya existe "${id}". Elígelo arriba para editarlo.`);
      await saveRow(table, id, data, existing ? {} : { sort: await nextSort(table) });
      await reload();
      await load(id);
    })
  );

  deleteBtn.addEventListener("click", () => {
    const id = select.value;
    if (!id || !confirm(`¿Borrar "${id}"? Se guarda una copia en el historial de la base.`)) return;
    run(deleteBtn, "Borrado", async () => {
      await deleteRow(table, id);
      await reload();
      await load("");
    });
  });

  return { load };
}

// site_data completo: una llave a la vez.
// filter(key): qué llaves muestra (p. ej. solo las FC_ en la pestaña de fútbol).
export function siteJsonEditor(container, { reload, run, filter = () => true, onSaved }) {
  container.innerHTML = editorMarkup({ selectLabel: "Dato", newLabel: "— Elige uno —", withId: false });
  const select = container.querySelector("[data-json-select]");
  const text = container.querySelector("[data-json-text]");
  const saveBtn = container.querySelector("[data-json-save]");
  let rows = [];

  function fill() {
    const row = rows.find((r) => r.key === select.value);
    text.value = row ? JSON.stringify(row.data, null, 2) : "";
    text.disabled = !row;
    saveBtn.disabled = !row;
  }

  async function load(keep = select.value) {
    rows = (await listSite()).filter((r) => filter(r.key));
    select.innerHTML =
      `<option value="">— Elige uno —</option>` +
      rows.map((r) => `<option value="${escapeHtml(r.key)}">${escapeHtml(r.key)}</option>`).join("");
    select.value = rows.some((r) => r.key === keep) ? keep : "";
    fill();
  }

  select.addEventListener("change", fill);

  saveBtn.addEventListener("click", () => {
    let savedKey = null;
    run(saveBtn, "Guardado", async () => {
      const key = select.value;
      if (!key) return;
      const data = parseJson(text.value);
      await saveSite(key, data);
      await reload(key);
      await load(key);
      savedKey = key;
    }).then(() => savedKey && onSaved?.(savedKey));
  });

  return { load, discard: fill };
}
