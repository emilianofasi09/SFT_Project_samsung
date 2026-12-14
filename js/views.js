/* =============================================================================
   VIEWS — funzioni pure: (state, filters) → HTML
   ========================================================================== */

import {
  esc, nl2br, avatar, initials, fmtDate, fmtDateLong, fmtDateTime, fmtDayMonth, relTime,
  daysUntil, fmtSize, ICONS, toISO, hueOf
} from "./ui.js";
import { STATUSES, PRIORITIES, DOC_CATEGORIES, statusLabel, DEFAULTS } from "./store.js";
import { GITHUB_URL, FASCIA_SITE_URL, FASCIA_REPO_URL, googleDrive as DRIVE_CONFIG } from "./firebase-config.js";
import { folderIdFromUrl } from "./drive.js";
import {
  CATALOG, CATEGORIES, FABRICS, BATTERIES, CASE_ANCHORS, CASE_SIZES,
  normalizeModel, costOf, money, partById, categoryLabel, panelLabel,
  batteryById, fabricById, batteryFits
} from "./proto3d.js";
import { renderPresentazione } from "./deck.js";

/* ------------------------------------------------------------------ helpers */
export function isOnline(p) {
  return Boolean(p && p.online && Date.now() - (p.lastSeen || 0) < DEFAULTS.onlineWindowMs);
}

/* Ultimo accesso di un componente: online adesso oppure quanto tempo fa. */
export function lastSeenLabel(online, lastSeen) {
  if (online) return "Online ora";
  if (!lastSeen) return "Non ancora entrato";
  const diff = Date.now() - new Date(lastSeen).getTime();
  if (diff < 60000) return "Visto meno di un minuto fa";
  return `Ultimo accesso ${relTime(lastSeen)}`;
}

/* Chi può gestire gli inviti: il team leader o chi ha ricevuto la sua autorizzazione. */
export function isTeamLeader(state) {
  const me = (state.members || []).find((m) => m.uid === state.user?.uid) || {};
  return (me.role || state.user?.role || "") === "Team leader";
}

export function canInviteMembers(state) {
  const me = (state.members || []).find((m) => m.uid === state.user?.uid) || {};
  return isTeamLeader(state) || me.canInvite === true;
}

export function onlineMembers(state) {
  return state.presence
    .filter(isOnline)
    .map((p) => ({
      ...p,
      name: state.members.find((m) => m.uid === p.uid)?.name || p.name || "Compagno"
    }));
}

const memberName = (state, uid) => state.members.find((m) => m.uid === uid)?.name || "";
const memberRole = (state, uid) => state.members.find((m) => m.uid === uid)?.role || "";

const VIEW_LABELS = {
  dashboard: "Dashboard",
  kanban: "Attività",
  archivio: "Archivio",
  scadenze: "Scadenze",
  team: "Team",
  attivita: "Registro",
  progetto: "Progetto",
  target: "Target",
  prototipo: "Prototipo",
  setup: "Setup"
};

function dueTag(ts) {
  const d = daysUntil(ts);
  if (d === null) return "";
  if (d < 0) return `<span class="tag tag--red">${Math.abs(d)} g fa</span>`;
  if (d === 0) return `<span class="tag tag--amber">oggi</span>`;
  if (d <= 7) return `<span class="tag tag--amber">tra ${d} g</span>`;
  return `<span class="tag tag--ghost">tra ${d} g</span>`;
}

function emptyState(title, text, action = "") {
  return `<div class="empty">
    <div class="empty__title">${esc(title)}</div>
    <p>${esc(text)}</p>
    ${action}
  </div>`;
}

/* ================================================================== DASHBOARD */
export function renderDashboard(state) {
  const tasks = state.tasks || [];
  const members = state.members || [];
  const me = state.user?.uid;
  const done = tasks.filter((t) => t.status === "fatto").length;
  const total = tasks.length;
  const byDue = (a, b) => String(a.dueDate || "9999").localeCompare(String(b.dueDate || "9999"));
  const open = tasks.filter((t) => t.status !== "fatto");
  const mine = open.filter((t) => t.assignee === me).sort(byDue);
  const unassigned = open.filter((t) => !t.assignee).length;
  const others = tasks
    .filter((t) => (t.status === "in-corso" || t.status === "revisione") && t.assignee && t.assignee !== me)
    .sort(byDue)
    .slice(0, 4);
  const online = new Map(onlineMembers(state).map((p) => [p.uid, p]));
  const deadline = state.project?.deadline;
  const dLeft = deadline ? daysUntil(deadline) : null;
  const hasDate = dLeft !== null;
  const nextReminders = (state.reminders || [])
    .filter((r) => !r.done && r.date)
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(0, 4);
  const recent = (state.activity || []).slice(0, 6);
  const dayWord = !hasDate
    ? ""
    : dLeft < 0
      ? (dLeft === -1 ? "giorno di ritardo" : "giorni di ritardo")
      : dLeft === 0
        ? "Si consegna oggi"
        : dLeft === 1 ? "giorno alla consegna" : "giorni alla consegna";

  return `
  <section class="countdown${hasDate && dLeft < 0 ? " is-late" : ""}${hasDate ? "" : " countdown--nodate"}">
    ${hasDate && dLeft !== 0 ? `<div class="countdown__num">${Math.abs(dLeft)}</div>` : ""}
    <div class="countdown__meta">
      ${hasDate
        ? `<strong>${dayWord}</strong>
           <span class="countdown__sub">${esc(fmtDateLong(deadline))}</span>`
        : `<strong>Quando consegnate?</strong>
           <span class="countdown__sub">Scrivi la data e qui parte il conto alla rovescia.</span>
           <button class="btn btn--sm btn--primary" type="button" data-action="go" data-view="progetto">Imposta la data</button>`}
    </div>
    ${total
      ? `<div class="countdown__phase">
          ${STATUSES.map((s) => {
            const n = tasks.filter((t) => t.status === s.id).length;
            return `<div><span class="hl hl--${s.id}">${s.label}</span><b>${n}</b></div>`;
          }).join("")}
        </div>
        <div class="countdown__bar" aria-hidden="true">${STATUSES.map((s) => {
          const n = tasks.filter((t) => t.status === s.id).length;
          return n ? `<i class="seg--${s.id}" style="flex:${n}"></i>` : "";
        }).join("")}</div>`
      : ""}
  </section>

  <section class="grid-2">
    <div class="stack">
      <div class="card">
        <div class="card__head">
          <h3>Tocca a te</h3>
          <button class="btn btn--sm" type="button" data-action="go" data-view="kanban">Apri la board</button>
        </div>
        <div class="card__body card__body--flush">
          ${mine.length
            ? mine.slice(0, 6).map((t) => miniTask(state, t, true)).join("")
            : `<div class="card__body">${emptyState(
                "Niente a tuo nome",
                unassigned
                  ? `${unassigned === 1 ? "C'è un'attività" : `Ci sono ${unassigned} attività`} senza responsabile: prendine una dalla board.`
                  : total
                    ? "Quando un'attività viene assegnata a te, la trovi qui."
                    : "La board è vuota: scrivi la prima attività e assegnala a qualcuno."
              )}</div>`}
        </div>
        ${mine.length > 6 ? `<div class="card__foot"><span class="muted">e altre ${mine.length - 6} nella board</span></div>` : ""}
      </div>

      ${others.length
        ? `<div class="card">
            <div class="card__head"><h3>Cosa fanno gli altri</h3></div>
            <div class="card__body card__body--flush">${others.map((t) => miniTask(state, t)).join("")}</div>
          </div>`
        : ""}

      <div class="card">
        <div class="card__head">
          <h3>Prossime scadenze</h3>
          <button class="btn btn--sm" type="button" data-action="go" data-view="scadenze">Tutte</button>
        </div>
        <div class="card__body card__body--flush">
          ${nextReminders.length
            ? nextReminders.map(dueRow).join("")
            : `<div class="card__body">${emptyState("Nessuna scadenza", "Aggiungi le tappe del progetto: riunioni, prove, consegne.")}</div>`}
        </div>
      </div>
    </div>

    <div class="stack">
      <div class="card">
        <div class="card__head">
          <h3>Squadra</h3>
          <button class="btn btn--sm btn--ghost" type="button" data-action="go" data-view="team">Vedi il team</button>
        </div>
        <div class="card__body">
          ${members.map((m) => {
            const p = online.get(m.uid);
            return `<div class="pm">
              <span class="dot ${p ? "dot--online" : "dot--offline"}"></span>
              ${avatar(m.name, "sm")}
              <div class="pm__name">${esc(m.name)}${m.uid === me ? ` <span class="tag">tu</span>` : ""}</div>
              <div class="pm__where">${p ? esc(VIEW_LABELS[p.view] || "online") : "offline"}</div>
            </div>`;
          }).join("")}
        </div>
      </div>

      <div class="card">
        <div class="card__head">
          <h3>Ultime modifiche</h3>
          <button class="btn btn--sm btn--ghost" type="button" data-action="go" data-view="attivita">Registro</button>
        </div>
        <div class="card__body card__body--flush">
          ${recent.length
            ? recent.map(feedMini).join("")
            : `<div class="card__body">${emptyState("Ancora nessuna modifica", "Ogni azione del team compare qui, con autore e orario.")}</div>`}
        </div>
      </div>
    </div>
  </section>`;
}

function miniTask(state, t, mine = false) {
  const assignee = t.assignee ? memberName(state, t.assignee) : "";
  const late = t.dueDate && daysUntil(t.dueDate) < 0 && t.status !== "fatto";
  return `<div class="mini-task${t.status === "fatto" ? " is-done" : ""}">
    <button class="mini-task__box" type="button" data-action="toggle-task" data-id="${esc(t.id)}" aria-label="Segna come completata: ${esc(t.title)}">
      ${t.status === "fatto" ? ICONS.check : ""}
    </button>
    <div class="mini-task__main">
      <div class="mini-task__title">${esc(t.title)}</div>
      <div class="mini-task__meta">
        <span>${mine ? esc(statusLabel(t.status)) : assignee ? esc(assignee) : "Senza responsabile"}</span>
        ${t.dueDate ? `<span class="${late ? "text-err" : ""}">${late ? "scaduta il " : "entro il "}${esc(fmtDate(t.dueDate))}</span>` : ""}
      </div>
    </div>
  </div>`;
}

