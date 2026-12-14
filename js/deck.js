/* ==========================================================================
   PRESENTAZIONE — slide generate dai dati della piattaforma
   --------------------------------------------------------------------------
   Nessun testo fisso da aggiornare a mano: ogni volta che la pagina si
   ridisegna, le slide rileggono scheda progetto, target, prototipo, team e
   scadenze. Se un dato manca, la slide lo dice e offre il collegamento alla
   sezione da compilare.
   ========================================================================== */

import { esc, fmtDate, daysUntil } from "./ui.js";
import {
  normalizeModel, costOf, money, partById, panelLabel, batteryById, fabricById
} from "./proto3d.js";
import { FASCIA_SITE_URL, GITHUB_URL, DEFAULTS } from "./firebase-config.js";

/* ------------------------------------------------------------------ helpers */
const txt = (value) => String(value == null ? "" : value).replace(/\s+/g, " ").trim();

function dayText(date) {
  const d = daysUntil(date);
  if (d === null) return "";
  if (d === 0) return "oggi";
  if (d < 0) return `${Math.abs(d)} giorni fa`;
  return d === 1 ? "domani" : `tra ${d} giorni`;
}

/* Nomi dei componenti che rispondono al filtro, senza doppioni. */
function names(model, test, max = 3) {
  const found = [];
  model.parts.forEach((part) => {
    const info = partById(part.partId);
    if (!info || !test(info)) return;
    if (!found.includes(info.name)) found.push(info.name);
  });
  if (!found.length) return "";
  if (found.length <= max) return found.join(", ");
  return `${found.slice(0, max).join(", ")} e altri ${found.length - max}`;
}

const isCamera = (info) => /camera|CAM\b|OV2640|obiettivo/i.test(`${info.name} ${info.id}`);
const isDetect = (info) => info.cat === "sensor" || isCamera(info);
const isCompute = (info) => info.cat === "mcu" && !isCamera(info);

const stat = (value, label) => ({ value: String(value), label });

