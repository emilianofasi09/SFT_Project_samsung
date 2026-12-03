/* ==========================================================================
   Prototipazione 3D del prototipo fisico.
   Guscio configurabile (misure in mm) e componenti — microcontrollori,
   sensori, alimentazione — da posizionare a mano sulla superficie.
   Nessuna libreria: proiezione prospettica disegnata su canvas 2D.
   ========================================================================== */

/* ------------------------------------------------------------- catalogo */

/* Solo componenti, nessun prodotto finito: moduli generici che si comprano
   sfusi e si saldano. I prezzi sono stime di riferimento al dettaglio. */
export const CATALOG = [
  {
    id: "mcu-base",
    cat: "mcu",
    name: "Microcontrollore base",
    spec: "Wi-Fi e Bluetooth, 30 pin, 3,3 V",
    price: 8
  },
  {
    id: "mcu-plus",
    cat: "mcu",
    name: "Microcontrollore avanzato",
    spec: "doppio core, audio I2S, 8 MB di memoria",
    price: 16.5
  },
  {
    id: "mcu-tiny",
    cat: "mcu",
    name: "Microcontrollore minimale",
    spec: "8 bit, consumi bassissimi, per un solo sensore",
    price: 3.5
  },
  {
    id: "sen-imu",
    cat: "sensor",
    name: "Accelerometro e giroscopio",
    spec: "movimento, orientamento, cadute",
    price: 4.5
  },
  {
    id: "sen-tof",
    cat: "sensor",
    name: "Distanza a tempo di volo",
    spec: "da 10 a 200 cm, ostacoli davanti",
    price: 9
  },
  {
    id: "sen-mic",
    cat: "sensor",
    name: "Microfono digitale",
    spec: "voce e rumore ambientale",
    price: 6
  },
  {
    id: "sen-pulse",
    cat: "sensor",
    name: "Frequenza cardiaca ottica",
    spec: "a contatto con la pelle (PPG)",
    price: 12.5
  },
  {
    id: "sen-temp",
    cat: "sensor",
    name: "Temperatura e umidità",
    spec: "contesto ambientale intorno alla persona",
    price: 4
  },
  {
    id: "sen-gps",
    cat: "sensor",
    name: "Posizionamento GPS",
    spec: "posizione in mare aperto, punto di ritorno",
    price: 11.5
  },
  {
    id: "sen-light",
    cat: "sensor",
    name: "Luce e prossimità",
    spec: "luminosità dell'ambiente, presenza vicina",
    price: 3.2
  },
  {
    id: "sen-touch",
    cat: "sensor",
    name: "Tocco capacitivo",
    spec: "un tasto senza parti meccaniche",
    price: 2.8
  },
  {
    id: "sen-vib",
    cat: "sensor",
    name: "Vibrazione",
    spec: "avviso silenzioso a contatto con il corpo",
    price: 5.5
  },
  {
    id: "pow-lipo",
    cat: "power",
    name: "Batteria ricaricabile",
    spec: "3,7 V, 1200 mAh, 45 × 30 mm",
    price: 7.5
  },
  {
    id: "pow-charger",
    cat: "power",
    name: "Modulo di ricarica",
    spec: "USB-C o contatti magnetici, protezione della batteria",
    price: 4.2
  }
];

export const CATEGORIES = [
  { id: "mcu", label: "Microcontrollori" },
  { id: "sensor", label: "Sensori" },
  { id: "power", label: "Alimentazione" }
];

/* Forme di partenza: solo gusci generici da stampare, nessun oggetto di
   marca. Le misure si possono cambiare liberamente. */
export const FORMS = [
  { id: "badge", label: "Badge da taschino", w: 62, h: 96, d: 16 },
  { id: "puck", label: "Custodia tonda (scatola)", w: 68, h: 68, d: 24 },
  { id: "band", label: "Bracciale", w: 46, h: 40, d: 14 },
  { id: "box", label: "Scatola tecnica", w: 92, h: 64, d: 30 }
];

export const FACE_LABELS = {
  front: "fronte",
  back: "retro",
  left: "lato sinistro",
  right: "lato destro",
  top: "alto",
  bottom: "basso"
};

const CAT_COLORS = { mcu: "--accent", sensor: "--s-rev", power: "--online" };
const CAT_FALLBACK = { mcu: "#2a3cff", sensor: "#ff9f0a", power: "#34c759" };

