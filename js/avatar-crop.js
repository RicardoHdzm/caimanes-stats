// Ajustar la foto de perfil antes de subirla (js/views/editar-perfil.js):
// se arrastra para mover, se acerca con la barra, la rueda o pellizcando
// (dos dedos) y se gira de 90 en 90. El círculo marca lo que se ve en el
// avatar; se sube el cuadrado completo (640×640, JPEG), así sirve igual en
// los avatares redondos y en los flyers.
//
// cropAvatar(file) → Promise<Blob | null> (null si se cancela). Si la imagen
// no se puede abrir, rechaza y quien llama sube la foto como antes.

const OUT = 640;
const MAX_ZOOM = 4;

async function loadImage(file) {
  try {
    return await createImageBitmap(file);
  } catch {
    const url = URL.createObjectURL(file);
    try {
      const img = new Image();
      img.src = url;
      await img.decode();
      return img;
    } finally {
      // La imagen ya decodificada sigue sirviendo para drawImage.
      setTimeout(() => URL.revokeObjectURL(url), 0);
    }
  }
}

export async function cropAvatar(file) {
  const img = await loadImage(file);
  const W = img.width;
  const H = img.height;
  if (!W || !H) throw new Error("Imagen vacía");

  return new Promise((resolve) => {
    const modal = document.createElement("div");
    modal.className = "flyer-modal crop-modal";
    modal.innerHTML = `
      <div class="flyer-sheet crop-sheet" role="dialog" aria-modal="true" aria-label="Ajustar foto">
        <button type="button" class="flyer-close" data-cancel aria-label="Cancelar"><i class="fa-solid fa-xmark"></i></button>
        <h3 class="crop-title">Ajusta tu foto</h3>
        <div class="crop-stage"><canvas></canvas></div>
        <div class="crop-controls">
          <i class="fa-solid fa-image crop-zoom-icon crop-zoom-icon--sm" aria-hidden="true"></i>
          <input type="range" class="crop-zoom" min="1" max="${MAX_ZOOM}" step="0.01" value="1" aria-label="Zoom">
          <i class="fa-solid fa-image crop-zoom-icon" aria-hidden="true"></i>
          <button type="button" class="crop-rotate" aria-label="Girar" title="Girar"><i class="fa-solid fa-rotate-right"></i></button>
        </div>
        <div class="flyer-actions">
          <button type="button" class="flyer-btn" data-cancel>Cancelar</button>
          <button type="button" class="flyer-btn flyer-btn--share" data-ok><i class="fa-solid fa-check"></i> Usar foto</button>
        </div>
      </div>`;
    document.body.appendChild(modal);
    document.body.classList.add("crop-open");

    const stage = modal.querySelector(".crop-stage");
    const canvas = modal.querySelector("canvas");
    const ctx = canvas.getContext("2d");
    const zoomInput = modal.querySelector(".crop-zoom");

    // Estado: zoom (1 = la foto apenas cubre el cuadro), giro en cuartos de
    // vuelta y desplazamiento del centro de la foto (px de pantalla).
    let zoom = 1;
    let turns = 0;
    let ox = 0;
    let oy = 0;
    let S = 0; // lado del cuadro en px de pantalla

    const rotDims = () => (turns % 2 ? [H, W] : [W, H]);
    const scaleFor = (side) => {
      const [rw, rh] = rotDims();
      return Math.max(side / rw, side / rh) * zoom;
    };
    // Que la foto siempre cubra el cuadro (sin orillas vacías).
    function clamp() {
      const [rw, rh] = rotDims();
      const s = scaleFor(S);
      const mx = Math.max(0, (rw * s - S) / 2);
      const my = Math.max(0, (rh * s - S) / 2);
      ox = Math.min(mx, Math.max(-mx, ox));
      oy = Math.min(my, Math.max(-my, oy));
    }

    function drawPhoto(c, side, k) {
      c.save();
      c.translate(side / 2 + ox * k, side / 2 + oy * k);
      c.rotate((turns * Math.PI) / 2);
      const s = scaleFor(side);
      c.drawImage(img, (-W * s) / 2, (-H * s) / 2, W * s, H * s);
      c.restore();
    }

    function draw() {
      const dpr = window.devicePixelRatio || 1;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, S, S);
      drawPhoto(ctx, S, 1);
      // Fuera del círculo, oscuro: es lo que no sale en el avatar.
      ctx.beginPath();
      ctx.rect(0, 0, S, S);
      ctx.arc(S / 2, S / 2, S / 2 - 1, 0, Math.PI * 2, true);
      ctx.fillStyle = "rgba(0, 0, 0, 0.55)";
      ctx.fill("evenodd");
      ctx.beginPath();
      ctx.arc(S / 2, S / 2, S / 2 - 1, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    function size() {
      const next = stage.clientWidth;
      if (!next) return;
      if (S) {
        ox *= next / S;
        oy *= next / S;
      }
      S = next;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(S * dpr);
      canvas.height = Math.round(S * dpr);
      clamp();
      draw();
    }

    // Acercar dejando quieto el punto (px, py) relativo al centro del cuadro.
    function setZoom(z, px = 0, py = 0) {
      const next = Math.min(MAX_ZOOM, Math.max(1, z));
      const f = next / zoom;
      ox = px - (px - ox) * f;
      oy = py - (py - oy) * f;
      zoom = next;
      zoomInput.value = String(zoom);
      clamp();
      draw();
    }

    // ---- Arrastrar / pellizcar ----
    const pointers = new Map();
    let pinch = null;
    const rel = (e) => {
      const r = canvas.getBoundingClientRect();
      return [e.clientX - r.left - S / 2, e.clientY - r.top - S / 2];
    };
    const pinchInfo = () => {
      const [a, b] = [...pointers.values()];
      return { dist: Math.hypot(a[0] - b[0], a[1] - b[1]), mid: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] };
    };
    canvas.addEventListener("pointerdown", (e) => {
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId, rel(e));
      pinch = pointers.size === 2 ? { ...pinchInfo(), zoom } : null;
    });
    canvas.addEventListener("pointermove", (e) => {
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      const now = rel(e);
      if (pointers.size === 1) {
        ox += now[0] - prev[0];
        oy += now[1] - prev[1];
        pointers.set(e.pointerId, now);
        clamp();
        draw();
        return;
      }
      pointers.set(e.pointerId, now);
      if (pointers.size === 2 && pinch) {
        const { dist, mid } = pinchInfo();
        ox += mid[0] - pinch.mid[0];
        oy += mid[1] - pinch.mid[1];
        pinch.mid = mid;
        setZoom((pinch.zoom * dist) / (pinch.dist || 1), mid[0], mid[1]);
      }
    });
    const lift = (e) => {
      pointers.delete(e.pointerId);
      pinch = pointers.size === 2 ? { ...pinchInfo(), zoom } : null;
    };
    canvas.addEventListener("pointerup", lift);
    canvas.addEventListener("pointercancel", lift);
    canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        const [px, py] = rel(e);
        setZoom(zoom * Math.exp(-e.deltaY * 0.0015), px, py);
      },
      { passive: false }
    );

    zoomInput.addEventListener("input", () => setZoom(Number(zoomInput.value)));
    modal.querySelector(".crop-rotate").addEventListener("click", () => {
      turns = (turns + 1) % 4;
      [ox, oy] = [-oy, ox];
      clamp();
      draw();
    });

    // ---- Cerrar ----
    const onKey = (e) => {
      if (e.key === "Escape") finish(null);
    };
    function finish(result) {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", size);
      document.body.classList.remove("crop-open");
      modal.remove();
      img.close?.();
      resolve(result);
    }
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", size);
    modal.addEventListener("click", (e) => {
      if (e.target === modal || e.target.closest("[data-cancel]")) finish(null);
    });
    modal.querySelector("[data-ok]").addEventListener("click", (e) => {
      e.currentTarget.disabled = true;
      const out = document.createElement("canvas");
      out.width = OUT;
      out.height = OUT;
      const o = out.getContext("2d");
      o.fillStyle = "#fff"; // por si la foto trae transparencia (PNG)
      o.fillRect(0, 0, OUT, OUT);
      o.imageSmoothingQuality = "high";
      drawPhoto(o, OUT, OUT / S);
      out.toBlob((blob) => finish(blob), "image/jpeg", 0.85);
    });

    size();
    zoomInput.focus({ preventScroll: true });
  });
}
