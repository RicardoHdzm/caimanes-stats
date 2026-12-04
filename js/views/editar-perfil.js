// #/editar-perfil — página normal (no popup) para que cada jugador edite lo
// suyo: foto, canción de entrada, cumpleaños y contraseña. La posición la
// pone el admin (admin.html → Jugadores), ya no el jugador.
//
// Foto: se sube en cuanto se elige. Canción + cumpleaños: un solo
// "Guardar cambios" (una sola escritura, set_my_player_fields). Contraseña:
// su propio botón.
import { PLAYERS } from "../data.js";
import { heading, renderAvatar, escapeHtml } from "../ui.js";
import { getSession, getCurrentPlayerId, changePassword } from "../auth.js";
import { saveMyProfile, getAvatarUrl, uploadAvatar } from "../db.js";

const AVATAR_SIZE = 96;
const MONTHS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

// "NOMBRE DE CANCION" -> "Nombre De Cancion": que la playlist no se vea con
// un tipografiado distinto por cada quien.
const toTitleCase = (text) => text.replace(/\S+/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());

// Comprime la foto en el navegador antes de subirla (máx. 640px por lado,
// JPEG): una foto de celular pesa varios MB y aquí se ve chica.
async function compressAvatar(file, maxSize = 640, quality = 0.82) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No se pudo procesar la imagen."))), "image/jpeg", quality);
  });
}

function showMsg(el, text, ok) {
  el.className = ok ? "auth-ok" : "auth-error";
  el.textContent = text;
  el.hidden = false;
}

