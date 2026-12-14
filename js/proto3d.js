/* ==========================================================================
   Prototipazione 3D della pettorina.
   Modello parametrico del capo (pannello frontale con scollo a V, schiena,
   spalline, cinturini laterali, tasca petto), guscio computerizzato con
   batteria spostabile, componenti da posizionare sulla superficie e tessuto.
   Nessuna libreria: proiezione prospettica su canvas 2D.
   ========================================================================== */

/* ------------------------------------------------------------- catalogo */

/* Solo componenti sfusi — microcontrollori, sensori, moduli — nessun
   prodotto finito. I prezzi sono stime di riferimento al dettaglio. */
export const CATALOG = [
  /* ---------------------------------------------------- unità principale */
  { id: "esp32cam", cat: "mcu", name: "ESP32-CAM", spec: "camera OV2640 2 MP, Wi-Fi e Bluetooth, 4 MB PSRAM", price: 9.9 },
  { id: "esp32cam-mb", cat: "mcu", name: "Scheda ESP32-CAM-MB", spec: "programmatore micro-USB/USB-C per caricare il codice", price: 2.5 },
  { id: "esp32s3", cat: "mcu", name: "ESP32-S3-WROOM CAM", spec: "Wi-Fi e Bluetooth, molti pin, basso consumo, 8 MB PSRAM", price: 24.9 },
  { id: "esp32s3-devkit", cat: "mcu", name: "ESP32-S3 DevKitC-1 clone (N16R8)", spec: "16 MB flash e 8 MB PSRAM, Wi-Fi e Bluetooth: la scheda più economica", price: 7 },
  { id: "xiao-s3-sense", cat: "mcu", name: "Seeed XIAO ESP32S3 Sense", spec: "minuscola, camera e microfono integrati, da indossare", price: 18.5 },
  { id: "esp32c3", cat: "mcu", name: "ESP32-C3", spec: "minuscolo ed economico, Bluetooth ed ESP-NOW", price: 4.9 },
  { id: "raspberry-pi", cat: "mcu", name: "Raspberry Pi Zero 2 W", spec: "mini-computer Linux: video e AI elaborati a bordo", price: 19.9 },
  { id: "ov2640-module", cat: "mcu", name: "Modulo telecamera OV2640", spec: "2 MP, si collega all'ESP32-S3: la scelta più economica", price: 4 },
  { id: "pi-camera", cat: "mcu", name: "Raspberry Pi Camera Module", spec: "per Raspberry Pi Zero 2 W", price: 14.9 },
  { id: "usb-camera", cat: "mcu", name: "Micro-camera USB compatta", spec: "si collega e funziona, senza driver", price: 9.9 },
  { id: "lens-wide", cat: "mcu", name: "Obiettivo grandangolare OV2640", spec: "120° o 160°, sostituibile", price: 4.5 },

  /* ------------------------------------------------------------- sensori */
  { id: "vl53l0x", cat: "sensor", name: "VL53L0X (laser ToF)", spec: "fino a 2 m, I2C: quattro per la pettorina, la scelta più economica", price: 1.5 },
  { id: "vl53l1x", cat: "sensor", name: "VL53L1X (laser ToF)", spec: "fino a 4 m, I2C", price: 6.9 },
  { id: "tca9548a", cat: "sensor", name: "Multiplexer I2C TCA9548A", spec: "gestisce 4 sensori ToF con lo stesso indirizzo", price: 2.8 },
  { id: "hcsr04", cat: "sensor", name: "HC-SR04 (ultrasuoni)", spec: "economico, per i test su banco", price: 1.4 },
  { id: "jsnsr04t", cat: "sensor", name: "JSN-SR04T (ultrasuoni)", spec: "sonda stagna IP67, per ambienti umidi", price: 7.9 },
  { id: "mlx90614", cat: "sensor", name: "MLX90614 (termometro IR)", spec: "calore animale o umano senza contatto (versione clone)", price: 8 },
  { id: "amg8833", cat: "sensor", name: "AMG8833 Grid-EYE (matrice 8×8)", spec: "mappa termica del davanti", price: 39.9 },
  { id: "mlx90640", cat: "sensor", name: "MLX90640 (matrice 32×24)", spec: "termocamera a infrarossi ad alta definizione", price: 59.9 },
  { id: "inmp441", cat: "sensor", name: "Microfono MEMS INMP441", spec: "I2S: clacson, sirene, barche in avvicinamento", price: 3.9 },
  { id: "sen-mic", cat: "sensor", name: "Microfono analogico", spec: "alternativa economica al MEMS", price: 2.4 },
  { id: "bh1750", cat: "sensor", name: "BH1750 (luminosità)", spec: "regola i LED tra sole pieno e buio", price: 2.2 },
  { id: "veml6075", cat: "sensor", name: "VEML6075 (indice UV)", spec: "esposizione solare", price: 4.9 },
  { id: "bme680", cat: "sensor", name: "BME680 (qualità dell'aria)", spec: "VOC, temperatura, umidità e pressione", price: 12.5 },
  { id: "mq135", cat: "sensor", name: "MQ-135 (aria e fumo)", spec: "sensore di gas economico", price: 3.9 },
  { id: "bmp280", cat: "sensor", name: "BMP280 (pressione e quota)", spec: "altitudine relativa al metro", price: 2.1 },
  { id: "bme280", cat: "sensor", name: "BME280 (pressione, temperatura, umidità)", spec: "quota e contesto ambientale", price: 3 },
  { id: "neo6m", cat: "sensor", name: "GPS u-blox NEO-6M", spec: "antenna ceramica attiva, distanza dalla riva", price: 5 },
  { id: "neo8m", cat: "sensor", name: "GPS u-blox NEO-8M", spec: "più preciso del NEO-6M, antenna ceramica", price: 14.9 },
  { id: "mpu6050", cat: "sensor", name: "MPU6050 (IMU 6 assi)", spec: "rollio della testa e accelerazione", price: 2.2 },
  { id: "bno055", cat: "sensor", name: "BNO055 (IMU 9 assi)", spec: "con bussola: in che direzione si nuota", price: 19.9 },
  { id: "water-contact", cat: "sensor", name: "Sensore di contatto acqua", spec: "elettrodi capacitivi: attiva la modalità nuoto", price: 2.5 },
  { id: "sen-pulse", cat: "sensor", name: "Frequenza cardiaca ottica", spec: "a contatto con la pelle (PPG)", price: 12.5 },
  { id: "sen-touch", cat: "sensor", name: "Tocco capacitivo", spec: "un tasto senza parti meccaniche", price: 2.8 },

  /* -------------------------------------------------------- riscaldamento */
  { id: "carbon-pad", cat: "heat", name: "Tappetino riscaldante in fibra di carbonio 5 V", spec: "morbido, lavabile, scalda il torace", price: 14.9 },
  { id: "kapton-film", cat: "heat", name: "Pellicola riscaldante in poliimmide 5 V", spec: "sottile e flessibile, tipo Kapton", price: 7.5 },
  { id: "ds18b20", cat: "heat", name: "Sonda DS18B20 impermeabile IP68", spec: "temperatura interna della pettorina e dell'acqua", price: 4.2 },
  { id: "ntc10k", cat: "heat", name: "Termistore NTC 10K impermeabile", spec: "alternativa economica alla sonda", price: 1.5 },
  { id: "mosfet-irf520", cat: "heat", name: "Modulo MOSFET IRF520", spec: "regola il calore in PWM e lo spegne in sicurezza", price: 2.9 },

  /* ------------------------------------------------------------ feedback */
  { id: "bce1", cat: "feedback", name: "Trasduttore a conduzione ossea", spec: "tipo Dayton Audio BCE-1, 8 Ω / 1 W", price: 12.9 },
  { id: "max98357a", cat: "feedback", name: "Amplificatore MAX98357A", spec: "digitale I2S, classe D", price: 3.9 },
  { id: "pam8403", cat: "feedback", name: "Amplificatore PAM8403", spec: "analogico, 3 W, ultracompatto", price: 1.9 },
  { id: "pam8302a", cat: "feedback", name: "Amplificatore PAM8302A", spec: "analogico, 2,5 W", price: 2.4 },
  { id: "speaker-8", cat: "feedback", name: "Mini speaker 8 Ω 1 W", spec: "per il prototipo rapido", price: 1.5 },
  { id: "buzzer", cat: "feedback", name: "Buzzer attivo", spec: "segnale acustico semplice", price: 0.8 },
  { id: "ws2812b", cat: "feedback", name: "Striscia LED WS2812B (60 LED)", spec: "destra, sinistra e centro con colori diversi", price: 3 },
  { id: "led-bright", cat: "feedback", name: "LED ad alta luminosità (coppia)", spec: "destra, sinistra e centro senza striscia", price: 1.2 },
  { id: "vibmotor", cat: "feedback", name: "Micro-motore a vibrazione a moneta", spec: "3–5 V: quattro per la pettorina", price: 0.75 },
  { id: "drv2605l", cat: "feedback", name: "Driver aptico DRV2605L", spec: "pattern di vibrazione diversi", price: 5.9 },

  /* --------------------------------------------------------- alimentazione */
  { id: "tp4056", cat: "power", name: "Modulo di carica TP4056", spec: "protezione da sovraccarico e cortocircuito", price: 1.8 },
  { id: "mt3608", cat: "power", name: "Convertitore step-up MT3608", spec: "porta i 3,7 V della batteria a 5 V stabili", price: 0.9 },
  { id: "slide-switch", cat: "power", name: "Interruttore a slitta miniaturizzato", spec: "accensione ON/OFF fisica", price: 0.4 },
  { id: "qi-kit", cat: "power", name: "Kit ricarica wireless Qi 5 V 1–2 A", spec: "bobina trasmettitore e ricevitore", price: 6.5 },
  { id: "pogo", cat: "power", name: "Connettore magnetico a pogo pin", spec: "2 o 4 pin, si aggancia da solo", price: 2.2 },
  { id: "rx-coil", cat: "power", name: "Bobina ricevente wireless (RX)", spec: "incollata dentro il guscio, riceve dalla base", price: 3.5 },
  { id: "dock-magnetic", cat: "power", name: "Base di ricarica magnetica", spec: "appoggio del guscio, allineamento con i magneti", price: 9.9 },
  { id: "lipo-2500-heat", cat: "power", name: "Batteria LiPo 3,7 V 2500 mAh (riscaldamento)", spec: "dedicata ai pannelli della pettorina", price: 12.9 },
  { id: "powerbank-5v", cat: "power", name: "Powerbank compatto 5 V", spec: "alternativa alla batteria dedicata", price: 16.9 },

  /* ------------------------------------------------- struttura e materiali */
  { id: "petg", cat: "material", bulk: true, name: "Filamento PETG o ASA (1 kg)", spec: "box posteriore, alloggio camera, base di ricarica", price: 22 },
  { id: "tpu", cat: "material", bulk: true, name: "Filamento TPU (0,5 kg)", spec: "guarnizioni morbide e clip anti-urto", price: 16 },
  { id: "band-elastic", cat: "material", bulk: true, name: "Fascia elastica sportiva traspirante", spec: "supporto per l'uso outdoor", price: 5 },
  { id: "band-silicone", cat: "material", bulk: true, name: "Fascia in silicone", spec: "supporto per il nuoto libero", price: 9 },
  { id: "oring", cat: "material", bulk: true, name: "Guarnizione O-ring in silicone", spec: "sigilla la scocca", price: 3.5 },
  { id: "silicone", cat: "material", bulk: true, name: "Mastice siliconico trasparente", spec: "chiusura stagna della scocca", price: 5 },
  { id: "coating", cat: "material", bulk: true, name: "Vernice isolante per PCB", spec: "conformal coating contro gli schizzi", price: 12 },
  { id: "epoxy", cat: "material", bulk: true, name: "Resina epossidica trasparente", spec: "protegge camera e circuiti", price: 9 },

  /* --------------------------------------------------- minuteria e cablaggio */
  { id: "magnets", cat: "wiring", bulk: true, name: "Magneti in neodimio N52 (10 pezzi)", spec: "dischetti o anello, auto-allineamento tipo MagSafe", price: 4 },
  { id: "fpc-camera", cat: "wiring", bulk: true, name: "Cavo flat per telecamera (FPC)", spec: "dati della camera frontale fino al guscio", price: 1.9 },
  { id: "jst", cat: "wiring", bulk: true, name: "Connettori JST (kit)", spec: "batteria e moduli staccabili", price: 5 },
  { id: "screws", cat: "wiring", bulk: true, name: "Viti M2 e inserti filettati in ottone (kit)", spec: "chiusura della scocca", price: 8 },
  { id: "heatshrink", cat: "wiring", bulk: true, name: "Guaina termorestringente (kit)", spec: "isola le saldature", price: 4 },
  { id: "breadboard", cat: "wiring", bulk: true, name: "Breadboard e cavi Dupont (kit)", spec: "primi test su banco", price: 6 },
  { id: "pcb-set", cat: "wiring", bulk: true, name: "PCB, cavi e minuteria di montaggio (set)", spec: "saldature, connettori e pezzi di ricambio: comprende la stampa 3D", price: 10 },

  /* ------------------------------------------------------------ spedizione */
  { id: "ship-import", cat: "logistics", bulk: true, name: "Spedizione e dazi (ordine unico)", spec: "una sola volta per tutti i componenti", price: 10 }
];

