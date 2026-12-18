/* ==========================================================================
   PRESENTAZIONE — slide generate dai dati della piattaforma
   --------------------------------------------------------------------------
   Poco testo, molta immagine: ogni slide legge scheda progetto, target,
   prototipo, team e scadenze e mostra solo i numeri che servono. Le foto
   stanno in assets/deck/.

   Ogni slide può essere modificata a mano (testi e immagini): le modifiche
   stanno in project.deck[id] e hanno la meglio sui dati generati. Se un
   campo manca, vale il valore automatico.
   ========================================================================== */

import { esc, fmtDate, daysUntil } from "./ui.js";
import {
  normalizeModel, costOf, partById, panelLabel, batteryById, fabricById
} from "./proto3d.js";
import { FASCIA_SITE_URL, GITHUB_URL, DEFAULTS } from "./firebase-config.js";

/* ------------------------------------------------------------------ helpers */
const txt = (value) => String(value == null ? "" : value).replace(/\s+/g, " ").trim();

/* Campi che si possono cambiare dall'editor o chiedere a Steve. */
export const DECK_EDITABLE = ["kicker", "title", "lead", "bullets", "note", "image", "background"];

/* Nomi dei componenti che rispondono al filtro, senza doppioni. */
function names(model, test, max = 2) {
  const found = [];
  model.parts.forEach((part) => {
    const info = partById(part.partId);
    if (!info || !test(info)) return;
    if (!found.includes(info.name)) found.push(info.name);
  });
  if (!found.length) return "";
  if (found.length <= max) return found.join(", ");
  return `${found.slice(0, max).join(", ")} +${found.length - max}`;
}

const isCamera = (info) => /camera|OV2640|obiettivo/i.test(`${info.name} ${info.id}`);
const isDetect = (info) => info.cat === "sensor" || isCamera(info);
const isCompute = (info) => info.cat === "mcu" && !isCamera(info);

const stat = (value, label) => ({ value: String(value), label });

const PHOTO = {
  cover: "assets/deck/cover.jpg",
  sea: "assets/deck/mare.jpg",
  vest: "assets/deck/pettorina.jpg",
  case: "assets/deck/guscio.jpg"
};

