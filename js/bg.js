/* =============================================================================
   SFONDO DINAMICO — piccole scritte che fluttuano
   -----------------------------------------------------------------------------
   Canvas a tutta finestra, puramente decorativo: si alternano il wordmark
   Samsung (assets/samsung-wordmark.svg) e la scritta "Fasi&Dani", piccoli,
   in posizioni casuali. Un solo elemento per cella, quindi non si sovrappongono.
   Non intercetta i clic, si ferma quando la scheda non è visibile e resta
   fermo per chi ha attivato "riduci movimento".
   ========================================================================== */

const canvas = document.getElementById("bgCanvas");
if (canvas) start(canvas);

function start(cv) {
  const ctx = cv.getContext("2d", { alpha: true });
  if (!ctx) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const LOGO_SRC = "assets/samsung-wordmark.svg";

  let W = 0;
  let H = 0;
  let dpr = 1;
  let items = [];
  let raf = 0;
  let running = false;
  let aspect = 1080 / 7051; /* altezza/larghezza del wordmark Samsung */

  /* logo originale + versione a silhouette chiara per il tema scuro */
  const logo = new Image();
  logo.decoding = "async";
  let logoReady = false;
  let silhouette = null;

  logo.onload = () => {
    logoReady = true;
    aspect = logo.naturalHeight / logo.naturalWidth || aspect;
    silhouette = makeSilhouette(logo, "#d8dfff");
    if (!running) draw(performance.now());
  };
  logo.src = LOGO_SRC;

  /* silhouette per il tema scuro, mantenendo le proporzioni reali del marchio */
  function makeSilhouette(img, color) {
    const max = 1600;
    const scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * scale));
    const h = Math.max(1, Math.round(img.naturalHeight * scale));
    const off = document.createElement("canvas");
    off.width = w;
    off.height = h;
    const c = off.getContext("2d");
    if (!c) return null;
    c.drawImage(img, 0, 0, w, h);
    c.globalCompositeOperation = "source-in";
    c.fillStyle = color;
    c.fillRect(0, 0, w, h);
    return off;
  }

  const isDark = () => document.documentElement.dataset.theme === "dark";

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = cv.clientWidth || window.innerWidth;
    H = cv.clientHeight || window.innerHeight;
    cv.width = Math.round(W * dpr);
    cv.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seed();
    if (!running) draw(performance.now());
  }

  /* posizioni casuali ma distribuite a griglia: niente mucchi di loghi */
  function seed() {
    const target = Math.round(Math.min(40, Math.max(10, (W * H) / 54000)));
    const cols = Math.max(2, Math.round(Math.sqrt((target * W) / H)));
    const rows = Math.max(2, Math.ceil(target / cols));
    const cw = W / cols;
    const ch = H / rows;

    items = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (items.length >= target + cols) break;
        const isText = items.length % 2 === 1;
        items.push({
          x: cw * c + Math.random() * cw,
          y: ch * r + Math.random() * ch,
          vx: (Math.random() - 0.5) * 0.2,
          vy: (Math.random() - 0.5) * 0.2,
          kind: isText ? "text" : "mark",
          size: isText ? 13 + Math.random() * 5 : 44 + Math.random() * 42,
          rot: (Math.random() - 0.5) * (isText ? 0.3 : 0.55),
          rotV: (Math.random() - 0.5) * 0.00022,
          bob: Math.random() * Math.PI * 2,
          alpha: 0.55 + Math.random() * 0.45
        });
      }
    }
  }

  function draw(time) {
    ctx.clearRect(0, 0, W, H);
    if (!logoReady && !items.length) return;

    const dark = isDark();
    const src = logoReady ? (dark && silhouette) || logo : null;
    const baseAlpha = dark ? 0.3 : 0.22;

    for (const it of items) {
      ctx.save();
      ctx.translate(it.x, it.y);
      ctx.rotate(it.rot);

      if (it.kind === "text") {
        ctx.globalAlpha = baseAlpha * it.alpha * 1.15;
        ctx.font = '500 ' + it.size.toFixed(1) + 'px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillStyle = dark ? "#d8dfff" : "#111827";
        ctx.fillText("Fasi&Dani", 0, 0);
      } else if (src) {
        const s = it.size;
        const h = s * aspect;
        ctx.globalAlpha = baseAlpha * it.alpha;
        ctx.drawImage(src, -s / 2, -h / 2, s, h);
      }

      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  function step(time) {
    for (const it of items) {
      it.x += it.vx;
      it.y += it.vy + Math.sin(time * 0.0004 + it.bob) * 0.05;
      it.rot += it.rotV;

      const m = it.kind === "text" ? it.size * 6 : it.size;
      if (it.x < -m) it.x = W + m;
      if (it.x > W + m) it.x = -m;
      if (it.y < -m) it.y = H + m;
      if (it.y > H + m) it.y = -m;
    }
    draw(time);
    raf = requestAnimationFrame(step);
  }

  function play() {
    if (running || reduceMotion.matches) return;
    running = true;
    raf = requestAnimationFrame(step);
  }

  function pause() {
    running = false;
    cancelAnimationFrame(raf);
  }

  function sync() {
    if (document.hidden || reduceMotion.matches) {
      pause();
      draw(performance.now());
      return;
    }
    play();
  }

  resize();
  window.addEventListener("resize", resize);
  document.addEventListener("visibilitychange", sync);
  reduceMotion.addEventListener?.("change", sync);
  sync();
}