export const CATEGORIES = [
  { id: "mcu", label: "Microcontrollori" },
  { id: "sensor", label: "Sensori" },
  { id: "heat", label: "Riscaldamento" },
  { id: "feedback", label: "Feedback" },
  { id: "power", label: "Alimentazione" },
  { id: "material", label: "Materiali" },
  { id: "wiring", label: "Minuteria" },
  { id: "logistics", label: "Spedizione" }
];

/* Voci generiche tolte dal catalogo perché doppioni dei modelli reali:
   i componenti già posizionati vengono riassegnati al corrispondente. */
const LEGACY_PARTS = {
  "mcu-base": "esp32cam",
  "mcu-plus": "esp32s3",
  "mcu-tiny": "xiao-s3-sense",
  "sen-tof": "vl53l1x",
  "sen-gps": "neo6m",
  "sen-imu": "mpu6050",
  "sen-temp": "bme280",
  "sen-light": "bh1750",
  "sen-vib": "vibmotor",
  "pow-charger": "tp4056"
};

export function resolvePartId(id) {
  return LEGACY_PARTS[id] || id;
}

/* Distinta economica confermata dal team: 20 componenti in 13 voci, 76 € di
   materiale più 10 € di spedizione e dazi (86 € in tutto). Un click la
   dispone sulla pettorina e la porta nella distinta base. */