/* ============================================================== costruzione */
function baseSlidesRaw(state = {}) {
  const project = state.project || {};
  const target = project.targetProfile || {};
  const model = normalizeModel(project.prototype);
  const cost = costOf(model);
  const fabric = fabricById(model.fabric);
  const battery = batteryById(model.battery);

  const tasks = (state.tasks || []).filter(Boolean);
  const doneTasks = tasks.filter((t) => t.status === "fatto").length;
  const deliverables = Array.isArray(project.deliverables) ? project.deliverables : [];
  const doneDel = deliverables.filter((d) => d && d.done).length;
  const nextDel = deliverables.filter((d) => d && !d.done).slice(0, 3);
  const members = (state.members || []).filter((m) => m && m.name);
  const reminders = (state.reminders || [])
    .filter((r) => r && !r.done)
    .sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")))
    .slice(0, 3);
  const activity = (state.activity || []).length;

  const days = daysUntil(project.deadline);
  const traits = Array.isArray(target.traits) ? target.traits : [];

  const projectName = txt(project.name);
  const hasName = projectName && projectName !== DEFAULTS.projectName;
  const slides = [];

  /* ------------------------------------------------------------- 01 copertina */
  slides.push({
    id: "copertina",
    tone: "photo",
    background: PHOTO.cover,
    kicker: "Samsung Solve for Tomorrow · inclusione",
    title: hasName ? projectName : "Pettorina smart da nuoto",
    lead: txt(project.pitch) || "Avvisi in mare aperto: riva, ostacoli, freddo. Voce, vibrazione, luce e calore.",
    stats: [
      stat(cost.count, "componenti"),
      stat(members.length, members.length === 1 ? "persona nel team" : "persone nel team"),
      stat(days === null ? "—" : Math.max(0, days), "giorni alla consegna"),
      stat(`${doneDel}/${deliverables.length}`, "materiali pronti")
    ],
    note: txt(project.teamName) ? `Squadra ${txt(project.teamName)}` : "Presentazione generata dai dati del sito"
  });

  /* --------------------------------------------------------------- 02 problema */
  const problemBullets = [
    txt(target.barrier) ? `Oggi: ${txt(target.barrier)}` : "",
    txt(target.evidence) ? `Prove: ${txt(target.evidence)}` : ""
  ].filter(Boolean);

  slides.push({
    id: "problema",
    kicker: "01 · Il problema",
    title: "Chi nuota da solo non vede la riva.",
    lead: txt(project.problem) || "In mare aperto mancano i riferimenti: la riva si perde, gli ostacoli arrivano senza preavviso.",
    bullets: (problemBullets.length ? problemBullets : [
      "Nessun riferimento per tornare a riva.",
      "Barche e ostacoli senza preavviso."
    ]).slice(0, 2),
    image: { src: PHOTO.sea, alt: "Mare aperto senza punti di riferimento" },
    todo: txt(project.problem) ? null : {
      text: "Testo di base: i vostri dati arrivano da Progetto e Target.",
      view: "progetto",
      label: "Apri Progetto"
    }
  });

  /* ----------------------------------------------------------------- 03 target */
  const targetBullets = [
    txt(target.ageRange) ? `Età: ${txt(target.ageRange)}` : "",
    txt(target.usage) ? `Uso: ${txt(target.usage)}` : "",
    txt(target.channel) ? `Canale: ${txt(target.channel)}` : ""
  ].filter(Boolean);

  slides.push({
    id: "target",
    kicker: "02 · Il target",
    title: txt(target.segment) || "A chi serve",
    lead: txt(target.need) || "Serve sapere dove è la riva e quanta strada manca.",
    bullets: (targetBullets.length ? targetBullets : [
      "Chi è: da definire in Target."
    ]).slice(0, 3),
    stats: [
      stat(traits.length, "caratteristiche"),
      stat(target.peopleTested || 0, "persone coinvolte")
    ],
    todo: txt(target.segment) ? null : {
      text: "La sezione Target è vuota.",
      view: "target",
      label: "Apri Target"
    }
  });

  /* --------------------------------------------------------------- 04 soluzione */
  slides.push({
    id: "soluzione",
    kicker: "03 · La soluzione",
    title: "Una fascia che traduce lo spazio in segnali.",
    lead: txt(project.solution) || "Voce, vibrazione, luce e calore: un canale per ogni senso.",
    bullets: [
      txt(target.usage) ? `Uso: ${txt(target.usage)}` : "Sotto la maglia termica, nessun cavo fuori.",
      "Ricarica magnetica: si appoggia e si aggancia."
    ].slice(0, 2),
    image: { src: PHOTO.vest, alt: "Pettorina tecnica con il guscio elettronico sul petto" },
    stats: [
      stat("3", "canali"),
      stat("4", "zone termiche"),
      stat("0", "cloud")
    ],
    todo: txt(project.solution) ? null : {
      text: "Testo di base: la vostra soluzione si scrive in Progetto.",
      view: "progetto",
      label: "Apri Progetto"
    }
  });

  /* ------------------------------------------------------------ 05 come funziona */
  const detect = names(model, isDetect, 2);
  const compute = names(model, isCompute, 1);
  const alertParts = names(model, (info) => info.cat === "feedback", 2);
  const heatParts = names(model, (info) => info.cat === "heat", 1);

  const steps = [
    detect ? `Misura · ${detect}` : "",
    compute ? `Decide · ${compute}` : "",
    alertParts ? `Avvisa · ${alertParts}` : "",
    heatParts ? `Riscalda · ${heatParts}` : ""
  ].filter(Boolean);

  slides.push({
    id: "funziona",
    kicker: "04 · Come funziona",
    title: "Dal sensore all'avviso, senza cloud.",
    lead: steps.length ? "La sequenza della distinta vera." : "Sequenza di base: monta i componenti per aggiornarla.",
    bullets: steps.length ? steps : [
      "Misura · distanza, camera, GPS",
      "Decide · la scheda sceglie la priorità",
      "Avvisa · voce, vibrazione, LED",
      "Riscalda · solo la zona del pericolo"
    ],
    image: { src: PHOTO.case, alt: "Guscio stampato in 3D con camera e contatti di ricarica" }
  });

  /* -------------------------------------------------------------- 06 anatomia */
  const byPanel = new Map();
  model.parts.forEach((part) => {
    const info = partById(part.partId);
    if (!info) return;
    if (!byPanel.has(part.panel)) byPanel.set(part.panel, new Map());
    const bucket = byPanel.get(part.panel);
    bucket.set(info.name, (bucket.get(info.name) || 0) + 1);
  });
  const anatomyRows = [...byPanel.entries()].map(([panel, bucket]) => [
    panelLabel(panel),
    [...bucket.entries()].map(([name, qty]) => (qty > 1 ? `${name} ×${qty}` : name)).join(", ")
  ]);

  slides.push({
    id: "anatomia",
    kicker: "05 · Anatomia",
    title: "Dove va ogni pezzo.",
    lead: `${cost.count} componenti · guscio ${model.computer.w} × ${model.computer.h} × ${model.computer.d} mm${model.computer.locked ? " · bloccato" : ""}`,
    table: anatomyRows.length
      ? {
          head: ["Dove", "Cosa"],
          rows: anatomyRows,
          foot: ["Tessuto e batteria", `${fabric.label} · ${battery.label}`]
        }
      : null,
    bullets: anatomyRows.length ? [] : ["Nessun componente montato."],
    todo: anatomyRows.length ? null : {
      text: "La tabella si riempie dal modello 3D.",
      view: "prototipo",
      label: "Apri Prototipo"
    }
  });

  /* ---------------------------------------------------------- 06 accessibilità */
  slides.push({
    id: "accessibilita",
    kicker: "06 · Accessibilità",
    title: "Progettata con chi la usa.",
    lead: "Un canale per ogni senso.",
    bullets: [
      "Voce in italiano: cosa, dove, metri.",
      "Vibrazione e LED direzionali; mai solo il colore.",
      "Riscalda solo la zona del pericolo."
    ],
    stats: [
      stat("3", "canali"),
      stat("4", "zone"),
      stat("IT", "lingua"),
      stat("0", "rete")
    ]
  });

  /* -------------------------------------------------------------- 07 stato */
  slides.push({
    id: "stato",
    kicker: "07 · Stato del lavoro",
    title: "Cosa è già pronto.",
    lead: "Numeri del sito, non promesse.",
    bullets: nextDel.length
      ? nextDel.map((d) => `Da fare · ${d.label}`)
      : ["Tutti i materiali sono pronti."],
    bars: [
      { label: "Materiali pronti", value: doneDel, total: deliverables.length },
      { label: "Attività fatte", value: doneTasks, total: tasks.length }
    ],
    stats: [
      stat(activity, "voci nel registro"),
      stat(members.length, "persone")
    ]
  });

  /* ----------------------------------------------------------------- 08 piano */
  slides.push({
    id: "piano",
    kicker: "08 · Piano",
    title: days === null ? "Le prossime tappe." : `Mancano ${days} giorni.`,
    lead: days === null
      ? "Data di consegna da impostare."
      : `Consegna ${fmtDate(project.deadline)} · ${doneDel}/${deliverables.length} materiali.`,
    bullets: reminders.length
      ? reminders.map((r) => `${fmtDate(r.date)} · ${r.title}`)
      : ["Nessuna scadenza aperta."],
    stats: [
      stat(reminders.length, "scadenze"),
      stat(tasks.length - doneTasks, "attività aperte")
    ],
    todo: days === null ? {
      text: "Imposta la data di consegna in Progetto.",
      view: "progetto",
      label: "Apri Progetto"
    } : null
  });

  /* ------------------------------------------------------------------ 09 team */
  slides.push({
    id: "team",
    kicker: "09 · Il team",
    title: txt(project.teamName) || "La squadra",
    lead: members.length ? `${members.length} persone, ruoli dichiarati.` : "Team da compilare.",
    bullets: members.length
      ? members.slice(0, 6).map((m) => `${m.name} · ${m.role || "Membro"}`)
      : ["Nessuna persona nel team."],
    todo: members.length ? null : {
      text: "Invita i compagni da Team.",
      view: "team",
      label: "Apri Team"
    }
  });

  /* --------------------------------------------------------------- 10 chiusura */
  slides.push({
    id: "chiusura",
    tone: "photo",
    background: PHOTO.cover,
    kicker: "10 · Perché conta",
    title: "Autonomia, non solo tecnologia.",
    lead: txt(project.impact) || "Chi nuota torna a decidere da solo quando entrare in acqua e quando tornare.",
    bullets: ["Moduli sostituibili: si ripara un pezzo.", "Codice e materiali restano alla squadra."],
    actions: [
      FASCIA_SITE_URL ? { label: "Sito della fascia", href: FASCIA_SITE_URL, primary: true } : null,
      { label: "Codice su GitHub", href: GITHUB_URL, primary: false }
    ].filter(Boolean)
  });

  return slides;
}