function dueRow(r) {
  const d = daysUntil(r.date);
  const dm = fmtDayMonth(r.date);
  const cls = d !== null && d < 0 ? "is-late" : d !== null && d <= 7 ? "is-soon" : "";
  return `<div class="due ${cls}">
    <div class="due__date"><b>${dm.day}</b><span>${esc(dm.month)}</span></div>
    <div class="due__main">
      <div class="due__title">${esc(r.title)}</div>
      <div class="due__sub">${relTime(r.date)}${r.note ? ` · ${esc(r.note)}` : ""}</div>
    </div>
    ${dueTag(r.date)}
  </div>`;
}

function feedMini(a) {
  return `<div class="feed__item">
    <span class="feed__kind feed__kind--${esc(a.kind || "task")}">${kindIcon(a.kind)}</span>
    <div class="feed__body">
      <div class="feed__text"><b>${esc(a.name || "Compagno")}</b> ${esc(a.action || "")}${a.detail ? ` <span class="feed__detail">· ${esc(a.detail)}</span>` : ""}</div>
      <div class="feed__time">${fmtDateTime(a.ts)} · ${relTime(a.ts)}</div>
    </div>
  </div>`;
}

function kindIcon(kind) {
  switch (kind) {
    case "file": return ICONS.file;
    case "reminder": return ICONS.calendar;
    case "project": return ICONS.target;
    case "team": return ICONS.users;
    default: return ICONS.bolt;
  }
}

/* ================================================================== KANBAN */
export function renderKanban(state, filters) {
  const q = (filters.taskSearch || "").toLowerCase().trim();
  const assignee = filters.taskAssignee || "";
  const tasks = (state.tasks || []).filter((t) => {
    if (assignee && t.assignee !== assignee) return false;
    if (!q) return true;
    return (
      (t.title || "").toLowerCase().includes(q) ||
      (t.description || "").toLowerCase().includes(q) ||
      (t.tags || []).join(" ").toLowerCase().includes(q)
    );
  });

  const memberOptions = (state.members || [])
    .map((m) => `<option value="${esc(m.uid)}" ${assignee === m.uid ? "selected" : ""}>${esc(m.name)}</option>`)
    .join("");

  return `
  <section class="card">
    <div class="card__body row">
      <div class="search">
        ${ICONS.search}
        <input class="input" id="taskSearch" placeholder="Cerca attività…" value="${esc(filters.taskSearch || "")}" data-filter="taskSearch">
      </div>
      <select class="select select--auto" data-filter="taskAssignee">
        <option value="">Tutti i componenti</option>
        ${memberOptions}
      </select>
      <div class="toolbar__spacer"></div>
      <button class="btn btn--primary" type="button" data-action="new-task">${ICONS.plus} Nuova attività</button>
    </div>
  </section>

  <section class="board">
    ${STATUSES.map((s) => {
      const items = tasks.filter((t) => t.status === s.id);
      return `<div class="col" data-status="${s.id}">
        <div class="col__head">
          <h4><span class="hl hl--${s.id}">${s.label}</span></h4>
          <span class="col__count">${items.length}</span>
          <button class="col__add" type="button" data-action="new-task" data-status="${s.id}" aria-label="Aggiungi">${ICONS.plus}</button>
        </div>
        <div class="col__body" data-drop="${s.id}">
          ${items.length ? items.map((t) => taskCard(state, t)).join("") : `<div class="col__empty">Trascina qui</div>`}
        </div>
      </div>`;
    }).join("")}
  </section>

  <p class="muted small">Trascina una scheda in un'altra colonna per cambiarne lo stato; su telefono toccala e scegli lo stato. Ogni spostamento finisce nel Registro.</p>`;
}

function taskCard(state, t) {
  const assignee = t.assignee ? memberName(state, t.assignee) : "";
  const late = t.dueDate && daysUntil(t.dueDate) < 0 && t.status !== "fatto";
  return `<article class="task" draggable="true" tabindex="0" role="button" data-id="${esc(t.id)}" data-action="task-open">
    <div class="task__top">
      <div class="task__title">${esc(t.title)}</div>
    </div>
    ${t.description ? `<div class="task__desc">${esc(t.description)}</div>` : ""}
    <div class="task__meta">
      <span class="chip chip--${esc(t.priority || "media")}">${esc((PRIORITIES.find((p) => p.id === t.priority) || { label: "Media" }).label)}</span>
      ${t.dueDate ? `<span class="task__due ${late ? "is-late" : ""}">${ICONS.clock}${esc(fmtDate(t.dueDate))}</span>` : ""}
      <span class="task__avs">${assignee ? avatar(assignee, "sm") : ""}</span>
    </div>
  </article>`;
}

/* ================================================================== ARCHIVIO */
export function renderArchivio(state, filters) {
  const q = (filters.docSearch || "").toLowerCase().trim();
  const cat = filters.docCategory || "";
  const docs = (state.documents || []).filter((d) => {
    if (cat && d.category !== cat) return false;
    if (!q) return true;
    return (d.name || "").toLowerCase().includes(q) || (d.description || "").toLowerCase().includes(q);
  });

  const totalSize = (state.documents || []).reduce((s, d) => s + (d.size || 0), 0);
  const cfOn = Boolean(state.config.cf?.uploadEndpoint);
  const storageLabel =
    state.mode === "firebase" ? (cfOn ? "Cloudflare R2" : "Firebase Storage (piano Blaze)") : "Archivio locale (IndexedDB)";
  const hintFree = state.mode === "firebase" && !cfOn;

  return `
  <section class="card">
    <div class="card__head">
      <h3>Deposita materiale</h3>
      <button class="btn btn--sm" type="button" data-action="new-link">${ICONS.plus} Aggiungi link</button>
    </div>
    <div class="card__body rows">
      <label class="dropzone" id="dropzone">
        <div class="dropzone__icon">${ICONS.upload}</div>
        <strong>Trascina qui i file del progetto</strong>
        <span>oppure clicca per sceglierli · concept, slide, video, prototipo, verbali, PDF, immagini</span>
        <input type="file" id="fileInput" multiple>
      </label>
      <div class="row">
        <select class="select select--auto" id="uploadCategory">
          ${DOC_CATEGORIES.map((c) => `<option value="${c.id}">${c.label}</option>`).join("")}
        </select>
        <span class="muted small">Destinazione: <b>${esc(storageLabel)}</b></span>
        <span class="toolbar__spacer"></span>
        <span class="muted small">${(state.documents || []).length === 1 ? "1 materiale" : `${(state.documents || []).length} materiali`} · ${totalSize ? fmtSize(totalSize) : "solo link"}</span>
      </div>
      ${hintFree
        ? `<p class="note">
            <b>A costo zero:</b> carica i file su Google Drive (o guardali su YouTube/Figma) e aggiungili con <b>Aggiungi link</b>. Il database conserva nome, categoria, autore e data; il contenuto resta su Drive, condiviso con chi ha il link.
            L'upload diretto richiede Firebase Storage (piano Blaze) oppure un endpoint Cloudflare R2.
          </p>`
        : ""}
      <div id="uploadProgress"></div>
    </div>
  </section>

  ${driveUploadCard(state)}

  <section class="card">
    <div class="card__head">
      <h3>Materiali del progetto</h3>
      <div class="row">
        <div class="search">
          ${ICONS.search}
          <input class="input" id="docSearch" placeholder="Cerca file…" value="${esc(filters.docSearch || "")}" data-filter="docSearch">
        </div>
        <select class="select select--auto" data-filter="docCategory">
          <option value="">Tutte le categorie</option>
          ${DOC_CATEGORIES.map((c) => `<option value="${c.id}" ${cat === c.id ? "selected" : ""}>${c.label}</option>`).join("")}
        </select>
      </div>
    </div>
    <div class="card__body card__body--flush">
      ${docs.length
        ? docs.map(docRow).join("")
        : `<div class="card__body">${emptyState("Archivio vuoto", "Carica il concept, le slide e i verbali: tutto il materiale resta in un unico posto con autore e data.")}</div>`}
    </div>
  </section>`;
}

function docKind(d) {
  const ext = (d.name || "").split(".").pop().toLowerCase();
  if (ext === "pdf") return { cls: "pdf", label: "PDF" };
  if (["png", "jpg", "jpeg", "gif", "webp", "svg", "heic"].includes(ext)) return { cls: "img", label: ext.toUpperCase() };
  if (["mp4", "mov", "avi", "webm", "m4v"].includes(ext)) return { cls: "vid", label: "VID" };
  if (["doc", "docx", "txt", "md", "rtf"].includes(ext)) return { cls: "doc", label: "DOC" };
  if (["zip", "rar", "7z"].includes(ext)) return { cls: "zip", label: "ZIP" };
  if (["ppt", "pptx", "key"].includes(ext)) return { cls: "pdf", label: "PPT" };
  if (["xls", "xlsx", "csv"].includes(ext)) return { cls: "doc", label: "XLS" };
  return { cls: "", label: (ext || "file").slice(0, 4).toUpperCase() };
}

