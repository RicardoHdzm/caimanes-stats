// Restablecer contraseña (#recovery-gate en index.html). "¿Olvidaste tu
// contraseña?" (en #/cuenta o en el login de admin.html) manda un correo con
// un link; Supabase regresa a la raíz del sitio con un token en la URL y
// js/auth.js avisa con "caimanes:password-recovery" — eso destapa esta
// pantalla. Con `detail.expired` el link ya no servía: se avisa y se manda a
// pedir otro. Mientras está abierta tapa todo lo demás.
import { changePassword } from "./auth.js";

// Se llama una vez desde js/main.js al arrancar. No hace nada si la página
// no trae el gate.
export function initRecovery() {
  const gate = document.getElementById("recovery-gate");
  if (!gate) return;

  const form = gate.querySelector("#recovery-form");
  const errorEl = gate.querySelector("#recovery-error");
  const expiredEl = gate.querySelector("#recovery-expired");
  const submitBtn = form.querySelector("button");

  const close = () => {
    gate.hidden = true;
    location.hash = "#/cuenta";
  };

  window.addEventListener("caimanes:password-recovery", (e) => {
    const expired = !!e.detail?.expired;
    form.hidden = expired;
    expiredEl.hidden = !expired;
    gate.hidden = false;
    if (!expired) form.querySelector("input")?.focus();
  });

  expiredEl.querySelector("button").addEventListener("click", close);

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    errorEl.hidden = true;
    const { password, password2 } = Object.fromEntries(new FormData(form));
    if (password !== password2) {
      errorEl.textContent = "Las contraseñas no coinciden.";
      errorEl.hidden = false;
      return;
    }
    submitBtn.disabled = true;
    try {
      await changePassword(password);
      // Ya quedaste con sesión y contraseña nueva: a tu cuenta.
      form.reset();
      submitBtn.disabled = false;
      close();
    } catch {
      errorEl.textContent = "No se pudo guardar — intenta de nuevo.";
      errorEl.hidden = false;
      submitBtn.disabled = false;
    }
  });
}