/* Applica le modifiche salvate in project.deck sopra i valori automatici. */
function applyOverride(slide, ov) {
  if (!ov || typeof ov !== "object") return slide;
  const out = { ...slide };
  if (typeof ov.kicker === "string" && ov.kicker.trim()) out.kicker = ov.kicker;
  if (typeof ov.title === "string" && ov.title.trim()) out.title = ov.title;
  if (typeof ov.lead === "string" && ov.lead.trim()) out.lead = ov.lead;
  if (typeof ov.note === "string" && ov.note.trim()) out.note = ov.note;
  if (Array.isArray(ov.bullets)) {
    const list = ov.bullets.map((x) => txt(x)).filter(Boolean);
    if (list.length) out.bullets = list;
  }
  if (ov.image === null) out.image = null;
  else if (ov.image && typeof ov.image === "object" && typeof ov.image.src === "string") {
    if (ov.image.src.trim()) {
      out.image = { src: ov.image.src.trim(), alt: ov.image.alt || out.image?.alt || "" };
    } else {
      out.image = null;
    }
  }
  if (typeof ov.background === "string" && ov.background.trim()) out.background = ov.background.trim();
  return out;
}

export function baseSlides(state = {}) {
  return baseSlidesRaw(state);
}

export function buildSlides(state = {}) {
  const overrides = state.project?.deck || {};
  return baseSlides(state).map((slide) => applyOverride(slide, overrides[slide.id]));
}

