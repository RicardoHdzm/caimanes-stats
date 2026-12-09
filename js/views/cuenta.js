// #/cuenta — iniciar sesión, crear cuenta, y el estado de tu cuenta.
//
//   · Sin sesión: pestañas "Iniciar sesión" / "Crear cuenta".
//   · Con sesión, sin jugador ligado: aviso de que falta que el admin la
//     ligue (admin.html → Cuentas), con botón para volver a revisar.
//   · Con sesión y jugador: links a tu perfil, editar perfil, admin (si
//     aplica) y salir.
// La usan los dos sitios: el jugador sale de getSportConfig() (sóftbol o
// fútbol, ver configureAuth en js/auth.js).
import { heading, escapeHtml, renderAvatar } from "../ui.js";
import {
  getSportConfig,
  getClient,
  getSession,
  getAccount,
  getCurrentPlayerId,
  getOtherSportPlayer,
  isAdmin,
  adminHref,
  signIn,
  signUp,
  signOut,
  resetPassword,
  refreshAccount,
  loginErrorMessage,
} from "../auth.js";
import { getPushState, enablePush, disablePush } from "../push.js";

let mode = "login"; // "login" | "signup" — se recuerda entre repintados

export function renderCuenta(container) {
  heading(container, "Mi cuenta");
  // La cuenta es de caimanes.team (sirve en los dos deportes).
  container.insertAdjacentHTML("beforeend", `<img src="assets/logos/caimanes-team.png" alt="Caimanes" class="account-org-logo" width="120" height="48">`);
  const card = document.createElement("div");
  card.className = "leader-card account-card";
  container.appendChild(card);

  if (!getClient()) {
    card.innerHTML = `<p class="auth-hint">Conectando…</p>`;
    return;
  }
  if (!getSession()) {
    renderForms(card);
    return;
  }
  renderStatus(card);
}

function renderForms(card) {
  card.innerHTML = `
    <div class="account-tabs" role="tablist">
      <button type="button" class="account-tab${mode === "login" ? " active" : ""}" data-mode="login" role="tab">Iniciar sesión</button>
      <button type="button" class="account-tab${mode === "signup" ? " active" : ""}" data-mode="signup" role="tab">Crear cuenta</button>
    </div>
    <form class="auth-form" id="account-login-form" ${mode === "login" ? "" : "hidden"}>
      <label>Correo<input type="email" name="email" required autocomplete="username"></label>
      <label>Contraseña<input type="password" name="password" required autocomplete="current-password"></label>
      <p class="auth-error" data-msg hidden></p>
      <button type="submit" class="auth-submit">Entrar</button>
      <button type="button" class="account-link" id="account-forgot">¿Olvidaste tu contraseña?</button>
    </form>
    <form class="auth-form" id="account-signup-form" ${mode === "signup" ? "" : "hidden"}>
      <label>Nombre<input type="text" name="name" required maxlength="80" autocomplete="name"></label>
      <label>Correo<input type="email" name="email" required autocomplete="username"></label>
      <label>Contraseña<input type="password" name="password" required minlength="6" autocomplete="new-password"></label>
      <p class="auth-error" data-msg hidden></p>
      <button type="submit" class="auth-submit">Crear cuenta</button>
    </form>
  `;

  for (const tab of card.querySelectorAll(".account-tab")) {
    tab.addEventListener("click", () => {
      mode = tab.dataset.mode;
      renderForms(card);
    });
  }

  const loginForm = card.querySelector("#account-login-form");
  const signupForm = card.querySelector("#account-signup-form");

  wireSubmit(loginForm, async ({ email, password }) => {
    await signIn(email.trim(), password);
    // onAuthStateChange → "caimanes:auth-changed" → main.js repinta esta
    // página ya con sesión.
  });

  wireSubmit(signupForm, async ({ name, email, password }) => {
    const signedIn = await signUp(name.trim(), email.trim(), password);
    if (!signedIn) {
      card.innerHTML = `
        <p class="account-status-title"><i class="fa-solid fa-envelope-circle-check"></i> Revisa tu correo</p>
        <p>Te mandamos un link a <b>${escapeHtml(email.trim())}</b> para confirmar tu cuenta. Después inicia sesión aquí.</p>
        <button type="button" class="auth-submit" id="account-back-login">Iniciar sesión</button>
      `;
      mode = "login";
      card.querySelector("#account-back-login").addEventListener("click", () => renderForms(card));
    }
  });

  card.querySelector("#account-forgot").addEventListener("click", async () => {
    const msg = loginForm.querySelector("[data-msg]");
    const email = loginForm.querySelector('[name="email"]').value.trim();
    msg.hidden = true;
    if (!email) {
      showMsg(msg, "Escribe tu correo arriba primero.", false);
      return;
    }
    try {
      await resetPassword(email);
      showMsg(msg, "Te mandamos un correo para restablecer tu contraseña.", true);
    } catch (error) {
      showMsg(msg, loginErrorMessage(error), false);
    }
  });
}

function wireSubmit(form, action) {
  const msg = form.querySelector("[data-msg]");
  const btn = form.querySelector(".auth-submit");
  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    msg.hidden = true;
    btn.disabled = true;
    try {
      await action(Object.fromEntries(new FormData(form)));
    } catch (error) {
      showMsg(msg, loginErrorMessage(error), false);
    } finally {
      if (btn.isConnected) btn.disabled = false;
    }
  });
}

