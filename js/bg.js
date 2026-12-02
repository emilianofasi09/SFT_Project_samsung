/* =============================================================================
   SFONDO DINAMICO — pallini che volano, linee fra quelli vicini, onde lente
   -----------------------------------------------------------------------------
   Canvas a tutta finestra, puramente decorativo: non intercetta i clic, non
   tocca il contenuto, si ferma quando la scheda non è visibile e resta fermo
   (un solo disegno) per chi ha attivato "riduci movimento" nel sistema.
   ========================================================================== */

const canvas = document.getElementById("bgCanvas");
if (canvas) start(canvas);

function start(cv) {
  const ctx = cv.getContext("2d", { alpha: true });
  if (!ctx) return;

  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let W = 0;
  let H = 0;
  let dpr = 1;
  let particles = [];
  let raf = 0;
  let running = false;

  const waves = [
    { y: 0.70, amp: 22, len: 0.0060, speed: 0.00017, alpha: 0.13, width: 1.2 },
    { y: 0.82, amp: 30, len: 0.0045, speed: -0.00012, alpha: 0.10, width: 1.6 },
    { y: 0.92, amp: 15, len: 0.0085, speed: 0.00023, alpha: 0.08, width: 1 }
  ];

  /* i colori seguono il tema: blu carico sul bianco, azzurro luminoso sul nero,
     con opacità tarate perché in entrambi i temi gli elementi si vedano. */
  function palette() {
    const dark = document.documentElement.dataset.theme === "dark";
    return dark
      ? {
          dot: "rgba(205,215,255,", dotA: 0.62,
          line: "rgba(172,186,255,", lineA: 0.5,
          wave: "rgba(158,175,255,", waveBoost: 2.2
        }
      : {
          dot: "rgba(42,60,255,", dotA: 0.46,
          line: "rgba(42,60,255,", lineA: 0.38,
          wave: "rgba(42,60,255,", waveBoost: 1.7
        };
  }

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

  function seed() {
    const count = Math.round(Math.min(90, Math.max(26, (W * H) / 26000)));
    particles = Array.from({ length: count }, () => ({
      x: Math.random() * W,
      y: Math.random() * H,
      vx: (Math.random() - 0.5) * 0.26,
      vy: (Math.random() - 0.5) * 0.26,
      r: 1 + Math.random() * 1.7
    }));
  }

  function draw(time) {
    const p = palette();
    ctx.clearRect(0, 0, W, H);

    /* onde: tre sinusoidi che scorrono a velocità diverse */
    for (const w of waves) {
      ctx.beginPath();
      const base = H * w.y;
      for (let x = 0; x <= W; x += 10) {
        const y = base + Math.sin(x * w.len + time * w.speed) * w.amp;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle = `${p.wave}${Math.min(0.55, w.alpha * p.waveBoost)})`;
      ctx.lineWidth = w.width;
      ctx.stroke();
    }

    /* linee solo fra i pallini vicini: l'effetto "costellazione" */
    const maxDist = 130;
    for (let i = 0; i < particles.length; i++) {
      const a = particles[i];
      for (let j = i + 1; j < particles.length; j++) {
        const b = particles[j];
        const dx = a.x - b.x;
        const dy = a.y - b.y;
        const dist = Math.hypot(dx, dy);
        if (dist > maxDist) continue;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.strokeStyle = `${p.line}${(1 - dist / maxDist) * p.lineA})`;
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    /* i pallini */
    for (const a of particles) {
      ctx.beginPath();
      ctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
      ctx.fillStyle = `${p.dot}${p.dotA})`;
      ctx.fill();
    }
  }

  function step(time) {
    for (const a of particles) {
      a.x += a.vx;
      a.y += a.vy;
      if (a.x < -20) a.x = W + 20;
      if (a.x > W + 20) a.x = -20;
      if (a.y < -20) a.y = H + 20;
      if (a.y > H + 20) a.y = -20;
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