/* ================================================================== disegno */
function renderTable(table) {
  if (!table) return "";
  const rows = table.rows.map((row) => `<tr><td>${esc(row[0])}</td><td>${esc(row[1])}</td></tr>`).join("");
  const foot = table.foot
    ? `<tfoot><tr><th scope="row">${esc(table.foot[0])}</th><td>${esc(table.foot[1])}</td></tr></tfoot>`
    : "";
  return `<div class="slide__tablewrap"><table class="slide__table">
    <thead><tr><th scope="col">${esc(table.head[0])}</th><th scope="col">${esc(table.head[1])}</th></tr></thead>
    <tbody>${rows}</tbody>${foot}
  </table></div>`;
}

function renderBars(bars) {
  if (!bars || !bars.length) return "";
  return `<div class="slide__bars">${bars.map((b) => {
    const pct = b.total ? Math.round((b.value / b.total) * 100) : 0;
    return `<div class="slide__bar">
      <span class="slide__bar-label">${esc(b.label)}</span>
      <span class="slide__bar-value">${b.value}/${b.total}</span>
      <span class="progress"><span class="progress__bar" style="width:${pct}%"></span></span>
    </div>`;
  }).join("")}</div>`;
}

function renderSlide(slide, index, total = 1) {
  const isPhoto = slide.tone === "photo" || Boolean(slide.background);
  const tone = isPhoto ? " slide--photo" : "";
  const active = index === 0 ? " is-active" : "";

  const statsHtml = slide.stats && slide.stats.length
    ? `<div class="slide__stats${isPhoto ? " slide__stats--wide" : ""}">${slide.stats
        .map((s) => `<div class="slide__stat"><b>${esc(s.value)}</b><span>${esc(s.label)}</span></div>`)
        .join("")}</div>`
    : "";

  const side = [];
  if (slide.image) {
    side.push(`<figure class="slide__figure"><img src="${esc(slide.image.src)}" alt="${esc(slide.image.alt)}" loading="lazy" decoding="async"></figure>`);
  }
  if (!isPhoto && statsHtml) side.push(statsHtml);
  if (slide.bars) side.push(renderBars(slide.bars));

  const tableHtml = slide.table ? renderTable(slide.table) : "";

  const bullets = slide.bullets && slide.bullets.length
    ? `<ul class="slide__list">${slide.bullets.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>`
    : "";

  /* foto in copertina e in chiusura: testo sopra un velo scuro */
  const back = slide.background
    ? `<div class="slide__bg" style="background-image:url('${esc(slide.background)}')" aria-hidden="true"></div>`
    : "";

  const body = isPhoto && !slide.image
    ? `<div class="slide__body slide__body--single"><div class="slide__text">${bullets}</div></div>${statsHtml}`
    : bullets || side.length || tableHtml
      ? `<div class="slide__body${side.length ? "" : " slide__body--single"}">
          <div class="slide__text">${bullets}${tableHtml}</div>
          ${side.length ? `<div class="slide__side">${side.join("")}</div>` : ""}
        </div>`
      : "";

  const actions = slide.actions && slide.actions.length
    ? `<div class="slide__actions">${slide.actions
        .map((a) => `<a class="btn${a.primary ? " btn--primary" : ""}" href="${esc(a.href)}" target="_blank" rel="noopener">${esc(a.label)}</a>`)
        .join("")}</div>`
    : "";

  const todo = slide.todo
    ? `<div class="slide__todo">
        <span>${esc(slide.todo.text)}</span>
        <button class="btn btn--sm" type="button" data-action="go" data-view="${esc(slide.todo.view)}">${esc(slide.todo.label)}</button>
      </div>`
    : "";

  const num = String(index + 1).padStart(2, "0");

  return `<section class="slide${tone}${active}" role="group" aria-roledescription="slide" aria-label="Slide ${index + 1} di ${total}" data-deck-slide="${index}" data-slide-id="${esc(slide.id)}">
    ${back}
    <span class="slide__num" aria-hidden="true">${num}<i>/${String(total).padStart(2, "0")}</i></span>
    <p class="slide__kicker">${esc(slide.kicker)}</p>
    <h2 class="slide__title">${esc(slide.title)}</h2>
    ${slide.lead ? `<p class="slide__lead">${esc(slide.lead)}</p>` : ""}
    ${body}
    ${actions}
    ${todo}
    ${slide.note ? `<p class="slide__note">${esc(slide.note)}</p>` : ""}
  </section>`;
}

