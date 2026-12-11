// Cursor personalizado (el mismo de jrhm.studio, en el rojo del sitio): un
// punto que sigue al ratón exacto y un anillo que llega con retardo, crece
// sobre lo que se puede pulsar y suelta una onda al hacer clic. Solo con
// ratón: en táctil no hay cursor que reemplazar. Los elementos los crea este
// archivo; el CSS está en "Cursor personalizado" (css/styles.css) y solo
// esconde el cursor del sistema cuando <html> tiene .has-cursor, así que si
// esto no llega a correr se queda el normal.

export function initCursor() {
  if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  if (document.querySelector(".cursor__dot")) return;

  const ring = document.createElement("div");
  ring.className = "cursor__ring";
  ring.setAttribute("aria-hidden", "true");
  const dot = document.createElement("div");
  dot.className = "cursor__dot";
  dot.setAttribute("aria-hidden", "true");
  document.body.append(ring, dot);
  document.documentElement.classList.add("has-cursor");

  // Qué hace crecer el anillo, y dónde se aparta (en los campos de texto
  // vuelve la barrita del sistema: reinventarla solo empeora la escritura).
  const PULSABLE = 'a, button, select, summary, label, [role="button"], [role="tab"], input[type="range"], input[type="checkbox"], input[type="radio"]';
  const CAMPO_DE_TEXTO =
    'input:not([type="range"]):not([type="checkbox"]):not([type="radio"]):not([type="button"]):not([type="submit"]):not([type="file"]):not([type="color"]), textarea, [contenteditable="true"]';

  // Quien pidió menos movimiento no recibe la inercia: el anillo va pegado.
  const sinMovimiento = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const SEGUIMIENTO = sinMovimiento ? 1 : 0.18;

  let ratonX = window.innerWidth / 2;
  let ratonY = window.innerHeight / 2;
  let anilloX = ratonX;
  let anilloY = ratonY;
  let visible = false;

  const ocultar = (si) => {
    dot.classList.toggle("is-hidden", si);
    ring.classList.toggle("is-hidden", si);
  };

  document.addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse") return;
    ratonX = e.clientX;
    ratonY = e.clientY;
    if (!visible) {
      // Hasta el primer movimiento no se sabe dónde está el ratón.
      visible = true;
      anilloX = ratonX;
      anilloY = ratonY;
      dot.classList.add("is-ready");
      ring.classList.add("is-ready");
    }
    arrancar();
  });

  document.addEventListener("pointerover", (e) => {
    const destino = e.target;
    if (!(destino instanceof Element)) return;
    ring.classList.toggle("is-active", !!destino.closest(PULSABLE) && !destino.closest(CAMPO_DE_TEXTO));
    ocultar(!!destino.closest(CAMPO_DE_TEXTO));
  });

  // Al salir de la ventana (o entrar a un video de YouTube, que es otra
  // página) se esconde; vuelve al regresar.
  document.addEventListener("pointerout", (e) => {
    if (!e.relatedTarget) ocultar(true);
  });
  document.documentElement.addEventListener("mouseleave", () => ocultar(true));

  // Clic: el anillo se encoge mientras se mantiene pulsado y sale una onda
  // desde el punto exacto del clic.
  const lanzarOnda = (x, y) => {
    if (sinMovimiento) return;
    const onda = document.createElement("div");
    onda.className = "cursor__ripple";
    onda.style.setProperty("--x", `${x}px`);
    onda.style.setProperty("--y", `${y}px`);
    // Red de seguridad por si la animación no corre (pestaña oculta).
    const quitar = () => {
      clearTimeout(plazo);
      onda.remove();
    };
    const plazo = setTimeout(quitar, 800);
    onda.addEventListener("animationend", quitar);
    document.body.appendChild(onda);
  };

  document.addEventListener("pointerdown", (e) => {
    if (e.pointerType !== "mouse") return;
    ring.classList.add("is-pressed");
    lanzarOnda(e.clientX, e.clientY);
  });
  const soltar = () => ring.classList.remove("is-pressed");
  document.addEventListener("pointerup", soltar);
  document.addEventListener("pointercancel", soltar);

  // El bucle solo corre mientras el anillo todavía alcanza al ratón.
  let animando = false;
  const frame = () => {
    anilloX += (ratonX - anilloX) * SEGUIMIENTO;
    anilloY += (ratonY - anilloY) * SEGUIMIENTO;
    const llego = Math.abs(ratonX - anilloX) < 0.1 && Math.abs(ratonY - anilloY) < 0.1;
    if (llego) {
      anilloX = ratonX;
      anilloY = ratonY;
    }
    dot.style.transform = `translate(${ratonX}px, ${ratonY}px)`;
    ring.style.transform = `translate(${anilloX}px, ${anilloY}px)`;
    if (llego) animando = false;
    else requestAnimationFrame(frame);
  };
  function arrancar() {
    if (animando) return;
    animando = true;
    requestAnimationFrame(frame);
  }
}