/* --------------------------------------------------------------- vettori */
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const round2 = (n) => Math.round(n * 100) / 100;
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, k) => [a[0] * k, a[1] * k, a[2] * k];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0]
];
const norm = (a) => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return mul(a, 1 / l);
};

const LIGHT = norm([-0.45, 0.8, 0.55]);

/* ---------------------------------------------------------------- modello */
export function partById(id) {
  return CATALOG.find((p) => p.id === id) || null;
}

export function categoryLabel(id) {
  const c = CATEGORIES.find((x) => x.id === id);
  return c ? c.label : "Altro";
}

export function normalizeModel(input) {
  const raw = input && typeof input === "object" ? input : {};
  const form = FORMS.some((f) => f.id === raw.form) ? raw.form : "badge";
  const base = FORMS.find((f) => f.id === form);
  const dim = (value, fallback, min, max) => {
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? clamp(Math.round(n), min, max) : fallback;
  };
  const seen = new Set();
  const parts = (Array.isArray(raw.parts) ? raw.parts : [])
    .filter((p) => p && partById(p.partId))
    .map((p, i) => {
      let id = String(p.id || "").trim() || `pc${i}_${Math.random().toString(36).slice(2, 7)}`;
      if (seen.has(id)) id = `${id}_${i}`;
      seen.add(id);
      return {
        id,
        partId: p.partId,
        face: FACE_LABELS[p.face] ? p.face : "front",
        u: clamp(Number(p.u) || 0, -0.95, 0.95),
        v: clamp(Number(p.v) || 0, -0.95, 0.95)
      };
    });

  return {
    form,
    w: dim(raw.w, base.w, 20, 300),
    h: dim(raw.h, base.h, 20, 300),
    d: dim(raw.d, base.d, 6, 120),
    units: Math.max(1, Math.min(500, Math.round(Number(raw.units) || 1))),
    parts
  };
}

/* Stima: ogni componente posizionato vale una unità; il totale moltiplica
   per le unità che il team prevede di realizzare. */
export function costOf(input) {
  const model = normalizeModel(input);
  const counts = new Map();
  model.parts.forEach((p) => counts.set(p.partId, (counts.get(p.partId) || 0) + 1));

  const lines = [...counts.entries()]
    .map(([partId, qty]) => {
      const part = partById(partId);
      return { partId, name: part.name, qty, price: part.price, subtotal: round2(qty * part.price) };
    })
    .sort((a, b) => b.subtotal - a.subtotal);

  const unit = round2(lines.reduce((sum, l) => sum + l.subtotal, 0));
  return {
    lines,
    count: model.parts.length,
    unit,
    units: model.units,
    total: round2(unit * model.units)
  };
}

export function money(n) {
  return `${round2(Number(n) || 0).toFixed(2).replace(".", ",")} €`;
}

/* ----------------------------------------------------------- geometria */
function faceFrame(face, model) {
  const hw = model.w / 2;
  const hh = model.h / 2;
  const hd = model.d / 2;
  switch (face) {
    case "front":
      return { center: [0, 0, hd], uAxis: [1, 0, 0], vAxis: [0, 1, 0], normal: [0, 0, 1], hu: hw, hv: hh };
    case "back":
      return { center: [0, 0, -hd], uAxis: [-1, 0, 0], vAxis: [0, 1, 0], normal: [0, 0, -1], hu: hw, hv: hh };
    case "right":
      return { center: [hw, 0, 0], uAxis: [0, 0, -1], vAxis: [0, 1, 0], normal: [1, 0, 0], hu: hd, hv: hh };
    case "left":
      return { center: [-hw, 0, 0], uAxis: [0, 0, 1], vAxis: [0, 1, 0], normal: [-1, 0, 0], hu: hd, hv: hh };
    case "top":
      return { center: [0, hh, 0], uAxis: [1, 0, 0], vAxis: [0, 0, -1], normal: [0, 1, 0], hu: hw, hv: hd };
    default:
      return { center: [0, -hh, 0], uAxis: [1, 0, 0], vAxis: [0, 0, 1], normal: [0, -1, 0], hu: hw, hv: hd };
  }
}

function faceCorners(f) {
  return [
    [-1, -1],
    [1, -1],
    [1, 1],
    [-1, 1]
  ].map(([su, sv]) => add(f.center, add(mul(f.uAxis, su * f.hu), mul(f.vAxis, sv * f.hv))));
}