/* Pannello di modifica: si apre con il pulsante "Modifica" e lavora sulla
   slide che si sta guardando. I campi li riempie app.js. */
function renderEditor() {
  return `<aside class="deck__editor" id="deckEditor" hidden aria-label="Modifica della slide">
    <div class="deck__editor-head">
      <strong id="deckEditorTitle">Modifica slide</strong>
      <span class="deck__editor-hint">Le modifiche valgono per tutto il team. Lascia vuoto un campo per tornare al testo automatico.</span>
    </div>
    <form class="deck__editor-grid" id="deckEditorForm" autocomplete="off">
      <label class="deck__field"><span>Occhiello</span><input id="deckEditKicker" name="kicker" type="text"></label>
      <label class="deck__field"><span>Titolo</span><input id="deckEditTitle" name="title" type="text"></label>
      <label class="deck__field deck__field--wide"><span>Sottotitolo</span><textarea id="deckEditLead" name="lead" rows="2"></textarea></label>
      <label class="deck__field deck__field--wide"><span>Punti elenco (uno per riga)</span><textarea id="deckEditBullets" name="bullets" rows="3"></textarea></label>
      <label class="deck__field"><span>Nota in fondo</span><input id="deckEditNote" name="note" type="text"></label>
      <label class="deck__field"><span>Immagine (link)</span><input id="deckEditImage" name="image" type="url" placeholder="https://…"></label>
      <label class="deck__field deck__field--file"><span>Oppure carica un'immagine</span><input id="deckEditFile" type="file" accept="image/*"></label>
      <label class="deck__field"><span>Sfondo (link)</span><input id="deckEditBg" name="background" type="url" placeholder="https://…"></label>
      <label class="deck__field deck__field--file"><span>Oppure carica lo sfondo</span><input id="deckEditBgFile" type="file" accept="image/*"></label>
    </form>
    <div class="deck__editor-actions">
      <button class="btn btn--sm" type="button" data-deck-action="edit-reset">Ripristina questa slide</button>
      <span class="deck__editor-spacer"></span>
      <button class="btn btn--sm" type="button" data-deck-action="edit-close">Chiudi</button>
      <button class="btn btn--sm btn--primary" type="button" data-deck-action="edit-save">Salva modifiche</button>
    </div>
  </aside>`;
}