export const CHEAP_BOM = {
  battery: "li2000",
  bulk: { "pcb-set": 1, "band-elastic": 1, "ship-import": 1 },
  parts: [
    { partId: "esp32s3-devkit", panel: "case", u: 0.3, v: 0.45 },
    { partId: "ov2640-module", panel: "case", u: 0.72, v: 0.45 },
    { partId: "vl53l0x", panel: "case", u: 0.18, v: 0.72 },
    { partId: "vl53l0x", panel: "case", u: 0.38, v: 0.72 },
    { partId: "vl53l0x", panel: "case", u: 0.58, v: 0.72 },
    { partId: "vl53l0x", panel: "case", u: 0.78, v: 0.72 },
    { partId: "mlx90614", panel: "case", u: 0.3, v: 0.2 },
    { partId: "bme280", panel: "case", u: 0.55, v: 0.2 },
    { partId: "neo6m", panel: "case", u: 0.78, v: 0.2 },
    { partId: "tp4056", panel: "case", u: 0.5, v: 0.92 },
    { partId: "pogo", panel: "case", u: 0.88, v: 0.92 },
    { partId: "ws2812b", panel: "front", u: 0.5, v: 0.8 },
    { partId: "kapton-film", panel: "front", u: 0.5, v: 0.5 },
    { partId: "ntc10k", panel: "front", u: 0.34, v: 0.56 },
    { partId: "vibmotor", panel: "front", u: 0.25, v: 0.34 },
    { partId: "vibmotor", panel: "front", u: 0.75, v: 0.34 },
    { partId: "vibmotor", panel: "back", u: 0.3, v: 0.5 },
    { partId: "vibmotor", panel: "back", u: 0.7, v: 0.5 }
  ]
};

/* Sostituisce i componenti del modello con la distinta economica. */
export function applyCheapBom(input) {
  const model = normalizeModel(input);
  const stamp = Date.now().toString(36);
  return {
    ...model,
    battery: CHEAP_BOM.battery,
    parts: CHEAP_BOM.parts.map((p, i) => ({ ...p, id: `bom_${stamp}_${i}` })),
    /* le quantità di materiali ripartono da zero: niente voci vecchie nel conto */
    bulk: { ...CHEAP_BOM.bulk }
  };
}

/* --------------------------------------------------------------- tessuti */
export const FABRICS = [
  {
    id: "neoprene",
    label: "Neoprene nero",
    color: [44, 47, 54],
    sheen: 0.1,
    pricePerM2: 18,
    note: "Liscio, idrorepellente, non traspirante: il più semplice da cucire."
  },
  {
    id: "mesh",
    label: "Mesh traspirante grigio",
    color: [82, 88, 96],
    sheen: 0.06,
    pricePerM2: 9,
    note: "Leggero e traspirante, si asciuga in fretta ma tiene meno il calore."
  },
  {
    id: "reflective",
    label: "Riflettente grigio chiaro",
    color: [186, 192, 200],
    sheen: 0.34,
    pricePerM2: 26,
    note: "Si vede di sera e con poca luce; più rigido e più caro."
  },
  {
    id: "lycra",
    label: "Lycra blu petrolio",
    color: [40, 74, 96],
    sheen: 0.16,
    pricePerM2: 12,
    note: "Molto elastica, aderente; va cucita con punti elastici."
  }
];

/* -------------------------------------------------------------- batterie */
export const BATTERIES = [
  { id: "slim", label: "Batteria 800 mAh", mAh: 800, w: 52, h: 34, t: 8, price: 5.9 },
  { id: "mid", label: "Batteria 1200 mAh", mAh: 1200, w: 62, h: 38, t: 10, price: 7.5 },
  { id: "li2000", label: "Batteria LiPo 2000 mAh 3,7 V", mAh: 2000, w: 66, h: 44, t: 10, price: 9 },
  { id: "max", label: "Batteria 2200 mAh", mAh: 2200, w: 70, h: 50, t: 12, price: 11.9 }
];

/* ----------------------------------------------------- guscio computerizzato */
export const CASE_SIZES = [
  { id: "small", label: "Compatto 96 × 70 × 22 mm", w: 96, h: 70, d: 22 },
  { id: "mid", label: "Standard 110 × 80 × 26 mm", w: 110, h: 80, d: 26 },
  { id: "large", label: "Ampio 130 × 96 × 32 mm", w: 130, h: 96, d: 32 }
];

export const CASE_ANCHORS = [
  { id: "front-center", label: "Davanti, al centro (nella tasca)", theta: 0, yFrac: -0.05, lift: 18 },
  { id: "front-left", label: "Davanti, a sinistra", theta: -52, yFrac: 0.04, lift: 3 },
  { id: "front-right", label: "Davanti, a destra", theta: 52, yFrac: 0.04, lift: 3 },
  { id: "back-center", label: "Dietro, al centro", theta: 180, yFrac: -0.04, lift: 3 },
  { id: "back-left", label: "Dietro, a sinistra", theta: 232, yFrac: 0.04, lift: 3 },
  { id: "back-right", label: "Dietro, a destra", theta: 128, yFrac: 0.04, lift: 3 }
];

export const PANEL_LABELS = {
  front: "davanti",
  back: "dietro",
  "strap-left": "spallina sinistra",
  "strap-right": "spallina destra",
  "band-left": "cinturino sinistro",
  "band-right": "cinturino destro",
  pocket: "tasca petto",
  case: "nel guscio"
};

const CAT_COLORS = { mcu: "--accent", sensor: "--s-rev", heat: "--red", feedback: "--s-fatto", power: "--s-idee" };
const CAT_FALLBACK = { mcu: "#2a3cff", sensor: "#ff9f0a", heat: "#d70015", feedback: "#34c759", power: "#8e8e93" };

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
const lerp3 = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const deg = (d) => (d * Math.PI) / 180;

const LIGHT = norm([-0.5, 0.78, 0.55]);