function showMsg(el, text, ok) {
  el.className = ok ? "auth-ok" : "auth-error";
  el.textContent = text;
  el.hidden = false;
}

function renderStatus(card) {
  const account = getAccount();
  const myId = getCurrentPlayerId();
  const cfg = getSportConfig();
  const player = myId ? cfg.players.find((p) => p.id === myId) : null;
  const email = account?.email ?? getSession()?.user?.email ?? "";

  const elsewhere = player ? null : getOtherSportPlayer();
  if (elsewhere) {
    // Inscrito solo en el otro deporte: la sesión sigue iniciada aquí.
    const hereLabel = cfg.sport === "futbol" ? "Fútbol" : "Sóftbol";
    card.innerHTML = `
      <div class="account-player">
        ${renderAvatar(elsewhere.avatar, 56)}
        <div>
          <p class="account-status-title">${escapeHtml(elsewhere.avatar.name)}</p>
          <p class="auth-hint">${escapeHtml(email)}</p>
        </div>
      </div>
      <p>No estás en el equipo de ${hereLabel}. Si ya juegas aquí, avísale al admin para que te agregue.</p>
      <div class="account-actions">
        <a href="${elsewhere.href}" class="home-btn home-btn--solid">Mi perfil de ${elsewhere.label}</a>
        ${isAdmin() ? `<a href="${adminHref()}" class="home-btn home-btn--ghost">Admin</a>` : ""}
        <button type="button" class="account-link" id="account-signout">Cerrar sesión</button>
      </div>
    `;
  } else if (!player) {
    card.innerHTML = `
      <p class="account-status-title"><i class="fa-solid fa-user-clock"></i> Cuenta pendiente</p>
      <p>${escapeHtml(account?.display_name || email)}, tu cuenta todavía no está ligada a tu jugador. Avísale al admin para que la ligue.</p>
      <p class="auth-hint">${escapeHtml(email)}</p>
      <div class="account-actions">
        <button type="button" class="auth-submit" id="account-refresh">Volver a revisar</button>
        ${isAdmin() ? `<a href="${adminHref()}" class="home-btn home-btn--ghost">Admin</a>` : ""}
        <button type="button" class="account-link" id="account-signout">Cerrar sesión</button>
      </div>
    `;
    const refreshBtn = card.querySelector("#account-refresh");
    refreshBtn.addEventListener("click", async () => {
      refreshBtn.disabled = true;
      await refreshAccount();
      if (refreshBtn.isConnected) refreshBtn.disabled = false;
    });
  } else {
    card.innerHTML = `
      <div class="account-player">
        ${renderAvatar(cfg.avatarPlayer(player), 56)}
        <div>
          <p class="account-status-title">${player.number != null && player.number !== "" ? `#${escapeHtml(String(player.number))} · ` : ""}${escapeHtml(player.name)}</p>
          <p class="auth-hint">${escapeHtml(email)}</p>
        </div>
      </div>
      <div class="account-actions">
        <a href="${cfg.profileHref(player.id)}" class="home-btn home-btn--solid">Mi perfil</a>
        <a href="#/editar-perfil" class="home-btn home-btn--ghost">Editar perfil</a>
        ${isAdmin() ? `<a href="${adminHref()}" class="home-btn home-btn--ghost">Admin</a>` : ""}
        <button type="button" class="account-link" id="account-signout">Cerrar sesión</button>
      </div>
    `;
    if (cfg.sport === "softbol") renderPushSection(card);
  }
  card.querySelector("#account-signout").addEventListener("click", () => signOut());
}

// Notificaciones de la app en este aparato (solo Sóftbol, ver js/push.js).
const PUSH_HINTS = {
  unsupported: "Este navegador no permite notificaciones.",
  install: "En iPhone, primero agrega el sitio a tu pantalla de inicio (Compartir → Agregar a inicio) y ábrelo desde ahí.",
  denied: "Las bloqueaste en este navegador. Para recibirlas, permítelas en sus ajustes.",
  on: "Activadas en este aparato.",
  off: "Juegos anunciados, día de juego, estadísticas, standing, vlogs, Power Ranking y MVP.",
};

function renderPushSection(card) {
  const section = document.createElement("div");
  section.className = "account-push";
  section.innerHTML = `
    <p class="account-status-title"><i class="fa-solid fa-bell" aria-hidden="true"></i> Notificaciones</p>
    <p class="auth-hint" data-push-hint></p>
    <button type="button" class="auth-submit" data-push-toggle hidden></button>
    <p class="auth-msg" data-push-msg hidden></p>`;
  card.appendChild(section);
  const hint = section.querySelector("[data-push-hint]");
  const btn = section.querySelector("[data-push-toggle]");
  const msg = section.querySelector("[data-push-msg]");

  async function paint() {
    const state = await getPushState();
    hint.textContent = PUSH_HINTS[state];
    btn.hidden = state !== "on" && state !== "off";
    btn.textContent = state === "on" ? "Desactivar" : "Activar notificaciones";
    btn.classList.toggle("auth-submit--ghost", state === "on");
    btn.dataset.state = state;
  }

  btn.addEventListener("click", async () => {
    btn.disabled = true;
    msg.hidden = true;
    try {
      if (btn.dataset.state === "on") await disablePush();
      else await enablePush();
    } catch (err) {
      showMsg(msg, err?.message || "No se pudo cambiar.", false);
    }
    await paint();
    btn.disabled = false;
  });

  paint();
}
