// #/editar-perfil — página normal (no popup) para que cada jugador edite lo
// suyo. La usan los dos sitios (sóftbol en js/main.js, fútbol en
// js/fc/main.js), cada uno con su jugador y su foto: no importa datos de
// ningún deporte, todo llega en `cfg`.
//
//   cfg.player        jugador ligado a la cuenta (null = sin ligar / sin sesión)
//   cfg.avatarPlayer  lo que se le pasa a renderAvatar (default: player)
//   cfg.backHref      link de "Volver a mi perfil"
//   cfg.avatarKey     carpeta de su foto en Storage (ver js/avatars.js)
//   cfg.afterPhotoUpload(url)  opcional, después de subir la foto
//   cfg.fields        qué más puede editar: ["number", "walkup", "birthday"]
//                     (default: nada más — solo foto y contraseña)
//   cfg.saveProfile({ number?, walkup?, birthdayMonth?, birthdayDay? })
//                     guarda esos campos (solo los de cfg.fields)
//   cfg.numberTakenBy(number)  opcional: nombre de quien ya trae ese número
//                     en el equipo (o null), para avisar antes de guardar
//
// La posición la pone el admin, no el jugador. Foto: se sube en cuanto se
// elige. Número, canción y cumpleaños: un solo "Guardar cambios".
// Contraseña: aparte.
import { heading, renderAvatar, escapeHtml, isSpotifyTrackUrl } from "../ui.js";
import { getSession, changePassword } from "../auth.js";
import { getAvatarUrl, uploadAvatar, compressAvatar } from "../avatars.js";

const AVATAR_SIZE = 96;
const MONTHS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];

// "NOMBRE DE CANCION" -> "Nombre De Cancion": que la playlist no se vea con
// un tipografiado distinto por cada quien.
const toTitleCase = (text) => text.replace(/\S+/g, (w) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase());

// Número de jersey: del 1 al 99, o "00"–"09" (con cero adelante se guarda
// como texto, igual que en el admin). null = no es válido.
function parseJersey(raw) {
  const t = String(raw ?? "").trim();
  if (/^0\d$/.test(t)) return t;
  if (/^\d{1,2}$/.test(t) && Number(t) >= 1) return Number(t);
  return null;
}

function showMsg(el, text, ok) {
  el.className = ok ? "auth-ok" : "auth-error";
  el.textContent = text;
  el.hidden = false;
}

const sectionTitle = (text) => `<h3 class="profile-edit-title">${text}</h3>`;

function numberSection(player) {
  return `${sectionTitle("Número")}
      <label>Número de jersey<input type="text" name="number" inputmode="numeric" maxlength="2" required value="${escapeHtml(String(player.number ?? ""))}"></label>`;
}

function walkupSection(walkup) {
  return `${sectionTitle("Canción de entrada")}
      <label>Título<input type="text" name="title" maxlength="120" value="${escapeHtml(walkup.title ?? "")}"></label>
      <label>Artista<input type="text" name="artist" maxlength="120" value="${escapeHtml(walkup.artist ?? "")}"></label>
      <label>Link de Spotify<input type="url" name="url" maxlength="500" placeholder="https://open.spotify.com/track/…" value="${escapeHtml(walkup.url ?? "")}"></label>`;
}

function birthdaySection(player) {
  return `${sectionTitle("Cumpleaños")}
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
      </div>`;
}