/* ---------------------------------------------------------------- modello */
export function partById(id) {
  return CATALOG.find((p) => p.id === id) || null;
}
export function batteryById(id) {
  return BATTERIES.find((b) => b.id === id) || BATTERIES[1];
}
export function fabricById(id) {
  return FABRICS.find((f) => f.id === id) || FABRICS[0];
}
export function categoryLabel(id) {
  const c = CATEGORIES.find((x) => x.id === id);
  return c ? c.label : "Altro";
}
export function panelLabel(id) {
  return PANEL_LABELS[id] || "superficie";
}

export function batteryFits(input) {
  const model = normalizeModel(input);
  const b = batteryById(model.battery);
  const c = model.computer;
  return b.w <= c.w - 6 && b.h <= c.h - 6 && b.t <= c.d - 6;
}

export function normalizeModel(input) {
  const raw = input && typeof input === "object" ? input : {};
  const num = (value, fallback, min, max) => {
    const n = Number(value);
    return Number.isFinite(n) && n > 0 ? clamp(Math.round(n), min, max) : fallback;
  };
  const fitRaw = raw.fit && typeof raw.fit === "object" ? raw.fit : {};
  const computerRaw = raw.computer && typeof raw.computer === "object" ? raw.computer : {};
  const bulkRaw = raw.bulk && typeof raw.bulk === "object" ? raw.bulk : {};
  const seen = new Set();

  /* materiali e minuteria: non si posizionano, hanno solo una quantità */
  const bulk = {};
  CATALOG.forEach((p) => {
    if (!p.bulk) return;
    const qty = Math.round(Number(bulkRaw[p.id]) || 0);
    if (qty > 0) bulk[p.id] = Math.min(99, qty);
  });

  const parts = (Array.isArray(raw.parts) ? raw.parts : [])
    .map((p) => (p && typeof p === "object" ? { ...p, partId: resolvePartId(p.partId) } : p))
    .filter((p) => p && partById(p.partId))
    .map((p, i) => {
      let id = String(p.id || "").trim() || `pc${i}_${Math.random().toString(36).slice(2, 7)}`;
      if (seen.has(id)) id = `${id}_${i}`;
      seen.add(id);
      return {
        id,
        partId: p.partId,
        panel: PANEL_LABELS[p.panel] ? p.panel : "front",
        u: clamp(Number(p.u) >= 0 ? Number(p.u) : 0.5, 0.02, 0.98),
        v: clamp(Number(p.v) >= 0 ? Number(p.v) : 0.5, 0.02, 0.98)
      };
    });

  return {
    fit: {
      chest: num(fitRaw.chest, 900, 500, 1600),
      height: num(fitRaw.height, 420, 240, 620),
      depth: num(fitRaw.depth, 240, 140, 420)
    },
    fabric: FABRICS.some((f) => f.id === raw.fabric) ? raw.fabric : "neoprene",
    computer: {
      anchor:
        computerRaw.anchor === "free" || CASE_ANCHORS.some((a) => a.id === computerRaw.anchor)
          ? computerRaw.anchor
          : "front-center",
      w: num(computerRaw.w, 110, 50, 200),
      h: num(computerRaw.h, 80, 40, 180),
      d: num(computerRaw.d, 26, 10, 70),
      free: {
        theta: clamp(Number(computerRaw.free?.theta) || 0, -180, 180),
        yFrac: clamp(Number(computerRaw.free?.yFrac) || 0, -0.45, 0.45)
      },
      locked: Boolean(computerRaw.locked)
    },
    battery: BATTERIES.some((b) => b.id === raw.battery) ? raw.battery : "mid",
    units: Math.max(1, Math.min(500, Math.round(Number(raw.units) || 1))),
    bulk,
    parts
  };
}

/* Stima: componenti posizionati + batteria + stampa del guscio + tessuto. */
export function costOf(input) {
  const model = normalizeModel(input);
  const battery = batteryById(model.battery);
  const fabric = fabricById(model.fabric);

  const counts = new Map();
  model.parts.forEach((p) => counts.set(p.partId, (counts.get(p.partId) || 0) + 1));
  const lines = [...counts.entries()]
    .map(([partId, qty]) => {
      const part = partById(partId);
      return { kind: "part", id: partId, name: part.name, qty, price: part.price, subtotal: round2(qty * part.price) };
    })
    .sort((a, b) => b.subtotal - a.subtotal);

  const volumeCm3 = (model.computer.w * model.computer.h * model.computer.d) / 1000;
  const computer = {
    kind: "computer",
    name: "Stampa del guscio computerizzato",
    qty: 1,
    price: round2(volumeCm3 * 0.05),
    subtotal: round2(volumeCm3 * 0.05),
    note: `${Math.round(volumeCm3)} cm³`
  };

  const areaCm2 = (model.fit.chest / 10) * (model.fit.height / 10) * 1.2;
  const fabricLine = {
    kind: "fabric",
    name: `Tessuto: ${fabric.label}`,
    qty: 1,
    price: round2((areaCm2 / 10000) * fabric.pricePerM2),
    subtotal: round2((areaCm2 / 10000) * fabric.pricePerM2),
    note: `${(areaCm2 / 10000).toFixed(2)} m²`
  };

  const batteryLine = {
    kind: "battery",
    name: battery.label,
    qty: 1,
    price: battery.price,
    subtotal: battery.price,
    note: `${battery.mAh} mAh`
  };

  const bulkLines = Object.entries(model.bulk).map(([id, qty]) => {
    const part = partById(id);
    return {
      kind: "bulk",
      id,
      name: part.name,
      qty,
      price: part.price,
      subtotal: round2(qty * part.price)
    };
  });

  /* il set PCB comprende già stampa 3D, minuteria e tessuto di montaggio:
     contarli di nuovo gonfierebbe la stima */
  const bundled = Boolean(model.bulk["pcb-set"]);
  const extras = bundled ? [batteryLine] : [batteryLine, computer, fabricLine];

  const all = [...lines, ...bulkLines, ...extras];
  const unit = round2(all.reduce((sum, l) => sum + l.subtotal, 0));
  return {
    lines,
    bulkLines,
    extras,
    all,
    count: model.parts.length,
    unit,
    units: model.units,
    total: round2(unit * model.units)
  };
}

export function money(n) {
  return `${round2(Number(n) || 0).toFixed(2).replace(".", ",")} €`;
}

/* ---------------------------------------------------------- geometria capo */
function ellipsePerimeter(a, b) {
  const h = ((a - b) * (a - b)) / ((a + b) * (a + b));
  return Math.PI * (a + b) * (1 + (3 * h) / (10 + Math.sqrt(4 - 3 * h)));
}