function driveUploadCard(state) {
  const configured = Boolean(DRIVE_CONFIG?.clientId);
  const folderUrl = state.project?.driveFolderUrl || "";
  const folderId = folderUrl ? folderIdFromUrl(folderUrl) : "";
  const status = !configured ? "da configurare" : folderId ? "pronto" : "manca la cartella";

  return `<section class="card">
    <div class="card__head">
      <h3>Carica su Google Drive</h3>
      <span class="tag ${configured && folderId ? "tag--teal" : "tag--amber"}">${esc(status)}</span>
    </div>
    <div class="card__body rows">
      <div class="row">
        <button class="btn btn--primary" type="button" data-action="choose-drive-folder">Scegli la cartella da Drive</button>
        <button class="btn" type="button" data-action="open-drive-folder"${folderId ? "" : " disabled"}>Apri la cartella</button>
        <button class="btn btn--ghost" type="button" data-action="connect-drive">Collega Google</button>
        <span class="muted small">${folderId ? "Cartella impostata ✓" : "Nessuna cartella impostata"}</span>
      </div>

      <details>
        <summary class="muted small">Oppure incolla il link della cartella</summary>
        <div class="row row--end" style="margin-top:10px">
          <div class="field field--grow">
            <input class="input" id="driveFolder" value="${esc(folderUrl)}" placeholder="https://drive.google.com/drive/folders/…">
          </div>
          <button class="btn" type="button" data-action="save-drive-folder">Salva link</button>
        </div>
      </details>

      <label class="dropzone" id="driveDrop">
        <div class="dropzone__icon">${ICONS.upload}</div>
        <strong>Trascina qui il file: viene creato nella cartella Drive</strong>
        <span>il file finisce davvero nella cartella e la riga compare nell'archivio con autore e data</span>
        <input type="file" id="driveInput" multiple>
      </label>

      <div class="row">
        <select class="select select--auto" id="driveCategory">
          ${DOC_CATEGORIES.map((c) => `<option value="${c.id}">${c.label}</option>`).join("")}
        </select>
        <span class="muted small">Serve un account Google che può modificare la cartella.</span>
      </div>

      <p class="muted small">
        Origine da autorizzare nel client OAuth (Google Cloud → Credenziali → "Applicazione web" → Origini JavaScript autorizzate):
        <span class="mono">${esc(location.origin)}</span><br>
        Se compare <span class="mono">400: origin_mismatch</span>, manca proprio questa voce.
      </p>

      ${!configured
        ? `<p class="note">
            Manca il <b>Client ID OAuth</b> di Google: si crea una volta sola in Google Cloud (istruzioni nella sezione <b>Setup</b>) e va incollato in <span class="mono">js/firebase-config.js</span>.<br>
            Se l'hai appena aggiunto, <b>ricarica la pagina</b> con <span class="mono">Cmd+Shift+R</span>: il browser tiene in memoria la versione precedente del file.
          </p>`
        : ""}

      <div id="driveProgress"></div>
    </div>
  </section>`;
}

function linkKind(url) {
  let host = "";
  try {
    host = new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return { cls: "", label: "LINK" };
  }
  if (host.includes("drive.google")) return { cls: "doc", label: "DRIVE" };
  if (host.includes("docs.google")) return { cls: "doc", label: "DOCS" };
  if (host.includes("youtube") || host.includes("youtu.be")) return { cls: "vid", label: "YT" };
  if (host.includes("figma")) return { cls: "img", label: "FIG" };
  if (host.includes("canva")) return { cls: "img", label: "CANVA" };
  if (host.includes("github")) return { cls: "zip", label: "GIT" };
  if (host.includes("padlet") || host.includes("notion")) return { cls: "doc", label: "NOTE" };
  return { cls: "", label: "LINK" };
}

function docRow(d) {
  const isLink = d.storage === "link";
  const k = isLink ? linkKind(d.url) : docKind(d);
  const catLabel = (DOC_CATEGORIES.find((c) => c.id === d.category) || { label: "Altro" }).label;
  return `<div class="doc">
    <span class="doc__icon ${k.cls ? `doc__icon--${k.cls}` : ""}">${esc(k.label)}</span>
    <div class="doc__main">
      <div class="doc__name">${esc(d.name)}</div>
      <div class="doc__meta">
        <span class="tag tag--ghost">${esc(catLabel)}</span>
        ${isLink ? `<span class="tag tag--brand">link</span>` : `<span>${esc(fmtSize(d.size))}</span>`}
        <span>${esc(d.uploadedByName || "—")}</span>
        <span>${fmtDate(d.createdAt)}</span>
        ${d.description ? `<span>${esc(d.description)}</span>` : ""}
      </div>
    </div>
    <div class="doc__actions">
      <button class="iconbtn" type="button" data-action="${isLink ? "doc-open" : "doc-download"}" data-id="${esc(d.id)}" title="${isLink ? "Apri il link" : "Scarica / apri"}">${isLink ? ICONS.arrow : ICONS.download}</button>
      <button class="iconbtn" type="button" data-action="doc-delete" data-id="${esc(d.id)}" title="Elimina">${ICONS.trash}</button>
    </div>
  </div>`;
}

/* ================================================================== SCADENZE */
export function renderScadenze(state, filters) {
  const mode = filters.remFilter || "aperte";
  let items = [...(state.reminders || [])];
  if (mode === "aperte") items = items.filter((r) => !r.done);
  if (mode === "completate") items = items.filter((r) => r.done);
  items.sort((a, b) => (a.date || "9999").localeCompare(b.date || "9999"));

  const groups = { late: [], today: [], week: [], later: [], none: [] };
  for (const r of items) {
    const d = r.date ? daysUntil(r.date) : null;
    if (d === null) groups.none.push(r);
    else if (d < 0 && !r.done) groups.late.push(r);
    else if (d === 0) groups.today.push(r);
    else if (d <= 7) groups.week.push(r);
    else groups.later.push(r);
  }

  const section = (title, list) =>
    list.length
      ? `<div class="card">
          <div class="card__head"><h3>${title}</h3><span class="tag">${list.length}</span></div>
          <div class="card__body"><div class="timeline">${list.map(reminderRow).join("")}</div></div>
        </div>`
      : "";

  return `
  <section class="card">
    <div class="card__body row">
      <div class="auth__switch auth__switch--inline">
        ${[["aperte", "Aperte"], ["completate", "Completate"], ["tutte", "Tutte"]]
          .map(([id, label]) => `<button type="button" class="${mode === id ? "is-active" : ""}" aria-pressed="${mode === id}" data-filter="remFilter" data-value="${id}">${label}</button>`)
          .join("")}
      </div>
      <span class="toolbar__spacer"></span>
      <button class="btn btn--primary" type="button" data-action="new-reminder">${ICONS.plus} Nuovo promemoria</button>
    </div>
  </section>

  ${groups.late.length ? section("In ritardo", groups.late) : ""}
  ${groups.today.length ? section("Oggi", groups.today) : ""}
  ${groups.week.length ? section("Questa settimana", groups.week) : ""}
  ${groups.later.length ? section("Più avanti", groups.later) : ""}
  ${groups.none.length ? section("Senza data", groups.none) : ""}

  ${!items.length
    ? `<div class="card"><div class="card__body">${emptyState("Nessuna scadenza", "Aggiungi le tappe chiave: consegne, riunioni, test con utenti, candidatura.")}</div></div>`
    : ""}`;
}

function reminderRow(r) {
  const d = daysUntil(r.date);
  const cls = r.done ? "is-done" : d !== null && d < 0 ? "is-late" : d !== null && d <= 7 ? "is-soon" : "";
  return `<div class="tl ${cls}">
    <div class="tl__rail">
      <button class="tl__node" type="button" data-action="toggle-reminder" data-id="${esc(r.id)}" title="Segna come completato">
        ${r.done ? ICONS.check : d !== null ? (d < 0 ? ICONS.clock : d) : ICONS.calendar}
      </button>
    </div>
    <div class="tl__main">
      <div class="tl__title">${esc(r.title)}</div>
      ${r.note ? `<div class="tl__note">${esc(r.note)}</div>` : ""}
      <div class="tl__meta">
        <span>${r.date ? esc(fmtDateLong(r.date)) : "senza data"}</span>
        ${!r.done ? dueTag(r.date) : `<span class="tag tag--green">completato</span>`}
        <span class="tag tag--ghost">${esc(r.kind || "scadenza")}</span>
        <span>${esc(r.createdByName || "—")}</span>
      </div>
    </div>
    <div class="doc__actions">
      <button class="iconbtn" type="button" data-action="edit-reminder" data-id="${esc(r.id)}" title="Modifica">${ICONS.edit}</button>
      <button class="iconbtn" type="button" data-action="delete-reminder" data-id="${esc(r.id)}" title="Elimina">${ICONS.trash}</button>
    </div>
  </div>`;
}

/* ================================================================== TEAM */
const COPY_ICON = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 5.5H6.5A2 2 0 0 0 4.5 7.5V16"/></svg>`;