/* Tutte le slide sono nel documento: i pulsanti cambiano quella visibile senza
   ridisegnare la pagina, così i dati restano quelli del momento del disegno. */
export function renderPresentazione(state = {}) {
  const slides = buildSlides(state);
  const time = new Date().toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
  const dots = slides
    .map((s, i) => `<button class="deck__dot" type="button" data-deck-go="${i}" role="tab" aria-selected="${i === 0 ? "true" : "false"}" aria-label="Slide ${i + 1}: ${esc(s.title)}" title="${esc(s.title)}"></button>`)
    .join("");

  return `
  <div class="deck" id="deck" data-dir="next">
    <div class="deck__bar">
      <div class="deck__id">
        <span class="deck__mark">SFT</span>
        <div class="deck__meta">
          <strong>Presentazione del prodotto</strong>
          <span class="deck__meta-sub">Dati del sito · aggiornata alle ${esc(time)}</span>
        </div>
      </div>
      <div class="deck__tools">
        <button class="btn btn--sm" type="button" data-deck-action="edit" aria-pressed="false">Modifica</button>
        <button class="btn btn--sm" type="button" data-deck-action="grid" aria-pressed="false">Tutte le slide</button>
        <button class="btn btn--sm" type="button" data-deck-action="full">Schermo intero</button>
      </div>
    </div>

    <div class="deck__stage" id="deckStage">
      ${slides.map((s, i) => renderSlide(s, i, slides.length)).join("")}
    </div>

    ${renderEditor()}

    <div class="deck__progress"><span id="deckBar" style="width:${Math.round(100 / slides.length)}%"></span></div>

    <div class="deck__foot">
      <button class="btn btn--sm" type="button" data-deck-action="prev">← Indietro</button>
      <div class="deck__dots" role="tablist" aria-label="Vai alla slide">${dots}</div>
      <span class="deck__count"><b id="deckPos">1</b> / ${slides.length}</span>
      <button class="btn btn--sm btn--primary" type="button" data-deck-action="next">Avanti →</button>
    </div>

    <p class="deck__hint">Frecce o spazio per cambiare slide · F per lo schermo intero · G per tutte le slide · M per modificare</p>
  </div>`;
}