/* il torace è dato come circonferenza: si ricava il semiasse frontale */
function solveRadiusA(circumference, b) {
  if (ellipsePerimeter(b, b) >= circumference) return b;
  let lo = b;
  let hi = circumference / 2;
  for (let i = 0; i < 44; i++) {
    const mid = (lo + hi) / 2;
    if (ellipsePerimeter(mid, b) < circumference) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

function buildGeometry(model) {
  const b = model.fit.depth / 2;
  return { a: solveRadiusA(model.fit.chest, b), b, H: model.fit.height };
}

function surfPoint(geo, theta, y, lift = 0) {
  const s = Math.sin(theta);
  const c = Math.cos(theta);
  const nx = s / geo.a;
  const nz = c / geo.b;
  const nl = Math.hypot(nx, nz) || 1;
  return [geo.a * s + (nx / nl) * lift, y, geo.b * c + (nz / nl) * lift];
}

function buildPanels(model) {
  const geo = buildGeometry(model);
  const H = geo.H;
  const frontTH = deg(80);
  const neck = H * 0.3;
  const frontTop = (th) => H / 2 - neck * Math.pow(Math.max(0, 1 - Math.abs(th) / frontTH), 1.5);
  const backTop = () => H / 2 - H * 0.03;
  const panels = [];

  /* davanti: due metà che salgono verso le spalle, scollo a V al centro */
  panels.push({
    id: "front",
    uRes: 20,
    vRes: 12,
    point(u, v) {
      const th = -frontTH + 2 * frontTH * u;
      const yb = -H / 2;
      const yt = frontTop(th);
      return surfPoint(geo, th, yb + (yt - yb) * v, 0);
    }
  });

  /* dietro */
  panels.push({
    id: "back",
    uRes: 20,
    vRes: 12,
    point(u, v) {
      const th = deg(100) + deg(160) * u;
      const yb = -H / 2;
      const yt = backTop();
      return surfPoint(geo, th, yb + (yt - yb) * v, 0);
    }
  });

  /* spalline: nastro che passa sopra la spalla dal davanti al dietro */
  const makeStrap = (sign) => {
    const thF = sign * deg(58);
    const A = surfPoint(geo, thF, frontTop(thF), 2);
    const thB = deg(180) - sign * deg(58);
    const B = surfPoint(geo, thB, backTop(), 2);
    const mid = lerp3(A, B, 0.5);
    mid[1] = H / 2 + H * 0.16;
    const bez = (t) => {
      const it = 1 - t;
      return [
        it * it * A[0] + 2 * it * t * mid[0] + t * t * B[0],
        it * it * A[1] + 2 * it * t * mid[1] + t * t * B[1],
        it * it * A[2] + 2 * it * t * mid[2] + t * t * B[2]
      ];
    };
    const width = 46;
    return {
      id: sign < 0 ? "strap-left" : "strap-right",
      uRes: 4,
      vRes: 14,
      point(u, v) {
        const t = v;
        const p = bez(t);
        const tangent = norm(sub(bez(Math.min(1, t + 0.02)), bez(Math.max(0, t - 0.02))));
        let across = cross([0, 1, 0], tangent);
        if (Math.hypot(across[0], across[1], across[2]) < 1e-5) across = [1, 0, 0];
        across = norm(across);
        return add(p, mul(across, (u - 0.5) * width));
      }
    };
  };
  panels.push(makeStrap(-1));
  panels.push(makeStrap(1));

  /* cinturini laterali con fibbia */
  const makeBand = (sign) => ({
    id: sign < 0 ? "band-left" : "band-right",
    uRes: 5,
    vRes: 3,
    point(u, v) {
      const th = sign * deg(90) + (u - 0.5) * deg(34);
      const y = -H * 0.3 + H * 0.16 * v;
      return surfPoint(geo, th, y, 3);
    }
  });
  panels.push(makeBand(-1));
  panels.push(makeBand(1));

  /* tasca sul petto, rilevata rispetto al pannello frontale */
  panels.push({
    id: "pocket",
    uRes: 8,
    vRes: 8,
    point(u, v) {
      const th = deg(-24) + deg(48) * u;
      const y = -H * 0.2 + H * 0.28 * v;
      return surfPoint(geo, th, y, 16);
    }
  });

  /* superficie del guscio: serve a posizionare i componenti dentro il computer */
  const computer = buildComputer(model, geo);
  const frame = computer.frame;
  panels.push({
    id: "case",
    uRes: 6,
    vRes: 5,
    point(u, v) {
      const across = mul(frame.side, (u - 0.5) * model.computer.w);
      const along = mul(frame.up, (v - 0.5) * model.computer.h);
      return add(add(add(frame.base, across), along), mul(frame.normal, model.computer.d + 0.8));
    }
  });

  return { panels, geo, frontTop, backTop, computer };
}

/* ----------------------------------------------------- scatola del computer */
function buildBox(center, normal, w, h, d) {
  const n = norm(normal);
  const up = [0, 1, 0];
  let side = cross(up, n);
  if (Math.hypot(side[0], side[1], side[2]) < 1e-5) side = [1, 0, 0];
  side = norm(side);
  const upv = norm(cross(n, side));
  const hw = w / 2;
  const hh = h / 2;
  const corner = (su, sv, sd) =>
    add(add(add(center, mul(side, su * hw)), mul(upv, sv * hh)), mul(n, sd * d));

  const faces = [
    [corner(-1, -1, 1), corner(1, -1, 1), corner(1, 1, 1), corner(-1, 1, 1), n],
    [corner(1, -1, 0), corner(-1, -1, 0), corner(-1, 1, 0), corner(1, 1, 0), mul(n, -1)],
    [corner(-1, -1, 0), corner(-1, -1, 1), corner(-1, 1, 1), corner(-1, 1, 0), mul(side, -1)],
    [corner(1, -1, 1), corner(1, -1, 0), corner(1, 1, 0), corner(1, 1, 1), side],
    [corner(-1, 1, 1), corner(1, 1, 1), corner(1, 1, 0), corner(-1, 1, 0), upv],
    [corner(-1, -1, 0), corner(1, -1, 0), corner(1, -1, 1), corner(-1, -1, 1), mul(upv, -1)]
  ];
  return {
    faces: faces.map(([a, b, c, d, nrm]) => ({ p: [a, b, c, d], normal: nrm })),
    frame: { base: center, normal: n, side, up: upv }
  };
}

function buildComputer(model, geo) {
  /* "free" è la posizione dove l'utente ha trascinato il guscio */
  const anchor =
    model.computer.anchor === "free"
      ? { id: "free", label: "Posizione libera", theta: model.computer.free.theta, yFrac: model.computer.free.yFrac, lift: 3 }
      : CASE_ANCHORS.find((x) => x.id === model.computer.anchor) || CASE_ANCHORS[0];
  const theta = deg(anchor.theta);
  const y = anchor.yFrac * geo.H;
  const base = surfPoint(geo, theta, y, anchor.lift);
  const normal = norm([Math.sin(theta) / geo.a, 0, Math.cos(theta) / geo.b]);
  const box = buildBox(base, normal, model.computer.w, model.computer.h, model.computer.d);
  return { anchor, base, normal, faces: box.faces, frame: box.frame };
}

function buildBuckles(model, geo) {
  const H = geo.H;
  const out = [];
  [-1, 1].forEach((sign) => {
    const theta = sign * deg(90);
    const base = surfPoint(geo, theta, -H * 0.22, 5);
    const normal = norm([Math.sin(theta) / geo.a, 0, Math.cos(theta) / geo.b]);
    out.push(...buildBox(base, normal, 14, 30, 9).faces);
  });
  return out;
}

/* --------------------------------------------------------- celle dei pannelli */
function panelCells(panel) {
  const cells = [];
  const grid = [];
  for (let i = 0; i <= panel.uRes; i++) {
    grid[i] = [];
    for (let j = 0; j <= panel.vRes; j++) grid[i][j] = panel.point(i / panel.uRes, j / panel.vRes);
  }
  for (let i = 0; i < panel.uRes; i++) {
    for (let j = 0; j < panel.vRes; j++) {
      cells.push({
        panel: panel.id,
        p: [grid[i][j], grid[i + 1][j], grid[i + 1][j + 1], grid[i][j + 1]],
        u: i / panel.uRes,
        v: j / panel.vRes,
        du: 1 / panel.uRes,
        dv: 1 / panel.vRes
      });
    }
  }
  return cells;
}

function panelPoint(panel, u, v) {
  return panel.point(clamp(u, 0.001, 0.999), clamp(v, 0.001, 0.999));
}

function panelNormal(panel, u, v) {
  const e = 0.01;
  const p = panelPoint(panel, u, v);
  const du = sub(panelPoint(panel, Math.min(0.999, u + e), v), panelPoint(panel, Math.max(0.001, u - e), v));
  const dv = sub(panelPoint(panel, u, Math.min(0.999, v + e)), panelPoint(panel, u, Math.max(0.001, v - e)));
  return norm(cross(du, dv));
}

function parseColor(value, fallback) {
  const v = String(value || "").trim();
  if (v.startsWith("#")) {
    const hex = v.slice(1);
    if (hex.length === 3) {
      return [parseInt(hex[0] + hex[0], 16), parseInt(hex[1] + hex[1], 16), parseInt(hex[2] + hex[2], 16)];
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
      yaw: Number(options.view?.yaw) || 0.42,
      pitch: Number(options.view?.pitch) || 0.14,
      zoom: clamp(Number(options.view?.zoom) || 1, 0.55, 2.6)
    }
  };

  const size = { w: 0, h: 0, dpr: 1 };
  let cam = null;
  let scene = null;
  let markers = [];
  let hover = "";
  let drag = null;
  let disposed = false;
  let observer = null;

  const notify = (reason) => {
    if (typeof options.onModelChange === "function") options.onModelChange(normalizeModel(state.model), reason);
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

  function rebuildScene() {
    const built = buildPanels(state.model);
    const cells = [];
    built.panels.forEach((panel, index) => {
      panelCells(panel).forEach((cell) => cells.push({ ...cell, priority: index }));
    });
    scene = {
      panels: built.panels,
      byId: new Map(built.panels.map((p) => [p.id, p])),
      geo: built.geo,
      cells,
      computer: built.computer,
      buckles: buildBuckles(state.model, built.geo)
    };
  }

  /* ---- camera ---- */
  function updateCamera() {
    if (!scene) rebuildScene();
    const geo = scene.geo;
    const radius = Math.max(80, Math.hypot(geo.a, geo.H / 2) * 1.02);
    const dist = (radius * 3.3) / state.view.zoom;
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
      focal: Math.min(size.w, size.h) / 2 / Math.tan(0.32),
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

  /* intersezione raggio-triangolo (Möller–Trumbore semplificato) */
  function rayTriangle(origin, dir, a, b, c) {
    const e1 = sub(b, a);
    const e2 = sub(c, a);
    const p = cross(dir, e2);
    const det = dot(e1, p);
    if (Math.abs(det) < 1e-7) return null;
    const inv = 1 / det;
    const t0 = sub(origin, a);
    const uu = dot(t0, p) * inv;
    if (uu < -0.001 || uu > 1.001) return null;
    const q = cross(t0, e1);
    const vv = dot(dir, q) * inv;
    if (vv < -0.001 || uu + vv > 1.001) return null;
    const t = dot(e2, q) * inv;
    return t > 0.1 ? { t, u: uu, v: vv } : null;
  }

  /* punto del capo sotto il puntatore: pannello + coordinate, oppure il guscio */
  function pick(px, py, opts = {}) {
    if (!cam || !scene) return null;
    const { origin, dir } = rayFrom(px, py);
    let best = null;

    scene.cells.forEach((cell) => {
      if (opts.ignorePanel && cell.panel === opts.ignorePanel) return;
      const [a, b, c, d] = cell.p;
      const hit = rayTriangle(origin, dir, a, b, c);
      const hit2 = hit || rayTriangle(origin, dir, a, c, d);
      if (!hit2) return;
      if (!best || hit2.t < best.t) {
        let lu = hit2.u;
        let lv = hit2.v;
        if (!hit) {
          /* secondo triangolo: a, c, d */
          lu = 1 - hit2.u - hit2.v;
          lv = hit2.u;
        }
        best = {
          kind: "panel",
          t: hit2.t,
          panel: cell.panel,
          u: clamp(cell.u + lu * cell.du, 0.005, 0.995),
          v: clamp(cell.v + lv * cell.dv, 0.005, 0.995)
        };
      }
    });

    if (!opts.ignoreCase) {
      scene.computer.faces.forEach((face) => {
        const [a, b, c, d] = face.p;
        const hit = rayTriangle(origin, dir, a, b, c) || rayTriangle(origin, dir, a, c, d);
        if (hit && (!best || hit.t < best.t)) best = { kind: "computer", t: hit.t };
      });
    }

    return best;
  }

  /* ---- disegno ---- */
  function draw() {
    if (disposed || !ctx || !size.w || !size.h) return;
    if (!scene) rebuildScene();
    updateCamera();

    const css = getComputedStyle(canvas);
    const read = (name, fallback) => css.getPropertyValue(name).trim() || fallback;
    const edge = read("--line", "#d2d2d7");
    const surface = read("--surface", "#ffffff");
    const text = read("--text", "#1d1d1f");
    const muted = read("--text-2", "#6e6e73");
    const accent = read("--accent", "#2a3cff");
    const font = read("--font", "system-ui");
    const fabric = fabricById(state.model.fabric);

    ctx.setTransform(size.dpr, 0, 0, size.dpr, 0, 0);
    ctx.clearRect(0, 0, size.w, size.h);
    ctx.lineJoin = "round";

    const shade = (normal, base, sheen, interior) => {
      const lit = Math.max(0, dot(normal, LIGHT));
      const k = (interior ? 0.45 : 0.5) + 0.85 * lit;
      const spec = sheen * Math.pow(lit, 3) * 255;
      /* la fodera interna è più chiara: così si legge lo scollo a V */
      const tone = interior ? base.map((ch) => Math.min(255, ch + 58)) : base;
      const channels = tone.map((ch) => clamp(Math.round(ch * k + spec), 0, 255));
      return `rgb(${channels[0]},${channels[1]},${channels[2]})`;
    };

    const quads = [];

    scene.cells.forEach((cell) => {
      const [a, b, c, d] = cell.p;
      const normal = norm(cross(sub(b, a), sub(d, a)));
      const center = mul(add(add(a, b), add(c, d)), 0.25);
      const toCam = sub(cam.camPos, center);
      const interior = dot(normal, toCam) < 0;
      const ps = [a, b, c, d].map(project);
      const depth = ps.reduce((s, p) => s + p.depth, 0) / 4;
      if (depth < 1 || ps.some((p) => p.depth < 1)) return;
      quads.push({
        kind: "fabric",
        points: ps,
        depth,
        /* i bordi dei pannelli fanno da cucitura: danno struttura al capo */
        border:
          cell.u <= 0.0001 ||
          cell.u + cell.du >= 0.9999 ||
          cell.v <= 0.0001 ||
          cell.v + cell.dv >= 0.9999,
        fill: shade(interior ? mul(normal, -1) : normal, fabric.color, fabric.sheen, interior)
      });
    });

    const casePalette = [226, 228, 232];
    const pushBox = (faces) => {
      faces.forEach((face) => {
        const normal = norm(face.normal);
        const center = mul(face.p.reduce((s, p) => add(s, p), [0, 0, 0]), 0.25);
        const toCam = sub(cam.camPos, center);
        if (dot(normal, toCam) < 0) return;
        const ps = face.p.map(project);
        if (ps.some((p) => p.depth < 1)) return;
        quads.push({
          kind: "case",
          points: ps,
          depth: ps.reduce((s, p) => s + p.depth, 0) / 4,
          fill: shade(normal, casePalette, 0.12, false)
        });
      });
    };
    pushBox(scene.computer.faces);
    pushBox(scene.buckles.map((face) => ({ p: face.p, normal: face.normal })));

    /* lo scomparto della batteria, disegnato sulla faccia esterna del guscio */
    const battery = batteryById(state.model.battery);
    const comp = state.model.computer;
    const frame = scene.computer.frame;
    const bayCenter = add(frame.base, mul(frame.normal, comp.d + 0.8));
    const bayFacing = dot(frame.normal, sub(cam.camPos, bayCenter)) > 0;
    const bayFits = batteryFits(state.model);
    let bay = null;
    if (bayFacing) {
      const bw = Math.min(battery.w, comp.w - 6);
      const bh = Math.min(battery.h, comp.h - 6);
      const corners = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1]
      ].map(([su, sv]) => add(add(bayCenter, mul(frame.side, (su * bw) / 2)), mul(frame.up, (sv * bh) / 2)));
      const ps = corners.map(project);
      if (!ps.some((p) => p.depth < 1)) bay = { points: ps, fits: bayFits };
    }

    quads.sort((q1, q2) => q2.depth - q1.depth);
    quads.forEach((q) => {
      ctx.beginPath();
      q.points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.closePath();
      ctx.fillStyle = q.fill;
      ctx.fill();
      if (q.kind === "case") {
        ctx.strokeStyle = "rgba(0,0,0,.16)";
        ctx.lineWidth = 1;
      } else if (q.border) {
        ctx.strokeStyle = "rgba(255,255,255,.22)";
        ctx.lineWidth = 1.5;
      } else {
        ctx.strokeStyle = q.fill;
        ctx.lineWidth = 1;
      }
      ctx.stroke();
    });

    /* guscio bloccato: cornice tratteggiata sulla faccia esterna */
    if (state.model.computer.locked) {
      const corners = scene.computer.faces[0].p.map((point) => project(point));
      if (corners.every((point) => point.depth > 1)) {
        ctx.beginPath();
        corners.forEach((point, i) => (i ? ctx.lineTo(point.x, point.y) : ctx.moveTo(point.x, point.y)));
        ctx.closePath();
        ctx.setLineDash([5, 4]);
        ctx.strokeStyle = accent;
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.setLineDash([]);
      }
    }

    if (bay) {
      ctx.beginPath();
      bay.points.forEach((p, i) => (i ? ctx.lineTo(p.x, p.y) : ctx.moveTo(p.x, p.y)));
      ctx.closePath();
      ctx.fillStyle = bay.fits ? "rgba(0,0,0,.12)" : "rgba(215,0,21,.22)";
      ctx.fill();
      ctx.setLineDash([4, 3]);
      ctx.strokeStyle = bay.fits ? "rgba(0,0,0,.35)" : "rgba(215,0,21,.75)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.setLineDash([]);
    }

    /* segnaposto dei componenti */
    const camDirFromOrigin = cam.zAxis;
    markers = state.model.parts
      .map((part, index) => {
        const panel = scene.byId.get(part.panel) || scene.byId.get("front");
        const point = panelPoint(panel, part.u, part.v);
        const normal = panelNormal(panel, part.u, part.v);
        const facing = dot(normal, sub(cam.camPos, point)) > 0;
        const p = project(add(point, mul(normal, 3)));
        if (p.depth < 2) return null;
        return {
          part,
          index,
          x: p.x,
          y: p.y,
          depth: p.depth,
          facing,
          r: clamp((cam.focal * 7) / p.depth, 5, 12)
        };
      })
      .filter(Boolean)
      .sort((a, b) => (a.facing === b.facing ? b.depth - a.depth : a.facing ? 1 : -1));

    markers.forEach((m) => {
      const info = partById(m.part.partId);
      const color = read(CAT_COLORS[info.cat] || "--accent", CAT_FALLBACK[info.cat] || "#2a3cff");
      const isSel = state.selected === m.part.id;
      const isHover = hover === m.part.id;

      if (!m.facing) ctx.globalAlpha = 0.3;
      if (isSel && m.facing) {
        ctx.beginPath();
        ctx.arc(m.x, m.y, m.r + 7, 0, Math.PI * 2);
        ctx.fillStyle = accent;
        ctx.globalAlpha = 0.18;
        ctx.fill();
        ctx.globalAlpha = m.facing ? 1 : 0.3;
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
      ctx.globalAlpha = 1;
    });

    const labelled =
      state.selected === "computer"
        ? null
        : markers.find((m) => m.part.id === state.selected) || markers.find((m) => m.part.id === hover);
    if (labelled) {
      const info = partById(labelled.part.partId);
      drawLabel(`${labelled.index + 1} · ${info.name}`, labelled.x, labelled.y - labelled.r - 26);
    }

    if (state.selected === "computer") {
      const center = mul(
        scene.computer.faces[0].p.reduce((s, p) => add(s, p), [0, 0, 0]),
        0.25
      );
      const p = project(center);
      const inside = state.model.parts.filter((part) => part.panel === "case").length;
      if (p.depth > 1) {
        drawLabel(
          `Guscio ${state.model.computer.w} × ${state.model.computer.h} × ${state.model.computer.d} mm · ${batteryById(state.model.battery).mAh} mAh${inside ? ` · ${inside} ${inside === 1 ? "componente dentro" : "componenti dentro"}` : ""}${state.model.computer.locked ? " · bloccato" : ""}`,
          p.x,
          p.y - 22
        );
      }
    }

    if (!state.model.parts.length) {
      ctx.font = `500 13px ${font}`;
      ctx.fillStyle = muted;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(
        state.armed ? "Tocca la pettorina, o il guscio per metterlo dentro" : "Scegli un componente e tocca la pettorina o il guscio",
        size.w / 2,
        size.h - 24
      );
    }

    function drawLabel(label, x, y) {
      ctx.font = `600 12.5px ${font}`;
      const pad = 7;
      const tw = ctx.measureText(label).width;
      const bx = clamp(x - tw / 2 - pad, 6, size.w - tw - pad * 2 - 6);
      const by = clamp(y - 12, 6, size.h - 32);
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

    void camDirFromOrigin;
  }

  /* ---- azioni ---- */
  function nextId() {
    return `pc_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  }

  function freeSpot() {
    const candidates = [];
    for (let u = 0.18; u <= 0.83; u += 0.16) {
      for (let v = 0.2; v <= 0.81; v += 0.2) candidates.push([u, v]);
    }
    const onFront = state.model.parts.filter((p) => p.panel === "front");
    let best = candidates[0];
    let bestDist = -1;
    candidates.forEach(([u, v]) => {
      const d = onFront.length
        ? Math.min(...onFront.map((p) => Math.hypot(p.u - u, p.v - v)))
        : 1;
      if (d > bestDist) {
        bestDist = d;
        best = [u, v];
      }
    });
    return { panel: "front", u: best[0], v: best[1] };
  }

  function addPart(partId) {
    if (!partById(partId)) return null;
    const part = { id: nextId(), partId, ...freeSpot() };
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

  /* Blocco del guscio: una volta in posizione non si sposta più per sbaglio. */
  function setLocked(flag) {
    const locked = Boolean(flag);
    if (state.model.computer.locked === locked) return;
    state.model.computer = { ...state.model.computer, locked };
    if (drag && drag.kind === "case" && locked) {
      drag = null;
      setDragging(false);
    }
    draw();
    notify("set");
  }

  function setModel(next) {
    state.model = normalizeModel(next);
    if (state.selected && state.selected !== "computer" && !state.model.parts.some((p) => p.id === state.selected)) {
      state.selected = "";
    }
    rebuildScene();
    draw();
    notifySelect();
    notify("set");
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
      if (d <= m.r + 8 && m.facing && (!best || m.depth < best.depth)) best = m;
    });
    return best;
  }

  function onPointerDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    const pos = toLocal(e);
    const markerHit = state.armed ? null : hitMarker(pos);

    if (state.armed) {
      const spot = pick(pos.x, pos.y);
      if (spot && spot.kind === "panel") {
        const part = { id: nextId(), partId: state.armed, panel: spot.panel, u: spot.u, v: spot.v };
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
      /* evento sintetico o puntatore già rilasciato */
    }

    if (markerHit) {
      state.selected = markerHit.part.id;
      drag = { kind: "marker", id: markerHit.part.id, moved: false };
      draw();
      notifySelect();
    } else {
      /* il guscio si prende e si trascina: toccarlo senza trascinare lo evidenzia.
         Se è bloccato si può solo selezionare. */
      const spot = pick(pos.x, pos.y);
      const onCase = spot && (spot.kind === "computer" || (spot.kind === "panel" && spot.panel === "case"));
      if (onCase) {
        if (state.selected !== "computer") {
          state.selected = "computer";
          draw();
          notifySelect();
        }
        if (state.model.computer.locked) return;
        drag = { kind: "case", moved: false };
        setDragging(true);
        return;
      }
      if (state.selected === "computer") {
        state.selected = "";
        draw();
        notifySelect();
      }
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
      const spot = pick(pos.x, pos.y);
      const part = state.model.parts.find((p) => p.id === drag.id);
      if (spot && spot.kind === "panel" && part) {
        part.panel = spot.panel;
        part.u = spot.u;
        part.v = spot.v;
        drag.moved = true;
        draw();
      }
      return;
    }

    if (drag.kind === "case") {
      const spot = pick(pos.x, pos.y, { ignoreCase: true, ignorePanel: "case" });
      if (spot && spot.kind === "panel") {
        const panel = scene.byId.get(spot.panel);
        if (panel) {
          const world = panelPoint(panel, spot.u, spot.v);
          const theta = (Math.atan2(world[0] / scene.geo.a, world[2] / scene.geo.b) * 180) / Math.PI;
          state.model.computer = {
            ...state.model.computer,
            anchor: "free",
            free: {
              theta: clamp(theta, -180, 180),
              yFrac: clamp(world[1] / scene.geo.H, -0.45, 0.45)
            }
          };
          drag.moved = true;
          rebuildScene();
          draw();
        }
      }
      return;
    }

    const dx = pos.x - drag.x;
    const dy = pos.y - drag.y;
    if (Math.abs(dx) + Math.abs(dy) > 2) drag.moved = true;
    drag.x = pos.x;
    drag.y = pos.y;
    state.view.yaw -= dx * 0.011;
    state.view.pitch = clamp(state.view.pitch + dy * 0.008, -1.1, 1.1);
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
    if ((finished.kind === "marker" || finished.kind === "case") && finished.moved) notify("move");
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

  function onKeyDown(e) {
    if (e.key === "Enter" || e.key === " ") {
      if (state.armed) {
        e.preventDefault();
        const partId = state.armed;
        state.armed = "";
        canvas.classList.remove("is-armed");
        addPart(partId);
        notifyArm();
        return;
      }
      if (state.selected) {
        e.preventDefault();
        remove(state.selected);
      }
      return;
    }
    const step = 0.14;
    if (e.key === "ArrowLeft") state.view.yaw -= step;
    else if (e.key === "ArrowRight") state.view.yaw += step;
    else if (e.key === "ArrowUp") state.view.pitch = clamp(state.view.pitch - step, -1.1, 1.1);
    else if (e.key === "ArrowDown") state.view.pitch = clamp(state.view.pitch + step, -1.1, 1.1);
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

  const themeObserver = new MutationObserver(() => draw());
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class", "data-theme"] });

  rebuildScene();
  resize();

  return {
    getModel: () => normalizeModel(state.model),
    getSelected: () => state.selected,
    getView: () => ({ ...state.view }),
    isDragging: () => Boolean(drag),
    setModel,
    setLocked,
    add: addPart,
    addAt(partId, panel, u, v) {
      if (!partById(partId)) return null;
      const part = { id: nextId(), partId, panel, u, v };
      state.model.parts.push(part);
      state.selected = part.id;
      draw();
      notifySelect();
      notify("add");
      return part;
    },
    remove,
    clear,
    select,
    arm,
    getArmed: () => state.armed,
    resetView() {
      state.view = { yaw: 0.42, pitch: 0.14, zoom: 1 };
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