export function renderTeam(state) {
  const online = onlineMembers(state);
  const onlineIds = new Set(online.map((p) => p.uid));
  const members = state.members || [];
  const pendingInvites = (state.invites || []).filter((i) => i.status !== "joined");
  const mayInvite = canInviteMembers(state);

  return `
  <section class="card">
    <div class="card__head">
      <h3>Chi sta lavorando</h3>
      <div class="row">
        <span class="tag tag--green">${online.length} online</span>
        ${canInviteMembers(state)
          ? `<button class="btn btn--sm" type="button" data-action="add-member">
               ${ICONS.plus} ${state.mode === "firebase" ? "Invita compagno" : "Aggiungi compagno"}
             </button>`
          : `<span class="tag tag--ghost" title="Può invitare solo il team leader, o chi da lui autorizzato">inviti riservati al leader</span>`}
      </div>
    </div>
    <div class="card__body">
      ${online.length
        ? `<div>${online
            .map((p) => `<div class="pm">
              <span class="dot dot--online"></span>
              ${avatar(p.name, "sm")}
              <div class="pm__name">${esc(p.name)}</div>
              <div class="pm__where">sta guardando · <b>${esc(VIEW_LABELS[p.view] || "la piattaforma")}</b></div>
              <div class="pm__time">${relTime(p.lastSeen)}</div>
            </div>`)
            .join("")}</div>`
        : `<p class="muted">Nessun altro componente collegato. La presenza si aggiorna automaticamente ogni 20 secondi.</p>`}
    </div>
  </section>

  <section class="team-grid">
    ${members.length
      ? members.map((m) => memberCard(state, m, onlineIds.has(m.uid))).join("")
      : `<div class="card"><div class="card__body">${emptyState("Team vuoto", "Aggiungi i tuoi compagni per assegnare attività e vedere i contributi.")}</div></div>`}
  </section>

  ${state.mode === "firebase"
    ? `<section class="card">
        <div class="card__head">
          <h3>Inviti in attesa</h3>
          <span class="tag ${pendingInvites.length ? "tag--amber" : ""}">${pendingInvites.length}</span>
        </div>
        <div class="card__body card__body--flush">
          ${pendingInvites.length
            ? pendingInvites.map((inv) => inviteRow(inv, mayInvite)).join("")
            : `<div class="card__body"><p class="muted small">Nessun invito in attesa. Usa <b>Invita compagno</b> per aggiungere un componente: riceverà il nome e il ruolo che hai scelto e al primo accesso imposterà lui la password.</p></div>`}
        </div>
        <div class="card__foot">
          <span class="muted small">Il compagno deve registrarsi con la stessa email dell'invito.</span>
        </div>
      </section>`
    : ""}

  ${state.mode === "firebase"
    ? `<div class="card"><div class="card__body row">
        <span class="tag tag--brand">Modalità Firebase</span>
        <span class="muted small">Ogni compagno entra con la propria email e password. Presenza, attività e registro sono condivisi in tempo reale. Password dimenticata? Dalla schermata di accesso Firebase invia l'email di recupero.</span>
      </div></div>`
    : ""}`;
}

function inviteRow(inv, canManage = true) {
  return `<div class="doc">
    <span class="doc__icon doc__icon--doc">MAIL</span>
    <div class="doc__main">
      <div class="doc__name">${esc(inv.name || "Senza nome")}</div>
      <div class="doc__meta">
        <span class="tag tag--amber">in attesa</span>
        <span>${esc(inv.email || "")}</span>
        <span class="tag tag--ghost">${esc(inv.role || "Membro del team")}</span>
        <span>invitato da ${esc(inv.createdByName || "—")}</span>
      </div>
    </div>
    ${canManage
      ? `<div class="doc__actions">
           <button class="iconbtn" type="button" data-action="copy-invite" data-id="${esc(inv.id)}" title="Copia messaggio di invito">${COPY_ICON}</button>
           <button class="iconbtn" type="button" data-action="delete-invite" data-id="${esc(inv.id)}" title="Elimina invito">${ICONS.trash}</button>
         </div>`
      : ""}
  </div>`;
}

function memberCard(state, m, online) {
  const presence = (state.presence || []).find((p) => p.uid === m.uid) || null;
  const lastSeen = presence?.lastSeen || null;
  const tasks = (state.tasks || []).filter((t) => t.assignee === m.uid);
  const done = tasks.filter((t) => t.status === "fatto").length;
  const docs = (state.documents || []).filter((d) => d.uploadedBy === m.uid).length;
  const acts = (state.activity || []).filter((a) => a.uid === m.uid).length;
  const isMe = state.user?.uid === m.uid;

  return `<article class="member">
    <div class="member__head">
      ${avatar(m.name, "lg")}
      <div class="member__id">
        <div class="member__name">${esc(m.name)}${isMe ? ` <span class="tag tag--brand">tu</span>` : ""}</div>
        <div class="member__role">${esc(m.role || "Membro del team")}${m.canInvite ? ` <span class="tag tag--brand">può invitare</span>` : ""}</div>
      </div>
    </div>
    <div class="member__state">
      <span class="dot ${online ? "dot--online" : "dot--offline"}"></span>
      <span title="${lastSeen ? esc(fmtDateTime(lastSeen)) : ""}">${esc(lastSeenLabel(online, lastSeen))}</span>
      ${m.email ? `<span class="muted small">${esc(m.email)}</span>` : ""}
    </div>
    <div class="stats-mini">
      <div><b>${tasks.length}</b><span>attività</span></div>
      <div><b>${done}</b><span>chiuse</span></div>
      <div><b>${docs}</b><span>file</span></div>
    </div>
    <div class="muted small">${acts === 1 ? "1 azione registrata" : `${acts} azioni registrate`}</div>
    ${
      isTeamLeader(state) && !isMe && m.role !== "Team leader"
        ? `<label class="perm">
             <input type="checkbox" data-can-invite="${esc(m.uid)}" ${m.canInvite ? "checked" : ""}>
             <span>Può invitare nuovi compagni</span>
           </label>`
        : ""
    }
  </article>`;
}

/* ================================================================== REGISTRO */
export function renderAttivita(state, filters) {
  let items = [...(state.activity || [])];
  if (filters.feedUser) items = items.filter((a) => a.uid === filters.feedUser);
  if (filters.feedKind) items = items.filter((a) => a.kind === filters.feedKind);

  const kinds = [
    ["", "Tutte le azioni"],
    ["task", "Attività"],
    ["file", "File"],
    ["reminder", "Scadenze"],
    ["project", "Progetto"],
    ["team", "Team"]
  ];

  return `
  <section class="card">
    <div class="card__head">
      <h3>Registro delle modifiche</h3>
      <div class="row">
        <select class="select select--auto" data-filter="feedUser">
          <option value="">Tutto il team</option>
          ${(state.members || []).map((m) => `<option value="${esc(m.uid)}" ${filters.feedUser === m.uid ? "selected" : ""}>${esc(m.name)}</option>`).join("")}
        </select>
        <select class="select select--auto" data-filter="feedKind">
          ${kinds.map(([id, label]) => `<option value="${id}" ${filters.feedKind === id ? "selected" : ""}>${label}</option>`).join("")}
        </select>
      </div>
    </div>
    <div class="card__body card__body--flush">
      ${items.length
        ? items.map(feedItem).join("")
        : `<div class="card__body">${emptyState("Registro vuoto", "Qui viene annotato automaticamente chi ha fatto cosa e quando.")}</div>`}
    </div>
    <div class="card__foot">
      <span class="muted">${items.length === 1 ? "1 azione" : `${items.length} azioni`}${state.mode === "firebase" ? " · sincronizzate su Firestore" : " · salvate su questo dispositivo"}</span>
    </div>
  </section>`;
}

function feedItem(a) {
  return `<div class="feed__item">
    <span class="feed__kind feed__kind--${esc(a.kind || "task")}">${kindIcon(a.kind)}</span>
    <div class="feed__body">
      <div class="feed__text"><b>${esc(a.name || "Compagno")}</b> ${esc(a.action || "")}${a.detail ? ` · <b>${esc(a.detail)}</b>` : ""}</div>
      <div class="feed__time">${fmtDateTime(a.ts)} · ${relTime(a.ts)}</div>
    </div>
  </div>`;
}

/* ================================================================== PROGETTO */
export function renderProgetto(state) {
  const p = state.project || {};
  const deliverables = p.deliverables || [];
  const doneCount = deliverables.filter((d) => d.done).length;
  const pct = deliverables.length ? Math.round((doneCount / deliverables.length) * 100) : 0;

  return `
  <div class="grid-2">
    <section class="card">
      <div class="card__head">
        <h3>Scheda progetto</h3>
        <span class="muted small">${p.updatedByName ? `Ultimo aggiornamento: ${esc(p.updatedByName)} · ${fmtDate(p.updatedAt)}` : "Da compilare"}</span>
      </div>
      <div class="card__body">
        <form id="projectForm" class="form-grid">
          <div class="field span-2">
            <label class="field__label" for="pName">Nome del progetto</label>
            <input class="input" id="pName" name="name" value="${esc(p.name || "")}" placeholder="Es. Aula Inclusiva">
          </div>
          <div class="field span-2">
            <label class="field__label" for="pPitch">Pitch in una frase</label>
            <input class="input" id="pPitch" name="pitch" value="${esc(p.pitch || "")}" placeholder="Es. Un'app che rende accessibili le lezioni a chi non sente.">
          </div>
          <div class="field span-2">
            <label class="field__label" for="pProblem">Problema che risolvete</label>
            <span class="field__hint">Quale barriera esiste oggi? Con quali dati la dimostrate?</span>
            <textarea class="textarea" id="pProblem" name="problem" rows="4" placeholder="Descrivete il problema, per chi è un problema e quanto è diffuso.">${esc(p.problem || "")}</textarea>
          </div>
          <div class="field span-2">
            <label class="field__label" for="pTarget">Utenti / target</label>
            <textarea class="textarea" id="pTarget" name="target" rows="3" placeholder="Chi sono le persone per cui progettate? Età, contesto, bisogni specifici.">${esc(p.target || "")}</textarea>
          </div>
          <div class="field span-2">
            <label class="field__label" for="pSolution">La vostra soluzione</label>
            <textarea class="textarea" id="pSolution" name="solution" rows="4" placeholder="Cosa fa il vostro prodotto? Come funziona in pratica?">${esc(p.solution || "")}</textarea>
          </div>
          <div class="field span-2">
            <label class="field__label" for="pTechnology">Tecnologia e realizzazione</label>
            <span class="field__hint">Quali tecnologie usate (web, AI, sensori, app)? Cosa serve per costruirla?</span>
            <textarea class="textarea" id="pTechnology" name="technology" rows="3" placeholder="Es. web app con riconoscimento vocale, backend Firebase, interfaccia accessibile.">${esc(p.technology || "")}</textarea>
          </div>
          <div class="field span-2">
            <label class="field__label" for="pImpact">Impatto atteso e misura</label>
            <textarea class="textarea" id="pImpact" name="impact" rows="3" placeholder="Che cambiamento portate? Come lo misurerete (numero utenti, tempo risparmiato, autonomia)">${esc(p.impact || "")}</textarea>
          </div>
          <div class="field span-2">
            <label class="field__label" for="pResources">Risorse, partner e sostenibilità</label>
            <textarea class="textarea" id="pResources" name="resources" rows="3" placeholder="Chi vi aiuta? Scuola, associazioni, esperti. Come continuate dopo il contest?">${esc(p.resources || "")}</textarea>
          </div>
          <div class="field">
            <label class="field__label" for="pDeadline">Data di consegna finale</label>
            <input class="input" type="date" id="pDeadline" name="deadline" value="${esc(p.deadline || "")}">
          </div>
          <div class="field">
            <label class="field__label" for="pTeam">Nome squadra</label>
            <input class="input" id="pTeam" name="teamName" value="${esc(p.teamName || "")}" placeholder="Es. Team Inclusione 5A">
          </div>
          <div class="span-2 row row--right">
            <button class="btn btn--primary" type="submit">Salva scheda</button>
          </div>
        </form>
      </div>
    </section>

    <div class="stack">
      <section class="card">
        <div class="card__head">
          <h3>Materiali richiesti</h3>
          <span class="tag">${doneCount}/${deliverables.length}</span>
        </div>
        <div class="card__body card__body--flush">
          ${deliverables.map((d) => `<label class="check ${d.done ? "is-done" : ""}">
            <input type="checkbox" data-deliverable="${esc(d.id)}" ${d.done ? "checked" : ""}>
            <span class="check__label">${esc(d.label)}</span>
          </label>`).join("")}
        </div>
        <div class="card__foot">
          <div class="progress progress--grow"><div class="progress__bar" style="width:${pct}%"></div></div>
          <span class="muted small">${pct}%</span>
        </div>
      </section>

      <section class="card">
        <div class="card__head"><h3>Come vi valutano</h3></div>
        <div class="card__body rows">
          <div class="side-note">
            <h4>Punti chiave del contest</h4>
            <ul>
              <li><b>Problema reale</b> e ben documentato, con utenti coinvolti.</li>
              <li><b>Soluzione originale</b> che usa la tecnologia in modo sensato.</li>
              <li><b>Impatto sociale</b> misurabile sull'inclusione.</li>
              <li><b>Fattibilità</b>: prototipo e piano di realizzazione.</li>
              <li><b>Team</b>: ruoli chiari e lavoro dimostrabile.</li>
            </ul>
          </div>
          <p class="muted small">Controllate sempre il regolamento ufficiale della vostra edizione: scadenze, formati, limiti di slide e minuti del video.</p>
          <button class="btn btn--sm" type="button" data-action="go" data-view="archivio">${ICONS.folder} Vai all'archivio materiali</button>
        </div>
      </section>
    </div>
  </div>`;
}