export function renderProfileEditor(container, cfg) {
  const { player } = cfg;

  if (player && cfg.backHref) {
    const back = document.createElement("a");
    back.href = cfg.backHref;
    back.className = "back-link back-link--spaced";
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

  const avatarPlayer = cfg.avatarPlayer ?? player;
  const fields = new Set(cfg.saveProfile ? (cfg.fields ?? []) : []);
  const page = document.createElement("div");
  page.className = "profile-edit-page";
  page.innerHTML = `
    <section class="leader-card profile-edit-card">
      <h3 class="profile-edit-title">Foto de perfil</h3>
      <div class="profile-edit-photo">
        <span id="edit-avatar">${renderAvatar(avatarPlayer, AVATAR_SIZE)}</span>
        <div class="profile-edit-photo-actions">
          <label class="auth-submit profile-edit-photo-btn">
            <i class="fa-solid fa-camera"></i> Cambiar foto
            <input type="file" accept="image/*" id="edit-avatar-input" hidden>
          </label>
          <p class="auth-hint" id="edit-avatar-msg" hidden></p>
        </div>
      </div>
    </section>

    ${
      fields.size
        ? `<form class="leader-card profile-edit-card auth-form" id="edit-profile-form">
      ${fields.has("number") ? numberSection(player) : ""}
      ${fields.has("walkup") ? walkupSection(player.walkup ?? {}) : ""}
      ${fields.has("birthday") ? birthdaySection(player) : ""}
      <p class="auth-error" data-msg hidden></p>
      <button type="submit" class="auth-submit profile-edit-save">Guardar cambios</button>
    </form>`
        : ""
    }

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
  getAvatarUrl(cfg.avatarKey).then((url) => url && paintAvatar(url));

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
      await uploadAvatar(cfg.avatarKey, toUpload);
      const url = await getAvatarUrl(cfg.avatarKey);
      if (url) {
        paintAvatar(url);
        await cfg.afterPhotoUpload?.(url);
      }
      showMsg(avatarMsg, "Foto actualizada.", true);
    } catch {
      showMsg(avatarMsg, "No se pudo subir la foto — intenta de nuevo.", false);
    } finally {
      avatarInput.value = "";
    }
  });

  // ---- Número, canción y cumpleaños ----
  const profileForm = page.querySelector("#edit-profile-form");
  profileForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const msg = profileForm.querySelector("[data-msg]");
    const btn = profileForm.querySelector("button[type=submit]");
    const f = Object.fromEntries(new FormData(profileForm));
    const changes = {};
    msg.hidden = true;

    if (fields.has("number")) {
      const number = parseJersey(f.number);
      if (number === null) return showMsg(msg, "El número va del 1 al 99 (o del 00 al 09).", false);
      const same = String(number) === String(player.number ?? "");
      const takenBy = same ? null : cfg.numberTakenBy?.(number);
      if (takenBy) return showMsg(msg, `El #${number} ya lo trae ${takenBy}.`, false);
      changes.number = number;
    }
    let title = "";
    let artist = "";
    if (fields.has("walkup")) {
      title = toTitleCase(f.title.trim());
      artist = toTitleCase(f.artist.trim());
      const url = f.url.trim();
      if (!title && (artist || url)) return showMsg(msg, "Ponle un título a tu canción.", false);
      if (url && !isSpotifyTrackUrl(url)) return showMsg(msg, "El link tiene que ser de una canción de Spotify (open.spotify.com/track/…).", false);
      changes.walkup = title ? { title, ...(artist ? { artist } : {}), ...(url ? { url } : {}) } : null;
    }
    if (fields.has("birthday")) {
      const day = Number(f.day) || null;
      const month = Number(f.month) || null;
      if (!!day !== !!month) return showMsg(msg, "Para el cumpleaños elige día y mes.", false);
      changes.birthdayMonth = month;
      changes.birthdayDay = day;
    }

    btn.disabled = true;
    try {
      await cfg.saveProfile(changes);
      if (fields.has("walkup")) {
        profileForm.querySelector('[name="title"]').value = title;
        profileForm.querySelector('[name="artist"]').value = artist;
      }
      showMsg(msg, "Cambios guardados.", true);
    } catch (err) {
      // Los avisos de la base sobre el número (p. ej. "ya lo trae otro") sí
      // se muestran tal cual; lo demás, mensaje genérico.
      const text = String(err?.message ?? "");
      showMsg(msg, /número/i.test(text) ? text : "No se pudo guardar — intenta de nuevo.", false);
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