/* ============================================================== costruzione */
export function buildSlides(state = {}) {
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
  const members = (state.members || []).filter((m) => m && m.name);
  const reminders = (state.reminders || [])
    .filter((r) => r && !r.done)
    .sort((a, b) => String(a.date || "").localeCompare(String(b.date || "")))
    .slice(0, 4);
  const activity = (state.activity || []).length;

  const days = daysUntil(project.deadline);
  const traits = Array.isArray(target.traits) ? target.traits : [];

  const slides = [];

  /* ------------------------------------------------------------- 01 copertina */
  const projectName = txt(project.name);
  const coverTitle = projectName && projectName !== DEFAULTS.projectName ? projectName : "Pettorina smart da nuoto";

  slides.push({
    id: "copertina",
    tone: "cover",
    kicker: "Samsung Solve for Tomorrow · tecnologie per l'inclusione",
    title: coverTitle,
    lead:
      txt(project.pitch) ||
      "Una pettorina che avvisa chi nuota in mare da solo: distanza dalla riva, ostacoli, acqua fredda. Voce, vibrazione, luce e calore sulla zona del pericolo.",
    stats: [
      stat(cost.count, "componenti in distinta"),
      stat(money(cost.unit), "materiale per pettorina"),
      stat(days === null ? "—" : Math.max(0, days), "giorni alla consegna"),
      stat(`${doneDel}/${deliverables.length}`, "materiali pronti")
    ],
    note: `${projectName && projectName !== DEFAULTS.projectName ? `${projectName} · ` : ""}Squadra: ${txt(project.teamName) || "da definire"} · presentazione generata dalla piattaforma con i dati del sito`
  });

  /* --------------------------------------------------------------- 02 problema */
  const problemBullets = [
    txt(target.barrier) ? `Ostacolo di oggi: ${txt(target.barrier)}` : "",
    txt(target.context) ? `Contesto: ${txt(target.context)}` : "",
    txt(target.evidence) ? `Cosa abbiamo osservato: ${txt(target.evidence)}` : ""
  ].filter(Boolean);

  slides.push({
    id: "problema",
    kicker: "01 · Il problema",
    title: "Chi nuota da solo non vede la riva.",
    lead:
      txt(project.problem) ||
      "In mare aperto mancano i punti di riferimento: la riva si perde, gli ostacoli arrivano senza preavviso e l'acqua fredda toglie sensibilità alle mani.",
    bullets: problemBullets.length ? problemBullets : [
      "La distanza dalla riva non si vede e non si stima.",
      "Barche, boe e bagnanti compaiono senza preavviso.",
      "L'acqua fredda riduce forza e sensibilità delle mani.",
      "Gli strumenti sportivi raramente sono accessibili."
    ],
    todo: txt(project.problem) && problemBullets.length ? null : {
      text: "Questa slide usa la scheda Progetto e la sezione Target: compilale per sostituire il testo di base con i vostri dati.",
      view: "progetto",
      label: "Apri Progetto"
    }
  });

  /* ----------------------------------------------------------------- 03 target */
  const targetBullets = [
    txt(target.ageRange) ? `Fascia d'età: ${txt(target.ageRange)}` : "",
    txt(target.need) ? `Bisogno: ${txt(target.need)}` : "",
    txt(target.usage) ? `Come lo usa: ${txt(target.usage)}` : "",
    txt(target.channel) ? `Dove lo raggiungiamo: ${txt(target.channel)}` : "",
    target.peopleTested ? `Persone già coinvolte: ${target.peopleTested}` : ""
  ].filter(Boolean);

  slides.push({
    id: "target",
    kicker: "02 · Il target",
    title: txt(target.segment) || "A chi serve la pettorina",
    lead:
      txt(target.context) ||
      "Nuotatori non vedenti e ipovedenti che vogliono entrare in acqua da soli, senza un accompagnatore accanto.",
    bullets: targetBullets.length ? targetBullets : [
      "Chi è: da definire nella sezione Target.",
      "Bisogno: da definire.",
      "Prove raccolte: da inserire."
    ],
    stats: [
      stat(traits.length, "caratteristiche scelte"),
      stat(target.peopleTested || 0, "persone coinvolte")
    ],
    todo: txt(target.segment) ? null : {
      text: "La sezione Target è ancora vuota: qui compariranno chi è il target, il bisogno e le prove raccolte.",
      view: "target",
      label: "Apri Target"
    }
  });

  /* --------------------------------------------------------------- 04 soluzione */
  slides.push({
    id: "soluzione",
    kicker: "03 · La soluzione",
    title: "Una fascia che traduce lo spazio in segnali.",
    lead:
      txt(project.solution) ||
      "Un guscio sul petto legge l'ambiente e avvisa subito: la voce dice cosa e dove, la vibrazione e i LED indicano la direzione, il calore segna la zona del pericolo.",
    bullets: [
      txt(target.usage) ? `Uso quotidiano: ${txt(target.usage)}` : "",
      txt(project.technology) ? `Come è fatta: ${txt(project.technology)}` : "",
      "Si indossa sotto la maglia termica: nessun cavo fuori.",
      "La ricarica è magnetica, senza contatti da infilare."
    ].filter(Boolean),
    stats: [
      stat("3", "canali: voce, vibrazione, luce"),
      stat("4", "zone termiche"),
      stat("0", "dipendenze cloud")
    ],
    todo: txt(project.solution) ? null : {
      text: "Il testo di base racconta il concept. Scrivi la vostra soluzione nella scheda Progetto per sostituirlo.",
      view: "progetto",
      label: "Apri Progetto"
    }
  });

  /* ------------------------------------------------------------ 05 come funziona */
  const detect = names(model, isDetect, 3);
  const compute = names(model, isCompute, 2);
  const alertParts = names(model, (info) => info.cat === "feedback", 3);
  const heatParts = names(model, (info) => info.cat === "heat", 2);
  const powerParts = names(model, (info) => info.cat === "power", 2);

  const steps = [
    detect ? `1 · Misura: ${detect}. Distanza, ostacoli, acqua e posizione.` : "",
    compute ? `2 · Decide: ${compute} unisce i dati e sceglie la priorità.` : "",
    alertParts ? `3 · Avvisa: ${alertParts}. Voce, vibrazione e luce per chi non sente o non vede.` : "",
    heatParts ? `4 · Riscalda: ${heatParts}. Si scalda solo la zona del pericolo.` : "",
    powerParts ? `5 · Alimenta: ${powerParts}. Ricarica senza contatti.` : ""
  ].filter(Boolean);

  slides.push({
    id: "funziona",
    kicker: "04 · Come funziona",
    title: "Dal sensore all'avviso, senza cloud.",
    lead: steps.length
      ? "La sequenza è quella della distinta vera del prototipo: si legge la pettorina che avete montato nella sezione Prototipo."
      : "Sequenza di base del concept. Aggiungi i componenti nella sezione Prototipo per leggere qui la vostra distinta.",
    bullets: steps.length ? steps : [
      "1 · Misura: sensori di distanza, telecamera, GPS e temperatura dell'acqua.",
      "2 · Decide: la scheda unisce i dati e sceglie la priorità.",
      "3 · Avvisa: voce, vibrazione e LED verso il pericolo.",
      "4 · Riscalda: solo la zona del pericolo, con taglio di sicurezza."
    ],
    todo: steps.length ? null : {
      text: "La distinta è vuota: questa slide mostra il disegno di base. Posiziona i componenti per renderla reale.",
      view: "prototipo",
      label: "Apri Prototipo"
    }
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
    lead: `${cost.count} componenti sulla pettorina, ${cost.bulkLines.length} materiali di consumo. Guscio da ${model.computer.w} × ${model.computer.h} × ${model.computer.d} mm, ${model.computer.locked ? "posizione bloccata" : "posizione ancora libera"}.`,
    table: anatomyRows.length
      ? {
          head: ["Dove", "Cosa"],
          rows: anatomyRows,
          foot: ["Tessuto e batteria", `${fabric.label} · ${battery.label}`]
        }
      : null,
    bullets: anatomyRows.length ? [] : [
      "Nessun componente posizionato: la distinta della pettorina è vuota.",
      "Apri la sezione Prototipo e tocca la pettorina per montare i pezzi."
    ],
    todo: anatomyRows.length ? null : {
      text: "La tabella si riempie da sola quando monti i componenti sul modello 3D.",
      view: "prototipo",
      label: "Apri Prototipo"
    }
  });

  /* ----------------------------------------------------------------- 07 costi */
  const costRows = cost.all.map((line) => [
    `${line.name}${line.qty > 1 ? ` ×${line.qty}` : ""}`,
    money(line.subtotal)
  ]);

  slides.push({
    id: "costi",
    kicker: "06 · Numeri",
    title: `Materiale del prototipo: ${money(cost.unit)}.`,
    lead: `${cost.all.length} voci preventivate, componenti sfusi e materiali di consumo compresi. Batteria, stampa del guscio e tessuto sono già dentro la somma.`,
    table: {
      head: ["Voce", "Costo"],
      rows: costRows,
      foot: [`Costo per una pettorina · ${cost.units} ${cost.units === 1 ? "esemplare" : "esemplari"}`, money(cost.total)]
    },
    note: "Stima indicativa: non comprende cuciture, spedizioni e IVA.",
    todo: costRows.length <= 3 ? {
      text: "La distinta è quasi vuota: i costi si calcolano dai componenti montati e dal tessuto scelto.",
      view: "prototipo",
      label: "Apri Prototipo"
    } : null
  });

  /* ---------------------------------------------------------- 08 accessibilità */
  slides.push({
    id: "accessibilita",
    kicker: "07 · Accessibilità",
    title: "Progettata con chi la usa.",
    lead: "Il progetto parla di inclusione: anche l'interfaccia e gli avvisi devono funzionare per chi non vede o non sente.",
    bullets: [
      "Voce in italiano: cosa, dove, quanti metri.",
      "Vibrazione e LED direzionali: nessun avviso affidato al solo colore.",
      "Quattro zone termiche: scalda il punto del pericolo, non tutta la schiena.",
      "Funziona senza rete: i calcoli restano nel guscio.",
      "Tema chiaro, scuro o automatico, con testo ad alto contrasto."
    ],
    stats: [stat("3", "canali di feedback"), stat("4", "zone termiche"), stat("IT", "lingua degli avvisi")]
  });

  /* -------------------------------------------------------------- 09 stato */
  slides.push({
    id: "stato",
    kicker: "08 · Stato del lavoro",
    title: "Cosa è già pronto.",
    lead: "Lo stato viene dal lavoro registrato nella piattaforma: attività, materiali e registro.",
    bullets: deliverables.length
      ? deliverables.map((d) => `${d && d.done ? "Pronto" : "Da fare"} · ${(d && d.label) || ""}`)
      : ["Nessun materiale nella scheda Progetto."],
    stats: [
      stat(`${doneTasks}/${tasks.length}`, "attività fatte"),
      stat(`${doneDel}/${deliverables.length}`, "materiali pronti"),
      stat(activity, "voci nel registro"),
      stat(members.length, "persone nel team")
    ],
    todo: deliverables.length ? null : {
      text: "La checklist dei materiali è vuota: compila la scheda Progetto.",
      view: "progetto",
      label: "Apri Progetto"
    }
  });

  /* ----------------------------------------------------------------- 10 piano */
  slides.push({
    id: "piano",
    kicker: "09 · Piano",
    title: days === null ? "Le prossime tappe." : `Mancano ${days} giorni alla consegna.`,
    lead: days === null
      ? "La data di consegna non è ancora impostata. Le tappe qui sotto vengono dalle scadenze del team."
      : `Consegna: ${fmtDate(project.deadline)}. In mezzo restano ${doneDel}/${deliverables.length} materiali da chiudere.`,
    bullets: reminders.length
      ? reminders.map((r) => `${fmtDate(r.date)} · ${r.title}${dayText(r.date) ? ` (${dayText(r.date)})` : ""}`)
      : ["Nessuna scadenza aperta: aggiungine una dalla sezione Scadenze."],
    stats: [
      stat(days === null ? "—" : Math.max(0, days), "giorni alla consegna"),
      stat(reminders.length, "scadenze aperte"),
      stat(tasks.length - doneTasks, "attività aperte")
    ],
    todo: days === null ? {
      text: "Imposta la data di consegna nella scheda Progetto per far comparire il conto alla rovescia.",
      view: "progetto",
      label: "Apri Progetto"
    } : null
  });

  /* ------------------------------------------------------------------ 11 team */
  slides.push({
    id: "team",
    kicker: "10 · Il team",
    title: txt(project.teamName) || "La squadra",
    lead: members.length
      ? `${members.length} persone, ruoli dichiarati e lavoro tracciato nel registro.`
      : "Il team non è ancora compilato. I nomi compaiono qui appena inviti i compagni.",
    bullets: members.length
      ? members.map((m) => `${m.name} · ${m.role || "Membro del team"}`)
      : ["Nessuna persona nel team."],
    todo: members.length ? null : {
      text: "Invita i compagni dalla sezione Team: nomi e ruoli finiscono in questa slide.",
      view: "team",
      label: "Apri Team"
    }
  });

  /* --------------------------------------------------------------- 12 chiusura */
  slides.push({
    id: "chiusura",
    kicker: "11 · Perché conta",
    title: "Autonomia, non solo tecnologia.",
    lead:
      txt(project.impact) ||
      "Chi nuota torna a decidere da solo quando entrare in acqua e quando tornare a riva. Il costo dei materiali resta alla portata di una famiglia.",
    bullets: [
      txt(project.resources) ? `Risorse e partner: ${txt(project.resources)}` : "",
      "Moduli sostituibili: si ripara un pezzo, non tutta la pettorina.",
      "Prototipo dimostrabile dal vivo, con i dati del guscio.",
      "Codice e materiali restano nelle mani della squadra."
    ].filter(Boolean),
    actions: [
      FASCIA_SITE_URL ? { label: "Apri il sito della fascia", href: FASCIA_SITE_URL, primary: true } : null,
      { label: "Codice su GitHub", href: GITHUB_URL, primary: false }
    ].filter(Boolean)
  });

  return slides;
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

function renderSlide(slide, index, total = 1) {
  const tone = slide.tone ? ` slide--${slide.tone}` : "";
  const active = index === 0 ? " is-active" : "";
  const isCover = slide.tone === "cover";

  const statsHtml = slide.stats && slide.stats.length
    ? `<div class="slide__stats${isCover ? " slide__stats--wide" : ""}">${slide.stats
        .map((s) => `<div class="slide__stat"><b>${esc(s.value)}</b><span>${esc(s.label)}</span></div>`)
        .join("")}</div>`
    : "";

  const side = [];
  if (!isCover && statsHtml) side.push(statsHtml);
  const tableHtml = slide.table ? renderTable(slide.table) : "";

  const bullets = slide.bullets && slide.bullets.length
    ? `<ul class="slide__list">${slide.bullets.map((item) => `<li>${esc(item)}</li>`).join("")}</ul>`
    : "";

  /* la copertina va in colonna: titolo, frase e quattro numeri larghi.
     Le tabelle prendono la colonna principale, così restano leggibili. */
  const body = isCover
    ? `${bullets}${statsHtml}`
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

  return `<section class="slide${tone}${active}" role="group" aria-roledescription="slide" aria-label="Slide ${index + 1} di ${total}" data-deck-slide="${index}">
    <p class="slide__kicker">${esc(slide.kicker)}</p>
    <h2 class="slide__title">${esc(slide.title)}</h2>
    ${slide.lead ? `<p class="slide__lead">${esc(slide.lead)}</p>` : ""}
    ${body}
    ${actions}
    ${todo}
    ${slide.note ? `<p class="slide__note">${esc(slide.note)}</p>` : ""}
  </section>`;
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
  <div class="deck" id="deck">
    <div class="deck__bar">
      <div class="deck__id">
        <span class="deck__mark">SFT</span>
        <div class="deck__meta">
          <strong>Presentazione del prodotto</strong>
          <span class="muted small">Dati del sito · aggiornata alle ${esc(time)}</span>
        </div>
      </div>
      <div class="deck__tools">
        <button class="btn btn--sm" type="button" data-deck-action="grid" aria-pressed="false">Tutte le slide</button>
        <button class="btn btn--sm" type="button" data-deck-action="full">Schermo intero</button>
      </div>
    </div>

    <div class="deck__stage" id="deckStage">
      ${slides.map((s, i) => renderSlide(s, i, slides.length)).join("")}
    </div>

    <div class="deck__progress"><span id="deckBar" style="width:${Math.round(100 / slides.length)}%"></span></div>

    <div class="deck__foot">
      <button class="btn btn--sm" type="button" data-deck-action="prev">← Indietro</button>
      <div class="deck__dots" role="tablist" aria-label="Vai alla slide">${dots}</div>
      <span class="deck__count"><b id="deckPos">1</b> / ${slides.length}</span>
      <button class="btn btn--sm btn--primary" type="button" data-deck-action="next">Avanti →</button>
    </div>

    <p class="deck__hint">Frecce o spazio per cambiare slide · F per lo schermo intero · G per tutte le slide</p>
  </div>`;
}