/* ================================================================== SETUP */
export function renderSetup(state) {
  const configured = state.configured;
  const cfOn = Boolean(state.config.cf?.uploadEndpoint);
  const fb = state.config.fb || {};

  const rulesFs = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function ok() { return request.auth != null; }
    function me() { return get(/databases/\$(database)/documents/members/\$(request.auth.uid)).data; }
    function isLeader() { return ok() && me().role == 'Team leader'; }
    function mayInvite() { return ok() && (isLeader() || me().canInvite == true); }

    match /members/{uid} {
      allow read: if ok();
      allow create: if ok() && request.auth.uid == uid;
      allow update: if ok() && (isLeader() || (request.auth.uid == uid
        && request.resource.data.get('role', '') == resource.data.get('role', '')
        && request.resource.data.get('canInvite', false) == resource.data.get('canInvite', false)));
      allow delete: if false;
    }
    match /invites/{id} {
      allow read: if ok();
      allow create, update, delete: if mayInvite();
    }
    match /presence/{uid} {
      allow read: if ok();
      allow write: if ok() && request.auth.uid == uid;
    }
    match /tasks/{id}      { allow read: if ok(); allow create, update, delete: if ok(); }
    match /documents/{id}  { allow read: if ok(); allow create, delete: if ok(); }
    match /reminders/{id}  { allow read: if ok(); allow create, update, delete: if ok(); }
    match /project/{id}    { allow read: if ok(); allow write: if ok(); }
    match /activity/{id} {
      allow read: if ok();
      allow create: if ok() && request.resource.data.uid == request.auth.uid;
      allow update, delete: if false;
    }
  }
}`;

  const rulesStorage = `rules_version = '2';