export function renderEditarPerfil(container) {
  const playerId = getCurrentPlayerId();
  const player = playerId ? PLAYERS.find((p) => p.id === playerId) : null;

  if (player) {
    const back = document.createElement("a");
    back.href = `#/jugador/${player.id}`;
    back.className = "back-link";
    back.innerHTML = '<i class="fa-solid fa-arrow-left"></i> Volver a mi perfil';
    container.appendChild(back);
  }
  heading(container, "Editar perfil");

  if (!player) {
    const card = document.createElement("div");
    card.className = "leader-card account-card";
    card.innerHTML = getSession()
      ? `<p>Tu cuenta todavía no está ligada a tu jugador. Avísale al admin para que la ligue.</p>
         <div class="account-actions"><a href="#/cuenta" class="auth-submit">Mi cuenta</a></div>`
      : `<p>Inicia sesión para editar tu perfil.</p>
         <div class="account-actions"><a href="#/cuenta" class="auth-submit">Iniciar sesión</a></div>`;
    container.appendChild(card);
    return;
  }

  const walkup = player.walkup ?? {};
  const page = document.createElement("div");
  page.className = "profile-edit-page";
  page.innerHTML = `
    <section class="leader-card profile-edit-card">
      <h3 class="profile-edit-title">Foto de perfil</h3>
      <div class="profile-edit-photo">
        <span id="edit-avatar">${renderAvatar(player, AVATAR_SIZE)}</span>
        <div>
          <label class="auth-submit profile-edit-photo-btn">
            <i class="fa-solid fa-camera"></i> Cambiar foto
            <input type="file" accept="image/*" id="edit-avatar-input" hidden>
          </label>
          <p class="auth-hint" id="edit-avatar-msg" hidden></p>
        </div>
      </div>
    </section>

    <form class="leader-card profile-edit-card auth-form" id="edit-profile-form">
      <h3 class="profile-edit-title">Canción de entrada</h3>
      <label>Título<input type="text" name="title" maxlength="120" value="${escapeHtml(walkup.title ?? "")}"></label>
      <label>Artista<input type="text" name="artist" maxlength="120" value="${escapeHtml(walkup.artist ?? "")}"></label>
      <label>Link (Spotify, YouTube…)<input type="url" name="url" maxlength="500" value="${escapeHtml(walkup.url ?? "")}"></label>

      <h3 class="profile-edit-title">Cumpleaños</h3>
      <div class="bday-inputs">
        <label>Día
          <select name="day">
            <option value="">—</option>
            ${Array.from({ length: 31 }, (_, i) => `<option value="${i + 1}"${player.birthdayDay === i + 1 ? " selected" : ""}>${i + 1}</option>`).join("")}
          </select>
        </label>
        <label>Mes
          <select name="month">
            <option value="">—</option>
            ${MONTHS.map((m, i) => `<option value="${i + 1}"${player.birthdayMonth === i + 1 ? " selected" : ""}>${m}</option>`).join("")}
          </select>
        </label>
      </div>

      <p class="auth-error" data-msg hidden></p>
      <button type="submit" class="auth-submit profile-edit-save">Guardar cambios</button>
    </form>

    <form class="leader-card profile-edit-card auth-form" id="edit-password-form">
      <h3 class="profile-edit-title">Contraseña</h3>
      <label>Nueva contraseña<input type="password" name="password" minlength="6" required autocomplete="new-password"></label>
      <label>Confirmar contraseña<input type="password" name="password2" minlength="6" required autocomplete="new-password"></label>
      <p class="auth-error" data-msg hidden></p>
      <button type="submit" class="auth-submit profile-edit-save">Cambiar contraseña</button>
    </form>
  `;
  container.appendChild(page);

  // ---- Foto ----
  const avatarSlot = page.querySelector("#edit-avatar");
  const avatarInput = page.querySelector("#edit-avatar-input");
  const avatarMsg = page.querySelector("#edit-avatar-msg");
  const paintAvatar = (url) => {
    avatarSlot.innerHTML = `<img class="avatar" src="${url}" alt="${escapeHtml(player.name)}" style="width:${AVATAR_SIZE}px;height:${AVATAR_SIZE}px;">`;
  };
  getAvatarUrl(player.id).then((url) => url && paintAvatar(url));

  avatarInput.addEventListener("change", async () => {
    const file = avatarInput.files[0];
    if (!file) return;
    showMsg(avatarMsg, "Subiendo…", true);
    let toUpload = file;
    try {
      toUpload = await compressAvatar(file);
    } catch {
      // Formato raro o navegador viejo: se sube tal cual.
    }
    try {
      await uploadAvatar(player.id, toUpload);
      const url = await getAvatarUrl(player.id);
      if (url) paintAvatar(url);
      showMsg(avatarMsg, "Foto actualizada.", true);
    } catch {
      showMsg(avatarMsg, "No se pudo subir la foto — intenta de nuevo.", false);
    } finally {
      avatarInput.value = "";
    }
  });

  // ---- Canción + cumpleaños ----
  const profileForm = page.querySelector("#edit-profile-form");
  profileForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const msg = profileForm.querySelector("[data-msg]");
    const btn = profileForm.querySelector("button[type=submit]");
    const f = Object.fromEntries(new FormData(profileForm));
    const title = toTitleCase(f.title.trim());
    const artist = toTitleCase(f.artist.trim());
    const url = f.url.trim();
    const day = Number(f.day) || null;
    const month = Number(f.month) || null;
    msg.hidden = true;
    if (!title && (artist || url)) return showMsg(msg, "Ponle un título a tu canción.", false);
    if (!!day !== !!month) return showMsg(msg, "Para el cumpleaños elige día y mes.", false);

    btn.disabled = true;
    try {
      await saveMyProfile({
        walkup: title ? { title, ...(artist ? { artist } : {}), ...(url ? { url } : {}) } : null,
        birthdayMonth: month,
        birthdayDay: day,
      });
      profileForm.querySelector('[name="title"]').value = title;
      profileForm.querySelector('[name="artist"]').value = artist;
      showMsg(msg, "Cambios guardados.", true);
    } catch {
      showMsg(msg, "No se pudo guardar — intenta de nuevo.", false);
    } finally {
      btn.disabled = false;
    }
  });

  // ---- Contraseña ----
  const passwordForm = page.querySelector("#edit-password-form");
  passwordForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const msg = passwordForm.querySelector("[data-msg]");
    const btn = passwordForm.querySelector("button[type=submit]");
    const { password, password2 } = Object.fromEntries(new FormData(passwordForm));
    msg.hidden = true;
    if (password !== password2) return showMsg(msg, "Las contraseñas no coinciden.", false);
    btn.disabled = true;
    try {
      await changePassword(password);
      passwordForm.reset();
      showMsg(msg, "Contraseña actualizada.", true);
    } catch {
      showMsg(msg, "No se pudo cambiar — intenta de nuevo.", false);
    } finally {
      btn.disabled = false;
    }
  });
}
