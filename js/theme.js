// Temas: Eclipse (azul marino, [data-theme="eclipse"]) — el DEFAULT, a
// petición expresa — y Luna (negro, sin atributo), que solo se usa si alguien
// la eligió y quedó guardada en localStorage. Íconos: sol (Sol), eclipse —círculo
// mitad luz, mitad sombra— (Eclipse) y luna
// (Luna). El botón vive en index.html (junto al ícono de Instagram) —
// admin.html y lineup/index.html no lo tienen, pero si el tema guardado es
// otro que Luna lo respetan igual (cada uno trae su propio script inline en
// <head> que lo aplica antes de que cargue el CSS, para no parpadear con el
// tema por default y luego cambiar; ver ese script en cada archivo .html).
//
// El interruptor (sol → eclipse → luna, círculo que se desliza) es puro
// CSS: los tres íconos y el círculo ya están en el HTML siempre, y su
// color/posición cambian solos con el selector [data-theme] (ver
// css/styles.css) — aquí solo se pone y quita ese atributo, y se actualiza
// el aria-label. Un clic siempre avanza al siguiente tema del ciclo
// (sol → eclipse → luna → sol...).
//
// Dentro del menú ☰ (js/menu-sheet.js) van tres botones para elegir el tema
// directo; mientras el menú está abierto el interruptor flotante se esconde.
const STORAGE_KEY = "caimanes-theme";
// Sol ("light") regresó a petición expresa: el ciclo es sol → eclipse → luna.
const THEMES = ["light", "eclipse", "dark"];
const THEME_LABEL = { light: "Sol", eclipse: "Eclipse", dark: "Luna" };

function currentTheme() {
  const attr = document.documentElement.dataset.theme;
  return THEMES.includes(attr) ? attr : "dark";
}

function applyTheme(theme) {
  if (theme === "dark") {
    delete document.documentElement.dataset.theme;
  } else {
    document.documentElement.dataset.theme = theme;
  }
  document.getElementById("theme-toggle")?.setAttribute("aria-label", `Tema: ${THEME_LABEL[theme]} — clic para cambiar`);

}

// Cambio de tema con transición suave (a petición expresa): un fundido de
// toda la página donde el navegador lo permite (View Transitions) y, si no,
// que los colores se deslicen unos 0.4s (clase .theme-fading en
// css/styles.css). Sin animación si el sistema pide reducir movimiento.
function switchSmoothly(swap) {
  const root = document.documentElement;
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
    swap();
    return;
  }
  if (document.startViewTransition) {
    try {
      document.startViewTransition(swap);
      return;
    } catch {
      // Cae al plan B de abajo.
    }
  }
  root.classList.add("theme-fading");
  swap();
  clearTimeout(switchSmoothly.timer);
  switchSmoothly.timer = setTimeout(() => root.classList.remove("theme-fading"), 450);
}

function advanceTheme() {
  const next = THEMES[(THEMES.indexOf(currentTheme()) + 1) % THEMES.length];
  switchSmoothly(() => applyTheme(next));
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // Sin localStorage (modo privado, etc.) el cambio sigue funcionando,
    // solo no se recuerda la próxima vez que abran el sitio.
  }
}

// Elegir un tema directo (los tres botones del pie del menú ☰, ver
// js/menu-sheet.js). El activo se marca solo por CSS con [data-theme].
function setTheme(theme) {
  if (!THEMES.includes(theme) || theme === currentTheme()) return;
  switchSmoothly(() => applyTheme(theme));
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    // Sin localStorage el cambio funciona igual, solo no se recuerda.
  }
}

// Se llama una vez al arrancar (js/main.js y js/fc/main.js). Sin el botón
// flotante (admin.html, lineup/) solo aplica el tema guardado.
export function initTheme() {
  applyTheme(currentTheme());
  document.getElementById("theme-toggle")?.addEventListener("click", advanceTheme);
  // En fase de captura: el menú ☰ frena la propagación de sus clics.
  document.addEventListener(
    "click",
    (e) => {
      const btn = e.target.closest?.("[data-set-theme]");
      if (btn) setTheme(btn.dataset.setTheme);
    },
    true
  );
}