service firebase.storage {
  match /b/{bucket}/o {
    match /projects/{projectId}/{fileName} {
      allow read: if request.auth != null;
      allow write: if request.auth != null
                   && request.resource.size < 25 * 1024 * 1024;
      allow delete: if request.auth != null;
    }
  }
}`;

  return `
  <section class="card">
    <div class="card__head"><h3>Stato della piattaforma</h3></div>
    <div class="card__body rows">
      <div class="badge-row">
        <span class="status-badge ${state.mode === "firebase" ? "status-badge--ok" : "status-badge--warn"}">
          ${state.mode === "firebase" ? "Connesso a Firebase" : "Modalità locale"}
        </span>
        <span class="status-badge ${configured ? "status-badge--ok" : "status-badge--warn"}">
          Config Firebase ${configured ? "presente" : "assente"}
        </span>
        <span class="status-badge ${cfOn ? "status-badge--ok" : ""}">
          Upload ${cfOn ? "Cloudflare R2" : "Firebase Storage"}
        </span>
        <span class="status-badge ${DRIVE_CONFIG?.clientId ? "status-badge--ok" : "status-badge--warn"}">
          Drive ${DRIVE_CONFIG?.clientId ? "collegabile" : "da configurare"}
        </span>
      </div>
      ${state.warning ? `<p class="small text-warn">${esc(state.warning)}</p>` : ""}
      ${state.error ? `<p class="small text-err">${esc(state.error)}</p>` : ""}
      <p class="muted small">
        ${state.mode === "firebase"
          ? "I dati sono condivisi in tempo reale tra tutti i membri del team. Presenza, attività e materiali sono sincronizzati su Firestore."
          : "Stai lavorando su questo dispositivo: i dati sono salvati nel browser (localStorage + IndexedDB). Per condividere tutto con i compagni, collega Firebase qui sotto."}
      </p>
    </div>
  </section>

  <div class="grid-2">
    <section class="card">
      <div class="card__head"><h3>Collega Firebase in 6 passi</h3></div>
      <div class="card__body">
        <div class="steps">
          <div class="step"><div class="step__n"></div><div class="step__body">
            <h4>Crea il progetto</h4>
            <p>Vai su <a href="https://console.firebase.google.com/" target="_blank" rel="noopener">console.firebase.google.com</a> → “Aggiungi progetto”. Nome suggerito: <b>sft-operative-platform</b>.</p>
          </div></div>
          <div class="step"><div class="step__n"></div><div class="step__body">
            <h4>Attiva Authentication</h4>
            <p>Authentication → Inizia → provider <b>Email/Password</b>. I compagni creeranno l'account dalla schermata di accesso.</p>
          </div></div>
          <div class="step"><div class="step__n"></div><div class="step__body">
            <h4>Crea il database Firestore</h4>
            <p>Firestore Database → Crea database → modalità <b>produzione</b> → località europea. Poi incolla le regole qui sotto.</p>
          </div></div>
          <div class="step"><div class="step__n"></div><div class="step__body">
            <h4>Storage: facoltativo, per non pagare</h4>
            <p>Da settembre 2024 Firebase Storage richiede il piano <b>Blaze</b> (carta di credito), anche se restano 5 GB gratuiti. Se non vuoi attivarlo <b>salta questo passo</b>: metti i materiali su Google Drive e aggiungili in Archivio con “Aggiungi link”. Il database salva comunque nome, categoria, autore e data.</p>
          </div></div>
          <div class="step"><div class="step__n"></div><div class="step__body">
            <h4>Registra l'app web</h4>
            <p>Impostazioni progetto → Le tue app → <b>&lt;/&gt;</b> Web. Copia l'oggetto <span class="mono">firebaseConfig</span>.</p>
          </div></div>
          <div class="step"><div class="step__n"></div><div class="step__body">
            <h4>Incolla la configurazione</h4>
            <p>Usa il campo qui a fianco (viene salvata solo su questo browser) oppure incollala in <span class="mono">js/firebase-config.js</span> per condividerla con il team su GitHub.</p>
          </div></div>
        </div>
      </div>
    </section>

    <section class="card">
      <div class="card__head"><h3>Configurazione</h3></div>
      <div class="card__body rows">
        <div class="field">
          <label class="field__label" for="fbConfigInput">firebaseConfig (JSON o copia-incolla dalla console)</label>
          <textarea class="textarea mono" id="fbConfigInput" rows="8" placeholder='{
  "apiKey": "AIza…",
  "authDomain": "sft-operative-platform.firebaseapp.com",
  "projectId": "sft-operative-platform",
  "storageBucket": "sft-operative-platform.appspot.com",
  "messagingSenderId": "1234567890",
  "appId": "1:1234567890:web:abcdef"
}'>${fb.apiKey ? esc(JSON.stringify({
            apiKey: fb.apiKey,
            authDomain: fb.authDomain || "",
            projectId: fb.projectId || "",
            storageBucket: fb.storageBucket || "",
            messagingSenderId: fb.messagingSenderId || "",
            appId: fb.appId || ""
          }, null, 2)) : ""}</textarea>
          <span class="field__hint">Accetta sia JSON puro sia il blocco <span class="mono">const firebaseConfig = { … };</span></span>
        </div>
        <div class="field">
          <label class="field__label" for="cfEndpoint">Endpoint Cloudflare (opzionale, per i file su R2)</label>
          <input class="input mono" id="cfEndpoint" value="${esc(state.config.cf?.uploadEndpoint || "")}" placeholder="https://sft-upload.tuonome.workers.dev/upload">
          <span class="field__hint">Se vuoto, i file vanno su Firebase Storage. Se compilato, i file vengono inviati al tuo Worker R2.</span>
        </div>
        <div class="row">
          <button class="btn btn--primary" type="button" data-action="save-fb-config">Salva e connetti</button>
          <button class="btn" type="button" data-action="clear-fb-config">Rimuovi configurazione</button>
        </div>
        <p class="muted small">La configurazione web di Firebase è pubblica per design: la sicurezza viene dalle regole di Firestore/Storage. Non inserire mai <span class="mono">serviceAccount</span> o chiavi private.</p>
      </div>
    </section>
  </div>

  <section class="card">
    <div class="card__head">
      <h3>Upload diretto su Google Drive</h3>
      <span class="tag ${DRIVE_CONFIG?.clientId ? "tag--teal" : "tag--amber"}">
        ${DRIVE_CONFIG?.clientId ? "Client ID presente" : "Client ID mancante"}
      </span>
    </div>
    <div class="card__body">
      <div class="steps">
        <div class="step"><div class="step__n"></div><div class="step__body">
          <h4>Abilita l'API</h4>
          <p><a href="https://console.cloud.google.com/apis/library/drive.googleapis.com" target="_blank" rel="noopener">Google Drive API</a> → <b>Abilita</b>, sullo stesso progetto di Firebase.</p>
        </div></div>
        <div class="step"><div class="step__n"></div><div class="step__body">
          <h4>Schermata di consenso</h4>
          <p>API e servizi → <b>Schermata di consenso OAuth</b> → tipo <b>Esterno</b> → aggiungi i 5 indirizzi del team come <b>utenti di test</b>.</p>
        </div></div>
        <div class="step"><div class="step__n"></div><div class="step__body">
          <h4>Crea il Client ID</h4>
          <p>Credenziali → <b>Crea credenziali → ID client OAuth</b> → tipo <b>Applicazione web</b> → <b>Origini JavaScript autorizzate</b>: vanno elencati <b>tutti</b> gli indirizzi da cui aprite la piattaforma, uno per riga e senza barra finale:<br>
          <span class="mono">https://sft-samsung-d0ce8.web.app</span><br>
          <span class="mono">https://sft-samsung-d0ce8.firebaseapp.com</span><br>
          <span class="mono">http://localhost:5173</span><br>
          <span class="mono">http://127.0.0.1:5173</span><br>
          <span class="mono">${esc(location.origin)}</span> <span class="muted">(quello da cui stai leggendo questa pagina)</span></p>
          <p>Se Google risponde <b>400: origin_mismatch</b> l'indirizzo non è in questa lista; se il client è di tipo <b>Altro</b> va ricreato come <b>Applicazione web</b>. Le modifiche impiegano qualche minuto ad essere attive.</p>
        </div></div>
        <div class="step"><div class="step__n"></div><div class="step__body">
          <h4>Incolla il Client ID</h4>
          <p>In <span class="mono">js/firebase-config.js</span>, campo <span class="mono">googleDrive.clientId</span>. È un valore pubblico. Poi in <b>Archivio → Carica su Google Drive</b> premi <b>Collega Google</b> e trascina i file.</p>
        </div></div>
      </div>
    </div>
  </section>

  <div class="grid-2">
    <section class="card">
      <div class="card__head">
        <h3>Regole Firestore</h3>
        <button class="btn btn--sm" type="button" data-copy="${esc(rulesFs.replace(/"/g, "&quot;"))}">Copia</button>
      </div>
      <div class="card__body"><pre class="code">${esc(rulesFs)}</pre></div>
    </section>
    <section class="card">
      <div class="card__head">
        <h3>Regole Storage</h3>
        <button class="btn btn--sm" type="button" data-copy="${esc(rulesStorage.replace(/"/g, "&quot;"))}">Copia</button>
      </div>
      <div class="card__body"><pre class="code">${esc(rulesStorage)}</pre></div>
    </section>
  </div>

  <section class="card">
    <div class="card__head"><h3>Repository e dati</h3></div>
    <div class="card__body rows">
      <div class="row">
        <a class="btn" href="${GITHUB_URL}" target="_blank" rel="noopener">Apri il repository GitHub</a>
        <span class="muted small">Il codice della piattaforma è versionato qui: ogni modifica del team può essere pubblicata con un commit.</span>
      </div>
      <div class="divider"></div>
      <div class="row">
        ${state.mode === "local"
          ? `<button class="btn btn--danger" type="button" data-action="reset-local">Azzera dati locali</button>
             <span class="muted small">Cancella attività, scadenze, file e riporta la piattaforma allo stato iniziale.</span>`
          : `<span class="tag tag--ghost">I dati sono su Firestore: per svuotarli usa la console Firebase.</span>`}
      </div>
      <div class="divider"></div>
      <div class="side-note">
        <h4>Come lavora il team</h4>
        <ul>
          <li><b>Attività</b>: board condivisa con priorità, assegnatario e scadenza.</li>
          <li><b>Archivio</b>: concept, slide, video e verbali con autore e data.</li>
          <li><b>Scadenze</b>: promemoria con conteggio dei giorni.</li>
          <li><b>Registro</b>: ogni modifica con nome, azione e orario.</li>
          <li><b>Team</b>: presenza in tempo reale e contributi di ciascuno.</li>
        </ul>
      </div>
    </div>
  </section>`;
}

/* =================================================================== TARGET */
const TARGET_TRAITS = [
  {
    title: "Dispositivo e connessione",
    options: [
      ["smartphone", "Solo smartphone"],
      ["computer", "Computer o laptop"],
      ["tablet", "Tablet"],
      ["rete-instabile", "Connessione instabile"]
    ]
  },
  {
    title: "Confidenza col digitale",
    options: [
      ["digitale-base", "Poca pratica, va guidato"],
      ["digitale-media", "Uso quotidiano senza problemi"],
      ["digitale-avanzata", "Molto esperto, early adopter"]
    ]
  },
  {
    title: "Bisogni di accessibilità",
    options: [
      ["access-visiva", "Bisogno visivo"],
      ["access-uditiva", "Bisogno uditivo"],
      ["access-motoria", "Bisogno motorio"],
      ["access-cognitiva", "Bisogno cognitivo"]
    ]
  },
  {
    title: "Dove lo userebbe",
    options: [
      ["casa", "A casa"],
      ["scuola", "A scuola"],
      ["lavoro", "Al lavoro"],
      ["mobilita", "In mobilità"]
    ]
  }
];

export function renderTarget(state) {
  const t = (state.project || {}).targetProfile || {};
  const traits = Array.isArray(t.traits) ? t.traits : [];
  const on = (v) => (traits.includes(v) ? " checked" : "");

  const traitGroups = TARGET_TRAITS.map((g) => `
    <div class="trait-group">
      <span class="field__label">${esc(g.title)}</span>
      ${g.options.map(([value, label]) => `<label class="check">
        <input type="checkbox" id="tr-${esc(value)}" name="traits" value="${esc(value)}"${on(value)}>
        <span class="check__label">${esc(label)}</span>
      </label>`).join("")}
    </div>`).join("");

  return `
  <div class="grid-2">
    <section class="card">
      <div class="card__head">
        <h3>Target del progetto</h3>
        <span class="muted small">${t.segment ? `Definito: ${esc(t.segment)}` : "Da definire"}</span>
      </div>
      <div class="card__body">
        <form id="targetForm" class="form-grid">
          <div class="field span-2">
            <label class="field__label" for="tSegment">Chi è il target</label>
            <span class="field__hint">Una riga, concreta: chi sono le persone per cui costruite il progetto.</span>
            <input class="input" id="tSegment" name="segment" value="${esc(t.segment || "")}" placeholder="Es. Studenti con DSA del triennio delle superiori">
          </div>
          <div class="field">
            <label class="field__label" for="tAge">Fascia d'età</label>
            <input class="input" id="tAge" name="ageRange" value="${esc(t.ageRange || "")}" placeholder="Es. 15-19 anni">
          </div>
          <div class="field">
            <label class="field__label" for="tPeople">Persone già coinvolte</label>
            <input class="input" id="tPeople" name="peopleTested" type="number" min="0" step="1" value="${esc(t.peopleTested || "")}" placeholder="Es. 8">
          </div>
          <div class="field span-2">
            <label class="field__label" for="tContext">Contesto di vita</label>
            <span class="field__hint">Dove studia, lavora o vive; con chi; cosa ha a disposizione.</span>
            <textarea class="textarea" id="tContext" name="context" rows="3" placeholder="Es. Frequenta il liceo in città, studia sui libri di testo e usa il telefono per gli appunti.">${esc(t.context || "")}</textarea>
          </div>
          <div class="field span-2">
            <label class="field__label" for="tNeed">Bisogno principale</label>
            <span class="field__hint">Il bisogno che il progetto deve soddisfare, dal punto di vista del target.</span>
            <textarea class="textarea" id="tNeed" name="need" rows="3" placeholder="Es. Avere gli stessi materiali degli altri compagni senza dipendere da qualcuno.">${esc(t.need || "")}</textarea>
          </div>
          <div class="field span-2">
            <label class="field__label" for="tBarrier">Barriera o ostacolo oggi</label>
            <span class="field__hint">Cosa glielo impedisce adesso: tempo, costi, strumenti, competenze, stigma.</span>
            <textarea class="textarea" id="tBarrier" name="barrier" rows="3" placeholder="Es. Gli strumenti compensativi esistono ma sono complicati e si vergognano a usarli in classe.">${esc(t.barrier || "")}</textarea>
          </div>
          <div class="field span-2">
            <label class="field__label" for="tUsage">Come userebbe il progetto</label>
            <textarea class="textarea" id="tUsage" name="usage" rows="3" placeholder="Es. Apre la web app dallo smartphone durante la lezione e ascolta il testo letto ad alta voce.">${esc(t.usage || "")}</textarea>
          </div>
          <div class="field span-2">
            <label class="field__label" for="tChannel">Dove lo raggiungete</label>
            <span class="field__hint">Canali per coinvolgerlo davvero: scuola, associazioni, sportelli, social.</span>
            <input class="input" id="tChannel" name="channel" value="${esc(t.channel || "")}" placeholder="Es. Sportello DSA della scuola, gruppo Instagram della classe">
          </div>
          <div class="field span-2">
            <label class="field__label" for="tEvidence">Cosa avete già osservato</label>
            <span class="field__hint">Interviste, questionari, citazioni: le prove che il target esiste e ha questo bisogno.</span>
            <textarea class="textarea" id="tEvidence" name="evidence" rows="3" placeholder="Es. 12 questionari raccolti: 9 dicono di aver rinunciato a un compito per non chiedere aiuto.">${esc(t.evidence || "")}</textarea>
          </div>
          <div class="span-2 row row--right">
            <button class="btn btn--primary" type="submit">Salva target</button>
          </div>
        </form>
      </div>
    </section>

    <div class="stack">
      <section class="card">
        <div class="card__head">
          <h3>Caratteristiche</h3>
          <span class="tag">${traits.length} selezionate</span>
        </div>
        <div class="card__body rows">
          <form id="traitsForm">
            ${traitGroups}
            <div class="row row--right" style="margin-top:18px">
              <button class="btn btn--sm" type="submit">Salva caratteristiche</button>
            </div>
          </form>
        </div>
      </section>

      <section class="card">
        <div class="card__head"><h3>Perché conta</h3></div>
        <div class="card__body rows">
          <div class="side-note">
            <h4>Un target preciso vince</h4>
            <ul>
              <li><b>Stretto</b>: meglio 30 persone chiare che "tutti gli studenti".</li>
              <li><b>Verificato</b>: ogni caratteristica dovrebbe venire da un'intervista o un dato.</li>
              <li><b>Coerente</b>: soluzione e impatto devono parlare a questo target, non a un altro.</li>
            </ul>
          </div>
          <p class="muted small">Le caratteristiche selezionate qui sono quelle che userete nel pitch: limita il target a due o tre tratti che contano davvero.</p>
        </div>
      </section>
    </div>
  </div>`;
}

/* ------------------------------------------------------------------ prototipo */
/* chiave di ricerca: minuscole e senza accenti, così "quantita" trova "quantità" */
export function catalogKey(text) {
  return String(text || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

/* Distinta base e stima costi: viene ridisegnata da js/app.js ogni volta che
   si sposta un componente, si cambia tessuto, guscio o batteria. */
export function renderProtoSide(input) {
  const model = normalizeModel(input);
  const cost = costOf(model);

  const parts = model.parts.length
    ? `<div class="proto-parts">${model.parts.map((p, i) => {
        const info = partById(p.partId);
        return `
        <div class="proto-part">
          <span class="proto-part__n">${i + 1}</span>
          <div class="proto-part__body">
            <b>${esc(info.name)}</b>
            <span class="muted small">${esc(categoryLabel(info.cat))} · ${esc(panelLabel(p.panel))}</span>
          </div>
          <button class="btn btn--sm btn--ghost" type="button" data-proto-remove="${esc(p.id)}" aria-label="Rimuovi ${esc(info.name)} dalla pettorina">Rimuovi</button>
        </div>`;
      }).join("")}</div>`
    : `<div class="empty">
        <span class="empty__title">Nessun componente sulla pettorina</span>
        <p>Scegli un componente dal catalogo e tocca il punto della pettorina dove va montato: davanti, dietro, su una spallina o su un cinturino.</p>
      </div>`;

  const rows = cost.all.map((l) => `
      <div class="proto-cost__row">
        <span>${esc(l.name)}${l.note ? ` <span class="muted small">${esc(l.note)}</span>` : ""}</span>
        <span>${l.qty}</span>
        <span>${money(l.price)}</span>
        <span>${money(l.subtotal)}</span>
      </div>`).join("");

  return `
    ${parts}
    <div class="proto-cost">
      <div class="proto-cost__row proto-cost__row--head"><span>Voce</span><span>Qtà</span><span>Prezzo</span><span>Totale</span></div>
      ${rows}
      <div class="proto-cost__row proto-cost__row--sum"><span>Costo per una pettorina</span><span></span><span></span><span>${money(cost.unit)}</span></div>
    </div>
    <div class="proto-units">
      <label class="field__label" for="protoUnits">Quante pettorine realizzate</label>
      <div class="row">
        <input class="input proto-units__input" id="protoUnits" type="number" min="1" max="500" step="1" value="${cost.units}">
        <span class="proto-units__total">Totale <b>${money(cost.total)}</b></span>
      </div>
    </div>
    <p class="muted small">Stima indicativa: componenti sfusi, batteria e le quantità di materiali scelte. Con il set PCB nel conto, stampa 3D e minuteria sono già comprese. Non comprende cuciture e IVA.</p>`;
}

/* Avviso sul rapporto fra batteria scelta e spazio nel guscio. */
export function renderBatteryNote(input) {
  const model = normalizeModel(input);
  const b = batteryById(model.battery);
  const c = model.computer;
  if (batteryFits(model)) {
    return `<p class="field__hint">Entra nel guscio: la batteria (${b.w} × ${b.h} × ${b.t} mm) lascia ${c.d - b.t - 6} mm di margine in spessore.</p>`;
  }
  return `<p class="proto-warn">La batteria scelta (${b.w} × ${b.h} × ${b.t} mm) non entra in un guscio da ${c.w} × ${c.h} × ${c.d} mm: aumenta le misure o scegli una batteria più piccola.</p>`;
}

/* Il sito che presenta la fascia alla giuria, in cima alla sezione. */
export function renderFasciaSito() {
  const live = Boolean(FASCIA_SITE_URL);
  return `
  <div class="grid-2">
    <section class="card">
      <div class="card__head">
        <h3>Sito della fascia smart</h3>
        <span class="tag${live ? " tag--green" : ""}">${live ? "Online" : "Non ancora online"}</span>
      </div>
      <div class="card__body rows">
        <p>Il sito che presenta il prototipo alla giuria: una fascia da indossare sul petto, sotto la maglia termica, per nuotare in mare da soli anche senza vedere la riva.</p>
        <div class="row">
          ${live ? `<a class="btn btn--primary" href="${esc(FASCIA_SITE_URL)}" target="_blank" rel="noopener">Apri il sito della fascia</a>` : ""}
          <a class="btn${live ? "" : " btn--primary"}" href="${esc(FASCIA_REPO_URL)}" target="_blank" rel="noopener">Apri il codice su GitHub</a>
        </div>
        <p class="muted small">${live
          ? "Si apre in una nuova scheda."
          : "Il sito non ha ancora un indirizzo pubblico. Quando sarà pubblicato, scrivi l'indirizzo in FASCIA_SITE_URL dentro js/firebase-config.js e qui comparirà il pulsante per aprirlo."}</p>
      </div>
    </section>

    <div class="stack">
      <section class="card">
        <div class="card__head"><h3>Cosa c'è dentro</h3></div>
        <div class="card__body rows">
          <div class="side-note">
            <h4>Le sezioni del sito</h4>
            <ul>
              <li><b>Modello 3D</b>: la fascia si smonta in nove componenti mentre scorri.</li>
              <li><b>Come funziona</b>: la zona di balneazione su una carta nautica, in quattro passi.</li>
              <li><b>Ricarica</b>: senza contatti, con un caricatore magnetico.</li>
              <li><b>Prezzi</b>: ogni componente con il link al negozio.</li>
              <li><b>Limiti e fonti</b>: cosa non fa e da dove vengono i dati.</li>
            </ul>
          </div>
        </div>
      </section>
    </div>
  </div>`;
}

/* Configuratore: pettorina parametrica in 3D, guscio computerizzato con
   batteria, componenti da posizionare a mano, tessuto e stima costi. */
export function renderPrototipo(state, filters = {}) {
  const model = normalizeModel((state.project || {}).prototype);
  const cost = costOf(model);
  const fabric = fabricById(model.fabric);
  const searchText = String((filters && filters.protoSearch) || "");
  const activeCat = String((filters && filters.protoCat) || "all");

  const fabricChoices = FABRICS.map((f) => `
      <label class="fabric${f.id === model.fabric ? " is-active" : ""}">
        <input class="fabric__radio" type="radio" name="fabric" value="${esc(f.id)}"${f.id === model.fabric ? " checked" : ""}>
        <span class="fabric__chip" style="--sw:rgb(${f.color.join(",")})"></span>
        <span class="fabric__body">
          <b>${esc(f.label)}</b>
          <span class="muted small">${esc(f.note)}</span>
        </span>
        <span class="fabric__price">${money(f.pricePerM2)}/m²</span>
      </label>`).join("");

  const anchors = CASE_ANCHORS.map((a) =>
    `<option value="${esc(a.id)}"${a.id === model.computer.anchor ? " selected" : ""}>${esc(a.label)}</option>`
  ).join("") + `<option value="free"${model.computer.anchor === "free" ? " selected" : ""}>Posizione libera (trascinata sul modello)</option>`;

  const batteries = BATTERIES.map((b) =>
    `<option value="${esc(b.id)}"${b.id === model.battery ? " selected" : ""}>${esc(b.label)} — ${money(b.price)}</option>`
  ).join("");

  const casePresets = CASE_SIZES.map((c) =>
    `<button class="btn btn--sm" type="button" data-proto-case="${esc(c.id)}">${esc(c.label)}</button>`
  ).join("");

  const catButtons = [{ id: "all", label: "Tutti" }, ...CATEGORIES].map((c) =>
    `<button class="btn btn--sm${c.id === activeCat ? " is-active" : ""}" type="button" data-proto-cat="${esc(c.id)}">${esc(c.label)}</button>`
  ).join("");

  const items = CATALOG.map((p) => {
    const qty = model.bulk[p.id] || 0;
    const control = p.bulk
      ? `<label class="proto-qty"><span class="muted small">Q.tà</span>
          <input class="input" type="number" min="0" max="99" step="1" value="${qty}" data-proto-bulk="${esc(p.id)}" aria-label="Quantità di ${esc(p.name)}">
        </label>`
      : `<button class="btn btn--sm" type="button" data-proto-add="${esc(p.id)}">Posiziona</button>`;
    return `
      <div class="proto-item${p.bulk ? " proto-item--bulk" : ""}" data-cat="${esc(p.cat)}" data-search="${esc(catalogKey(`${p.name} ${p.spec} ${categoryLabel(p.cat)}`))}">
        <div class="proto-item__body">
          <b>${esc(p.name)}</b>
          <span class="muted small">${esc(p.spec)}</span>
        </div>
        <div class="proto-item__side">
          <span class="proto-item__price">${money(p.price)}</span>
          ${control}
        </div>
      </div>`;
  }).join("");

  return `
  <div class="stack">
    ${renderFasciaSito()}

    <div class="grid-2">
      <div class="stack">
        <section class="card">
          <div class="card__head">
            <h3>Pettorina in 3D</h3>
            <span class="tag" id="protoDimTag">torace ${model.fit.chest} mm</span>
          </div>
          <div class="card__body">
            <div class="proto-stage">
              <canvas id="protoCanvas" class="proto-canvas" tabindex="0" aria-label="Pettorina del prototipo in 3D. Trascina per ruotare, usa la rotella per lo zoom, tocca il tessuto per posizionare il componente scelto."></canvas>
              <div class="proto-legend">
                <span class="hl" style="--c:var(--accent)">Microcontrollore</span>
                <span class="hl" style="--c:var(--s-rev)">Sensore</span>
                <span class="hl" style="--c:var(--red)">Riscaldamento</span>
                <span class="hl" style="--c:var(--s-fatto)">Feedback</span>
                <span class="hl" style="--c:var(--s-idee)">Alimentazione</span>
              </div>
              <p class="proto-hint">Trascina per ruotare · rotella per lo zoom · trascina un componente per spostarlo</p>
            </div>

            <div class="proto-toolbar">
              <button class="btn btn--sm btn--primary" type="button" data-proto-action="save">Salva prototipo</button>
              <span class="proto-saved" id="protoSaved" role="status" aria-live="polite"></span>
              <button class="btn btn--sm" type="button" data-proto-action="png">Scarica PNG</button>
              <button class="btn btn--sm" type="button" data-proto-action="pdf">Scarica PDF</button>
              <button class="btn btn--sm" type="button" data-proto-action="bom" title="Carica la distinta economica confermata: 20 componenti, 86 € con spedizione">Distinta economica</button>
              <button class="btn btn--sm" type="button" data-proto-action="reset">Vista iniziale</button>
              <button class="btn btn--sm" type="button" data-proto-action="zoom-out" aria-label="Riduci la pettorina">−</button>
              <button class="btn btn--sm" type="button" data-proto-action="zoom-in" aria-label="Ingrandisci la pettorina">+</button>
              <button class="btn btn--sm btn--ghost" type="button" data-proto-action="clear">Svuota</button>
              <span class="proto-armed" id="protoArmed" hidden></span>
            </div>
          </div>
        </section>

        <section class="card">
          <div class="card__head">
            <h3>Pettorina e tessuto</h3>
            <span class="tag">${esc(fabric.label)}</span>
          </div>
          <div class="card__body">
            <form id="fitForm" class="form-grid">
              <div class="field">
                <label class="field__label" for="protoChest">Circonferenza torace (mm)</label>
                <input class="input" id="protoChest" name="chest" type="number" min="500" max="1600" step="10" value="${model.fit.chest}">
              </div>
              <div class="field">
                <label class="field__label" for="protoHeight">Altezza del capo (mm)</label>
                <input class="input" id="protoHeight" name="height" type="number" min="240" max="620" step="10" value="${model.fit.height}">
              </div>
              <div class="field">
                <label class="field__label" for="protoDepth">Profondità torace (mm)</label>
                <input class="input" id="protoDepth" name="depth" type="number" min="140" max="420" step="10" value="${model.fit.depth}">
              </div>
              <div class="field span-2">
                <span class="field__label">Tessuto</span>
                <div class="fabric-grid" id="protoFabrics">${fabricChoices}</div>
                <div class="row row--right" style="margin-top:14px">
                  <button class="btn btn--primary" type="submit">Applica misure</button>
                </div>
              </div>
            </form>
          </div>
        </section>

        <section class="card">
          <div class="card__head">
            <h3>Guscio computerizzato e batteria</h3>
            <span class="tag">${batteryById(model.battery).mAh} mAh</span>
          </div>
          <div class="card__body">
            <form id="computerForm" class="form-grid">
              <div class="field span-2">
                <label class="field__label" for="protoAnchor">Posizione sul capo</label>
                <select class="input" id="protoAnchor" name="anchor">${anchors}</select>
                <span class="field__hint">Scegli una posizione dal menu — si applica subito — oppure prendi il guscio sul modello e trascinalo dove vuoi: la voce passa da sola a "posizione libera". Con un componente scelto nel catalogo, un tocco sul guscio lo mette dentro il computer.</span>
              </div>
              <div class="field">
                <label class="field__label" for="protoCaseW">Larghezza (mm)</label>
                <input class="input" id="protoCaseW" name="w" type="number" min="50" max="200" step="2" value="${model.computer.w}">
              </div>
              <div class="field">
                <label class="field__label" for="protoCaseH">Altezza (mm)</label>
                <input class="input" id="protoCaseH" name="h" type="number" min="40" max="180" step="2" value="${model.computer.h}">
              </div>
              <div class="field">
                <label class="field__label" for="protoCaseD">Spessore (mm)</label>
                <input class="input" id="protoCaseD" name="d" type="number" min="10" max="70" step="1" value="${model.computer.d}">
              </div>
              <div class="field span-2">
                <label class="field__label" for="protoBattery">Batteria</label>
                <select class="input" id="protoBattery" name="battery">${batteries}</select>
                <div id="batteryFit" style="margin-top:8px">${renderBatteryNote(model)}</div>
              </div>
              <div class="field span-2">
                <label class="proto-lock">
                  <input type="checkbox" id="protoLock" ${model.computer.locked ? "checked" : ""}>
                  <span>Blocca il guscio</span>
                </label>
                <span class="field__hint">Con il blocco attivo il guscio resta fermo: trascinare il modello ruota solo la vista. La cornice tratteggiata sul guscio ricorda che è bloccato.</span>
              </div>
              <div class="field span-2">
                <span class="field__hint">Misure già pronte:</span>
                <div class="proto-case-sizes">${casePresets}</div>
                <div class="row row--right" style="margin-top:14px">
                  <button class="btn btn--primary" type="submit">Applica guscio</button>
                </div>
              </div>
            </form>
          </div>
        </section>
      </div>

      <div class="stack">
        <section class="card">
          <div class="card__head">
            <h3>Componenti</h3>
            <span class="tag">solo moduli sfusi</span>
          </div>
          <div class="card__body">
            <p class="field__hint">Scegli un componente, poi tocca la pettorina — o il guscio, per metterlo dentro il computer: resta dove lo metti e puoi trascinarlo su tutto il capo. Materiali e minuteria non si posizionano: indicane la quantità, entrano nella stima.</p>
            <div class="proto-search">
              <label class="field__label" for="protoSearch">Cerca nel catalogo</label>
              <input class="input" id="protoSearch" type="search" value="${esc(searchText)}" autocomplete="off" placeholder="Nome o descrizione: ESP32, laser, GPS, batteria…">
            </div>
            <div class="proto-cats">${catButtons}</div>
            <div class="proto-catalog" id="protoCatalog">${items}</div>
            <p class="proto-search-empty" id="protoSearchEmpty" hidden>Nessun componente con questo nome: prova con un altro termine o cambia categoria.</p>
          </div>
        </section>

        <section class="card">
          <div class="card__head">
            <h3>Distinta base e costi</h3>
            <span class="tag" id="protoCountTag">${cost.count} componenti</span>
          </div>
          <div class="card__body" id="protoSide">${renderProtoSide(model)}</div>
        </section>
      </div>
    </div>
  </div>`;
}

/* ------------------------------------------------------------------ router */
export const VIEWS = {
  dashboard: { title: "Dashboard", sub: "Panoramica del progetto", render: renderDashboard },
  kanban: { title: "Attività", sub: "Board condivisa del team", render: renderKanban },
  archivio: { title: "Archivio", sub: "Materiali depositati", render: renderArchivio },
  scadenze: { title: "Scadenze", sub: "Promemoria e tappe", render: renderScadenze },
  team: { title: "Team", sub: "Presenza e contributi", render: renderTeam },
  attivita: { title: "Registro", sub: "Chi ha fatto cosa e quando", render: renderAttivita },
  progetto: { title: "Progetto", sub: "Scheda per il contest", render: renderProgetto },
  target: { title: "Target", sub: "A chi è rivolto e che caratteristiche ha", render: renderTarget },
  prototipo: { title: "Prototipo", sub: "Pettorina 3D, guscio computerizzato e componenti", render: renderPrototipo },
  presentazione: { title: "Presentazione", sub: "Slide generate dai dati del sito", render: renderPresentazione },
  setup: { title: "Setup", sub: "Firebase, Cloudflare e dati", render: renderSetup }
};

export function renderView(view, state, filters) {
  const def = VIEWS[view] || VIEWS.dashboard;
  return def.render(state, filters);
}

export { STATUSES, PRIORITIES, DOC_CATEGORIES, statusLabel, memberName, memberRole, VIEW_LABELS };