function pointOnFace(f, u, v, lift = 1.4) {
  return add(
    f.center,
    add(mul(f.uAxis, u * f.hu), add(mul(f.vAxis, v * f.hv), mul(f.normal, lift)))
  );
}

function parseColor(value, fallback) {
  const v = String(value || "").trim();
  if (v.startsWith("#")) {
    const hex = v.slice(1);
    if (hex.length === 3) {
      return [
        parseInt(hex[0] + hex[0], 16),
        parseInt(hex[1] + hex[1], 16),
        parseInt(hex[2] + hex[2], 16)
      ];
    }
    if (hex.length >= 6) {
      return [
        parseInt(hex.slice(0, 2), 16),
        parseInt(hex.slice(2, 4), 16),
        parseInt(hex.slice(4, 6), 16)
      ];
    }
  }
  return fallback;
}

function roundedRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, h / 2, w / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}

/* ------------------------------------------------------------- motore 3D */
export function createProto3D(canvas, options = {}) {
  const ctx = canvas.getContext("2d");
  const state = {
    model: normalizeModel(options.model),
    selected: options.selected || "",
    armed: "",
    view: {
      yaw: Number(options.view?.yaw) || -0.62,
      pitch: Number(options.view?.pitch) || 0.42,
      zoom: Number(options.view?.zoom) || 1
    }
  };

  const size = { w: 0, h: 0, dpr: 1 };
  let cam = null;
  let markers = [];
  let hover = "";
  let drag = null;
  let observer = null;
  let disposed = false;

  const notify = (reason) => {
    if (typeof options.onModelChange === "function") {
      options.onModelChange(normalizeModel(state.model), reason);
    }
  };
  const notifySelect = () => {
    if (typeof options.onSelect === "function") options.onSelect(state.selected);
  };
  const notifyArm = () => {
    if (typeof options.onArm === "function") options.onArm(state.armed);
  };
  const setDragging = (on) => {
    canvas.classList.toggle("is-dragging", on);
    if (typeof options.onDragging === "function") options.onDragging(on);
  };

  /* ---- camera ---- */
  function updateCamera() {
    const m = state.model;
    const radius = Math.max(14, Math.hypot(m.w, m.h, m.d) / 2);
    const dist = (radius * 4.2) / state.view.zoom;
    const camDir = norm([
      Math.sin(state.view.yaw) * Math.cos(state.view.pitch),
      Math.sin(state.view.pitch),
      Math.cos(state.view.yaw) * Math.cos(state.view.pitch)
    ]);
    let xAxis = cross([0, 1, 0], camDir);
    if (Math.hypot(xAxis[0], xAxis[1], xAxis[2]) < 1e-4) xAxis = [1, 0, 0];
    xAxis = norm(xAxis);
    cam = {
      camPos: mul(camDir, dist),
      zAxis: camDir,
      xAxis,
      yAxis: norm(cross(camDir, xAxis)),
      focal: Math.min(size.w, size.h) / 2 / Math.tan(0.3),
      cx: size.w / 2,
      cy: size.h / 2
    };
  }

  function project(p) {
    const v = sub(p, cam.camPos);
    const depth = -dot(v, cam.zAxis);
    const s = cam.focal / Math.max(depth, 1);
    return { x: cam.cx + dot(v, cam.xAxis) * s, y: cam.cy - dot(v, cam.yAxis) * s, depth };
  }

  function rayFrom(px, py) {
    const nx = (px - cam.cx) / cam.focal;
    const ny = -(py - cam.cy) / cam.focal;
    const forward = mul(cam.zAxis, -1);
    const dir = norm(add(add(mul(cam.xAxis, nx), mul(cam.yAxis, ny)), forward));
    return { origin: cam.camPos, dir };
  }

  /* punto sotto il puntatore: quale faccia e in che posizione (u,v) */
  function pickFace(px, py) {
    if (!cam) return null;
    const { origin, dir } = rayFrom(px, py);
    let best = null;
    Object.keys(FACE_LABELS).forEach((face) => {
      const f = faceFrame(face, state.model);
      const denom = dot(dir, f.normal);
      if (denom >= -1e-4) return; // faccia non rivolta verso la camera
      const t = dot(sub(f.center, origin), f.normal) / denom;
      if (t <= 0) return;
      const hit = add(origin, mul(dir, t));
      const du = dot(sub(hit, f.center), f.uAxis);
      const dv = dot(sub(hit, f.center), f.vAxis);
      if (Math.abs(du) > f.hu || Math.abs(dv) > f.hv) return;
      if (!best || t < best.t) {
        best = { face, t, u: clamp(du / f.hu, -0.92, 0.92), v: clamp(dv / f.hv, -0.92, 0.92) };
      }
    });
    return best;
  }

  /* ---- disegno ---- */
  function draw() {
    if (disposed || !ctx || !size.w || !size.h) return;
    updateCamera();

    const css = getComputedStyle(canvas);
    const read = (name, fallback) => css.getPropertyValue(name).trim() || fallback;
    const base = parseColor(read("--tile-2", "#e8e8ed"), [232, 232, 237]);
    const edge = read("--line", "#d2d2d7");
    const surface = read("--surface", "#ffffff");
    const text = read("--text", "#1d1d1f");
    const muted = read("--text-2", "#6e6e73");
    const accent = read("--accent", "#2a3cff");
    const font = read("--font", "system-ui");

    ctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
    ctx.clearRect(0, 0, size.w, size.h);
    ctx.lineJoin = "round";

    const faces = Object.keys(FACE_LABELS)
      .map((face) => {
        const f = faceFrame(face, state.model);
        const corners = faceCorners(f).map(project);
        return {
          face,
          f,
          lit: Math.max(0, dot(f.normal, LIGHT)),
          visible: dot(f.normal, cam.zAxis) > 0.002,
          corners,
          depth: corners.reduce((s, p) => s + p.depth, 0) / 4
        };
      })
      .filter((x) => x.visible)
      .sort((a, b) => b.depth - a.depth);

    faces.forEach(({ f, lit, corners }) => {
      const k = 0.6 + 0.55 * lit;
      const shade = `rgb(${Math.min(255, Math.round(base[0] * k))},${Math.min(255, Math.round(base[1] * k))},${Math.min(255, Math.round(base[2] * k))})`;
      ctx.beginPath();
      corners.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.closePath();
      ctx.fillStyle = shade;
      ctx.fill();
      ctx.strokeStyle = edge;
      ctx.lineWidth = 1;
      ctx.stroke();
      /* superficie di appoggio del componente: accenno di griglia */
      if (f.face === "front" || f.face === "back") {
        ctx.save();
        ctx.clip();
        ctx.strokeStyle = "rgba(0,0,0,.06)";
        ctx.lineWidth = 1;
        for (let g = -1; g <= 1; g += 0.5) {
          const a = project(pointOnFace(f, g * 0.7, -1, 0.6));
          const b = project(pointOnFace(f, g * 0.7, 1, 0.6));
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
        ctx.restore();
      }
    });

    const visible = new Set(faces.map((x) => x.face));
    markers = state.model.parts
      .map((part, index) => {
        if (!visible.has(part.face)) return null;
        const f = faceFrame(part.face, state.model);
        const p = project(pointOnFace(f, part.u, part.v));
        if (p.depth < 2) return null;
        return {
          part,
          index,
          x: p.x,
          y: p.y,
          depth: p.depth,
          r: clamp((cam.focal * 3.3) / p.depth, 4.5, 13)
        };
      })
      .filter(Boolean)
      .sort((a, b) => b.depth - a.depth);

    markers.forEach((m) => {
      const info = partById(m.part.partId);
      const color = read(CAT_COLORS[info.cat] || "--accent", CAT_FALLBACK[info.cat] || "#2a3cff");
      const isSel = state.selected === m.part.id;
      const isHover = hover === m.part.id;

      if (isSel) {
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r + 7, 0, Math.PI * 2);
        ctx.fillStyle = accent;
        ctx.globalAlpha = 0.18;
        ctx.fill();
        ctx.globalAlpha = 1;
      }

      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
      ctx.lineWidth = isSel || isHover ? 2.6 : 2;
      ctx.strokeStyle = isSel || isHover ? accent : surface;
      ctx.stroke();

      ctx.fillStyle = "#ffffff";
      ctx.font = `700 ${Math.max(8, Math.round(m.r * 0.95))}px ${font}`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(String(m.index + 1), m.x, m.y + 0.5);
    });

    const labelled = markers.find((m) => m.part.id === state.selected) || markers.find((m) => m.part.id === hover);
    if (labelled) {
      const info = partById(labelled.part.partId);
      const label = `${labelled.index + 1} · ${info.name}`;
      ctx.font = `600 12.5px ${font}`;
      const pad = 7;
      const tw = ctx.measureText(label).width;
      const bx = clamp(labelled.x - tw / 2 - pad, 6, size.w - tw - pad * 2 - 6);
      const by = labelled.y - labelled.r - 30;
      roundedRect(ctx, bx, by, tw + pad * 2, 24, 8);
      ctx.fillStyle = surface;
      ctx.globalAlpha = 0.96;
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.strokeStyle = edge;
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.fillStyle = text;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(label, bx + pad, by + 12.5);
    }

    if (!state.model.parts.length) {
      ctx.font = `500 13px ${font}`;
      ctx.fillStyle = muted;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        state.armed ? "Tocca il guscio per posizionare" : "Scegli un componente e tocca il guscio",
        size.w / 2,
        size.h - 26
      );
    }
  }

  /* ---- azioni ---- */
  function freeSpot(partId) {
    const candidates = [];
    for (let u = -0.6; u <= 0.61; u += 0.3) {
      for (let v = -0.6; v <= 0.61; v += 0.3) candidates.push([u, v]);
    }
    const sameFace = state.model.parts.filter((p) => p.face === "front");
    let best = candidates[0];
    let bestDist = -1;
    candidates.forEach(([u, v]) => {
      const d = sameFace.length
        ? Math.min(...sameFace.map((p) => Math.hypot(p.u - u, p.v - v)))
        : 1;
      if (d > bestDist) {
        bestDist = d;
        best = [u, v];
      }
    });
    return { face: "front", u: best[0], v: best[1] };
  }

  function nextId() {
    return `pc_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  }

  function addPart(partId) {
    if (!partById(partId)) return null;
    const spot = freeSpot(partId);
    const part = { id: nextId(), partId, ...spot };
    state.model.parts.push(part);
    state.selected = part.id;
    draw();
    notifySelect();
    notify("add");
    return part;
  }

  function remove(id) {
    const before = state.model.parts.length;
    state.model.parts = state.model.parts.filter((p) => p.id !== id);
    if (state.model.parts.length === before) return;
    if (state.selected === id) state.selected = "";
    draw();
    notifySelect();
    notify("remove");
  }

  function clear() {
    if (!state.model.parts.length) return;
    state.model.parts = [];
    state.selected = "";
    draw();
    notifySelect();
    notify("clear");
  }

  function select(id) {
    state.selected = id || "";
    draw();
    notifySelect();
  }

  function arm(partId) {
    state.armed = state.armed === partId ? "" : partId || "";
    canvas.classList.toggle("is-armed", Boolean(state.armed));
    draw();
    notifyArm();
  }

  function setModel(next) {
    state.model = normalizeModel(next);
    if (state.selected && !state.model.parts.some((p) => p.id === state.selected)) state.selected = "";
    draw();
    notifySelect();
  }

  function setDimensions(patch) {
    state.model = normalizeModel({ ...state.model, ...patch });
    draw();
    notify("dims");
  }

  /* ---- puntatore ---- */
  function toLocal(e) {
    const rect = canvas.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
  }

  function hitMarker(pos) {
    let best = null;
    markers.forEach((m) => {
      const d = Math.hypot(m.x - pos.x, m.y - pos.y);
      if (d <= m.r + 8 && (!best || m.depth < best.depth)) best = m;
    });
    return best;
  }

  function onPointerDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    const pos = toLocal(e);
    /* se un componente è scelto, il clic serve a posizionarlo: non intercetta
       i segnaposto già presenti. */
    const hit = state.armed ? null : hitMarker(pos);

    if (state.armed) {
      const spot = pickFace(pos.x, pos.y);
      if (spot) {
        const part = { id: nextId(), partId: state.armed, face: spot.face, u: spot.u, v: spot.v };
        state.model.parts.push(part);
        state.selected = part.id;
        state.armed = "";
        canvas.classList.remove("is-armed");
        draw();
        notifySelect();
        notifyArm();
        notify("add");
        return;
      }
    }

    try {
      canvas.setPointerCapture?.(e.pointerId);
    } catch {
      /* puntatore già rilasciato o evento sintetico: si prosegue lo stesso */
    }
    if (hit) {
      state.selected = hit.part.id;
      drag = { kind: "marker", id: hit.part.id, moved: false };
      draw();
      notifySelect();
    } else {
      drag = { kind: "orbit", x: pos.x, y: pos.y, moved: false };
    }
    setDragging(true);
  }

  function onPointerMove(e) {
    const pos = toLocal(e);

    if (!drag) {
      const hit = hitMarker(pos);
      const id = hit ? hit.part.id : "";
      if (id !== hover) {
        hover = id;
        draw();
      }
      return;
    }

    if (drag.kind === "marker") {
      const spot = pickFace(pos.x, pos.y);
      const part = state.model.parts.find((p) => p.id === drag.id);
      if (spot && part) {
        part.face = spot.face;
        part.u = spot.u;
        part.v = spot.v;
        drag.moved = true;
        draw();
      }
      return;
    }

    const dx = pos.x - drag.x;
    const dy = pos.y - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true;
    drag.x = pos.x;
    drag.y = pos.y;
    state.view.yaw -= dx * 0.011;
    state.view.pitch = clamp(state.view.pitch + dy * 0.011, -1.25, 1.25);
    draw();
  }

  function onPointerUp(e) {
    if (!drag) return;
    const finished = drag;
    drag = null;
    setDragging(false);
    try {
      canvas.releasePointerCapture?.(e.pointerId);
    } catch {
      /* niente da rilasciare */
    }
    if (finished.kind === "marker" && finished.moved) notify("move");
  }

  function onWheel(e) {
    e.preventDefault();
    state.view.zoom = clamp(state.view.zoom * (e.deltaY > 0 ? 0.92 : 1.08), 0.55, 2.6);
    draw();
  }

  function onLeave() {
    if (hover) {
      hover = "";
      draw();
    }
  }

  /* da tastiera: Enter posiziona il componente scelto, le frecce ruotano */
  function onKeyDown(e) {
    if (e.key === "Enter" || e.key === " ") {
      if (!state.armed) return;
      e.preventDefault();
      const partId = state.armed;
      state.armed = "";
      canvas.classList.remove("is-armed");
      addPart(partId);
      notifyArm();
      return;
    }
    const step = 0.14;
    if (e.key === "ArrowLeft") state.view.yaw -= step;
    else if (e.key === "ArrowRight") state.view.yaw += step;
    else if (e.key === "ArrowUp") state.view.pitch = clamp(state.view.pitch - step, -1.25, 1.25);
    else if (e.key === "ArrowDown") state.view.pitch = clamp(state.view.pitch + step, -1.25, 1.25);
    else if (e.key === "+" || e.key === "=") state.view.zoom = clamp(state.view.zoom * 1.08, 0.55, 2.6);
    else if (e.key === "-") state.view.zoom = clamp(state.view.zoom * 0.92, 0.55, 2.6);
    else return;
    e.preventDefault();
    draw();
  }

  function resize() {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(rect.width));
    const h = Math.max(1, Math.round(rect.height));
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    size.w = w;
    size.h = h;
    size.dpr = dpr;
    draw();
  }

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  canvas.addEventListener("pointerleave", onLeave);
  canvas.addEventListener("wheel", onWheel, { passive: false });
  canvas.addEventListener("keydown", onKeyDown);

  if (typeof ResizeObserver === "function") {
    observer = new ResizeObserver(resize);
    observer.observe(canvas);
  }
  window.addEventListener("resize", resize);
  resize();

  /* il tema può cambiare: ridisegna quando cambia la classe sul documento */
  const themeObserver = new MutationObserver(() => draw());
  themeObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class", "data-theme"]
  });

  return {
    getModel: () => normalizeModel(state.model),
    getSelected: () => state.selected,
    getView: () => ({ ...state.view }),
    isDragging: () => Boolean(drag),
    setModel,
    setDimensions,
    add: addPart,
    remove,
    clear,
    select,
    arm,
    getArmed: () => state.armed,
    resetView() {
      state.view = { yaw: -0.62, pitch: 0.42, zoom: 1 };
      draw();
    },
    zoomBy(k) {
      state.view.zoom = clamp(state.view.zoom * k, 0.55, 2.6);
      draw();
    },
    redraw: draw,
    destroy() {
      disposed = true;
      observer?.disconnect();
      themeObserver.disconnect();
      window.removeEventListener("resize", resize);
      canvas.removeEventListener("pointerdown", onPointerDown);
      canvas.removeEventListener("pointermove", onPointerMove);
      canvas.removeEventListener("pointerup", onPointerUp);
      canvas.removeEventListener("pointercancel", onPointerUp);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("wheel", onWheel);
      canvas.removeEventListener("keydown", onKeyDown);
    }
  };
}
