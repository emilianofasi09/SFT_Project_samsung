/* =============================================================================
   APP — bootstrap, routing, rendering, interazioni
   ========================================================================== */

import "./bg.js";
import { Store, state, onChange, STATUSES, PRIORITIES, DOC_CATEGORIES, statusLabel } from "./store.js";
import { renderView, renderProtoSide, renderBatteryNote, catalogKey, VIEWS, VIEW_LABELS, isOnline, onlineMembers, canInviteMembers } from "./views.js";
import { buildSlides, baseSlides } from "./deck.js";
import { mountSteve, setSteveVisible } from "./steve.js";
import { createProto3D, CASE_SIZES, partById, applyCheapBom } from "./proto3d.js";
import { buildPrototypeExport, downloadBlob } from "./export.js";
import {
  esc, avatar, toast, openModal, closeModal, confirmDialog, fmtDate, todayISO, ICONS, toISO, daysUntil
} from "./ui.js";
import { DEFAULTS } from "./firebase-config.js";
import {
  uploadFile as driveUploadFile,
  folderIdFromUrl,
  connect as driveConnect,
  listFolders as driveListFolders,
  isConnected as driveIsConnected,
  isConfigured as driveConfigured
} from "./drive.js";

const $ = (sel) => document.querySelector(sel);
const viewRoot = $("#viewRoot");
const appEl = $("#app");
const authEl = $("#auth");
const bootEl = $("#boot");

const filters = {
  taskSearch: "",
  taskAssignee: "",
  docSearch: "",
  docCategory: "",
  remFilter: "aperte",
  feedUser: "",
  feedKind: "",
  protoSearch: "",
  protoCat: "all"
};

const ROLES = [
  "Team leader",
  "Project manager",
  "Ricerca & bisogni",
  "Design & UX",
  "Sviluppo prototipo",
  "Comunicazione & video",
  "Membro del team"
];

let currentView = "dashboard";
let suppressRender = false;
let pendingRender = false;

/* Vista Prototipo: il motore 3D vive fuori dal render, perché il suo canvas
   non deve essere ricreato a ogni aggiornamento dei dati. */
let proto3d = null;
let protoDragging = false;
let protoModelCache = null;
let protoViewCache = null;
let protoSelectedCache = "";
let protoSaveTimer = 0;
/* Vero finché ci sono modifiche mie non ancora scritte nel documento condiviso:
   senza questo, il modello disegnato prima che il progetto arrivasse dalla
   rete avrebbe la meglio su quello salvato. */
let protoDirty = false;
/* Testo scritto nei campi e non ancora salvato: serve a non perderlo quando la
   vista viene ridisegnata da un aggiornamento in tempo reale. */
const draftFields = new Map();

/* ------------------------------------------------------------------ router */
function readHash() {
  const raw = (location.hash || "").replace(/^#\/?/, "").split("?")[0];
  return VIEWS[raw] ? raw : "dashboard";
}

function go(view, { push = true } = {}) {
  currentView = view;
  if (push && location.hash !== `#/${view}`) location.hash = `#/${view}`;
  Store.setCurrentView(view);
  Store.setView(view);
  render({ force: true });
  viewRoot.scrollTop = 0;
  window.scrollTo({ top: 0, behavior: "instant" in window ? "instant" : "auto" });
}

window.addEventListener("hashchange", () => {
  const view = readHash();
  if (view !== currentView) {
    currentView = view;
    Store.setCurrentView(view);
    Store.setView(view);
    render({ force: true });
    window.scrollTo(0, 0);
  }
});

/* ------------------------------------------------------------------ render */
function isTyping() {
  const el = document.activeElement;
  return Boolean(el && viewRoot.contains(el) && ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
}

let shownView = "";
function render({ force = false, refocus = "" } = {}) {
  if (!state.ready || suppressRender) return;

  if (!state.user) {
    bootEl.hidden = true;
    appEl.hidden = true;
    setSteveVisible(false);
    renderAuth();
    return;
  }

  authEl.hidden = true;
  bootEl.hidden = true;
  appEl.hidden = false;
  setSteveVisible(true);

  /* durante un trascinamento sul modello 3D non si ridisegna la vista:
     si perderebbe il trascinamento a metà. */
  if (!force && (isTyping() || protoDragging)) {
    pendingRender = true;
    return;
  }
  pendingRender = false;

  const activeEl = document.activeElement;
  const activeId = activeEl && viewRoot.contains(activeEl) ? activeEl.id : "";

  const view = VIEWS[currentView] ? currentView : "dashboard";
  if (view !== "prototipo") {
    protoModelCache = null;
    protoDirty = false;
  }
  if (view !== "presentazione") {
    document.body.classList.remove("deck-full");
    deckFull = false;
    deckGrid = false;
    deckEdit = false;
  }
  $("#viewTitle").textContent = VIEWS[view].title;
  $("#viewSub").textContent = VIEWS[view].sub;

  document.querySelectorAll(".nav__item").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.view === view);
  });

  const online = onlineMembers(state);
  $("#onlineCount").textContent = `${online.length} online`;

  renderSidebar();
  viewRoot.classList.toggle("is-entering", view !== shownView);
  shownView = view;
  destroyPrototipo();
  viewRoot.innerHTML = renderView(view, state, filters);
  bindView(view);
  restoreDraft(activeId);

  if (refocus) {
    const el = document.getElementById(refocus);
    if (el) {
      el.focus();
      const val = el.value;
      el.value = "";
      el.value = val;
    }
  }
}

/* Rimette nei campi il testo non ancora salvato e riporta il cursore dove era. */
function restoreDraft(activeId = "") {
  const stale = [];
  draftFields.forEach((value, id) => {
    const el = document.getElementById(id);
    if (!el || !viewRoot.contains(el)) {
      stale.push(id);
      return;
    }
    /* i campi file non accettano valori scritti da codice */
    if (el.type === "file") {
      stale.push(id);
      return;
    }
    if (el.type === "checkbox" || el.type === "radio") el.checked = Boolean(value);
    else if (el.value !== value) el.value = value;
  });
  stale.forEach((id) => draftFields.delete(id));

  if (activeId) {
    const el = document.getElementById(activeId);
    if (el && typeof el.focus === "function") {
      el.focus();
      try {
        if (typeof el.selectionStart === "number" && typeof el.value === "string") {
          el.setSelectionRange(el.value.length, el.value.length);
        }
      } catch (_) {
        /* alcuni tipi di input (date, number) non supportano il cursore */
      }
    }
  }
}

/* Dimentica le bozze di un form dopo che sono state salvate davvero. */
function clearDraft(scope) {
  if (!scope) return;
  Array.from(draftFields.keys()).forEach((id) => {
    const el = document.getElementById(id);
    if (!el || scope.contains(el)) draftFields.delete(id);
  });
}

function renderSidebar() {
  const badge = $("#modeBadge");
  if (state.mode === "firebase") {
    badge.className = "mode mode--live";
    badge.innerHTML = "<b>Firebase live</b>Sincronizzato";
  } else {
    badge.className = "mode";
    badge.innerHTML = "<b>Modalità locale</b>Dati su questo dispositivo";
  }

  const u = state.user;
  $("#sideUser").innerHTML = `
    ${avatar(u.name)}
    <div class="side-user__meta">
      <div class="side-user__name">${esc(u.name)}</div>
      <div class="side-user__role">${esc(u.role || "Membro del team")}</div>
    </div>
    <button class="side-user__out" type="button" data-action="logout" title="Esci">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M15 4h3.5A1.5 1.5 0 0 1 20 5.5v13A1.5 1.5 0 0 1 18.5 20H15"/><path d="M10 8l-4 4 4 4M6 12h9"/></svg>
    </button>`;
}

/* ------------------------------------------------------------------ auth */
/* la sequenza dell'ingresso: una scheda attraversa la board mentre si scorre */
const STAGE = [
  { title: "Qualcuno ha un'idea.", sub: "La scrive in Idee, così non si perde nella chat di gruppo." },
  { title: "Uno se la prende.", sub: "Con il suo nome sopra e una data: si sa chi la sta facendo." },
  { title: "Gli altri la guardano.", sub: "Passa in revisione prima di dirla finita." },
  { title: "Fatta. E lo vedono tutti.", sub: "La barra avanza e il registro segna chi e quando." }
];
const STAGE_FIXED = {
  idee: ["Video di presentazione"],
  "in-corso": ["Prototipo dell'app"],
  revisione: [],
  fatto: ["Ricerca sul problema"]
};
let stageStep = -1;
let landObserver = null;

function setStage(step) {
  const stage = $("#stage");
  const card = $("#stageCard");
  if (!stage || !card || step === stageStep) return;
  const animate = stageStep !== -1 && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  stageStep = step;

  stage.querySelectorAll(".stage__cap").forEach((cap, i) => cap.classList.toggle("is-on", i === step));

  const first = card.getBoundingClientRect();
  stage.querySelector(`[data-stage-col="${STATUSES[step].id}"]`).prepend(card);
  const last = card.getBoundingClientRect();
  if (animate && card.animate) {
    card.animate(
      [{ transform: `translate(${first.left - last.left}px, ${first.top - last.top}px)` }, { transform: "none" }],
      { duration: 560, easing: "cubic-bezier(.16,1,.3,1)" }
    );
  }

  STATUSES.forEach((s) => {
    const n = stage.querySelectorAll(`[data-stage-col="${s.id}"] .task`).length;
    stage.querySelector(`[data-stage-count="${s.id}"]`).textContent = n;
    const seg = stage.querySelector(`[data-stage-seg="${s.id}"]`);
    seg.style.flexGrow = n;
    seg.style.minWidth = n ? "" : "0";
  });
}

function onLandScroll() {
  const stage = $("#stage");
  if (!stage || authEl.hidden) return;
  const total = Math.max(1, stage.offsetHeight - window.innerHeight);
  const p = Math.min(1, Math.max(0, -stage.getBoundingClientRect().top / total));
  setStage(Math.min(STAGE.length - 1, Math.floor(p * STAGE.length)));
}
window.addEventListener("scroll", onLandScroll, { passive: true });
window.addEventListener("resize", onLandScroll, { passive: true });

function renderAuth() {
  if (!authEl.hidden && authEl.dataset.rendered === state.mode) return;
  authEl.dataset.rendered = state.mode;
  authEl.hidden = false;

  const isFb = state.mode === "firebase";

  authEl.innerHTML = `
  <header class="land__bar is-top">
    <div class="brand">
      <img class="brand__mark" src="assets/sft-logo.png" alt="Solve for Tomorrow">
      <div class="brand__text"><strong>Operative Platform</strong><span>Solve for Tomorrow</span></div>
    </div>
    <button class="btn btn--sm btn--primary" type="button" data-land-top>Entra</button>
  </header>

  <div class="hero">
    <h1>Sei persone, una consegna.</h1>
    <p class="hero__lead">Chi fa cosa, entro quando, e a che punto siete.</p>
    <div class="auth__card" id="authCard">
      <h2>${isFb ? "Entra con la email del team" : "Dicci chi sei"}</h2>
      ${isFb ? firebaseAuthForm() : localAuthForm()}
      <p class="auth__foot">
        ${isFb
          ? "Primo accesso? Scegli “Crea account” e usa la email dell'invito."
          : "Il tuo nome compare sulle attività e nel registro. I dati restano su questo dispositivo."}
      </p>
    </div>
  </div>

  <div class="say">
    <p><span>Niente più «ma chi doveva farlo?». Ogni attività ha un nome, una data e uno stato che vedono tutti.</span></p>
  </div>

  <section class="stage" id="stage">
    <div class="stage__pin">
      <div class="stage__caps">
        ${STAGE.map((s, i) => `<div class="stage__cap${i === 0 ? " is-on" : ""}">
          <span class="hl hl--${STATUSES[i].id}">${STATUSES[i].label}</span>
          <h3>${s.title}</h3>
          <p>${s.sub}</p>
        </div>`).join("")}
      </div>
      <div class="stage__ui" aria-hidden="true">
        <div class="countdown__bar">
          ${STATUSES.map((s) => `<i class="seg--${s.id}" data-stage-seg="${s.id}" style="flex:1 1 0"></i>`).join("")}
        </div>
        <div class="board board--demo">
          ${STATUSES.map((s, i) => `<div class="col">
            <div class="col__head">
              <h4><span class="hl hl--${s.id}">${s.label}</span></h4>
              <span class="col__count" data-stage-count="${s.id}">0</span>
            </div>
            <div class="col__body" data-stage-col="${s.id}">
              ${i === 0
                ? `<article class="task task--live" id="stageCard">
                    <div class="task__title">Slide del pitch</div>
                    <div class="task__meta"><span class="chip chip--alta">Alta</span><span class="task__due">${ICONS.clock}tra 9 giorni</span></div>
                  </article>`
                : ""}
              ${STAGE_FIXED[s.id].map((t) => `<article class="task"><div class="task__title">${t}</div><div class="task__meta"><span class="chip">Media</span></div></article>`).join("")}
            </div>
          </div>`).join("")}
        </div>
      </div>
    </div>
  </section>

  <div class="more">
    <div class="more__row"><h3>Archivio</h3><p>Concept, slide, video e verbali in un posto solo, con chi li ha caricati e quando.</p></div>
    <div class="more__row"><h3>Scadenze</h3><p>Le tappe del progetto con i giorni che mancano, e il conto alla rovescia verso la consegna.</p></div>
    <div class="more__row"><h3>Registro</h3><p>Ogni modifica con autore e orario: il lavoro di ciascuno si vede.</p></div>
  </div>

  <footer class="land__end">
    <h3>Si lavora meglio quando tutti vedono la stessa cosa.</h3>
    <button class="btn btn--primary" type="button" data-land-top>Entra nel workspace</button>
    <p class="auth__legal">Progetto scolastico per Samsung Solve for Tomorrow: tecnologie per l'inclusione.</p>
  </footer>`;

  authEl.querySelectorAll("[data-land-top]").forEach((btn) =>
    btn.addEventListener("click", () => {
      window.scrollTo({ top: 0, behavior: "smooth" });
      authEl.querySelector("#authCard input")?.focus({ preventScroll: true });
    })
  );

  /* il pulsante in barra serve solo quando il modulo non è più in vista */
  const bar = authEl.querySelector(".land__bar");
  landObserver?.disconnect();
  if ("IntersectionObserver" in window) {
    landObserver = new IntersectionObserver(([entry]) => bar.classList.toggle("is-top", entry.isIntersecting), { threshold: 0.2 });
    landObserver.observe($("#authCard"));
  } else {
    bar.classList.remove("is-top");
  }

  stageStep = -1;
  onLandScroll();

  if (isFb) bindFirebaseAuth();
  else bindLocalAuth();
}

function localAuthForm() {
  const existing = (state.members || []).filter((m) => m.uid !== state.user?.uid);
  return `
    <form id="localAuthForm" class="auth__form">
      <div class="field">
        <label class="field__label" for="authName">Nome e cognome</label>
        <input class="input" id="authName" name="name" placeholder="Es. Emiliano Fasiello" autocomplete="name" required>
      </div>
      <div class="field">
        <label class="field__label" for="authRole">Ruolo nel team</label>
        <select class="select" id="authRole" name="role">
          ${ROLES.map((r) => `<option value="${esc(r)}">${esc(r)}</option>`).join("")}
        </select>
      </div>
      <button class="btn btn--primary btn--block" type="submit">Entra</button>
    </form>
    ${existing.length
      ? `<div class="auth__alt">
          <div class="field__label">Oppure entra come</div>
          <div class="row">
            ${existing
              .map(
                (m) => `<button class="btn btn--sm" type="button" data-login-uid="${esc(m.uid)}" data-login-name="${esc(m.name)}" data-login-role="${esc(m.role || "")}">
                  ${avatar(m.name, "sm")}<span>${esc(m.name)}</span>
                </button>`
              )
              .join("")}
          </div>
        </div>`
      : ""}`;
}

function firebaseAuthForm() {
  return `
    <div class="auth__switch" id="authSwitch">
      <button type="button" class="is-active" aria-pressed="true" data-auth-tab="login">Accedi</button>
      <button type="button" data-auth-tab="register">Crea account</button>
    </div>
    <form id="fbAuthForm" class="auth__form">
      <div class="field" data-register-only hidden>
        <label class="field__label" for="fbName">Nome e cognome <span class="muted">(facoltativo se sei stato invitato)</span></label>
        <input class="input" id="fbName" name="name" placeholder="Es. Emiliano Fasiello" autocomplete="name">
      </div>
      <div class="field" data-register-only hidden>
        <label class="field__label" for="fbRole">Ruolo nel team</label>
        <select class="select" id="fbRole" name="role">
          ${ROLES.map((r) => `<option value="${esc(r)}">${esc(r)}</option>`).join("")}
        </select>
      </div>
      <div class="field">
        <label class="field__label" for="fbEmail">Email</label>
        <input class="input" type="email" id="fbEmail" name="email" placeholder="team@scuola.it" autocomplete="email" required>
      </div>
      <div class="field">
        <label class="field__label" for="fbPassword">Password</label>
        <input class="input" type="password" id="fbPassword" name="password" placeholder="Almeno 6 caratteri" autocomplete="current-password" required>
      </div>
      <button class="btn btn--primary btn--block" type="submit" id="fbSubmit">Accedi</button>
    </form>
    <div class="auth__links">
      <button class="btn btn--sm btn--ghost" type="button" id="fbReset">Password dimenticata?</button>
      <button class="btn btn--sm btn--ghost" type="button" id="fbLocal">Continua offline</button>
    </div>`;
}

function bindLocalAuth() {
  const form = $("#localAuthForm");
  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = new FormData(form);
    try {
      await Store.signInLocal({ name: data.get("name"), role: data.get("role") });
      authEl.dataset.rendered = "";
      authEl.hidden = true;
      render({ force: true });
      toast(`Benvenuto, <b>${esc(state.user.name)}</b>`, "ok");
    } catch (err) {
      toast(esc(err.message), "err");
    }
  });

  document.querySelectorAll("[data-login-uid]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      try {
        await Store.signInLocal({
          uid: btn.dataset.loginUid,
          name: btn.dataset.loginName,
          role: btn.dataset.loginRole
        });
        authEl.dataset.rendered = "";
        authEl.hidden = true;
        render({ force: true });
        toast(`Ciao di nuovo, <b>${esc(state.user.name)}</b>`, "ok");
      } catch (err) {
        toast(esc(err.message), "err");
      }
    });
  });
}

function bindFirebaseAuth() {
  let mode = "login";
  const form = $("#fbAuthForm");
  const submit = $("#fbSubmit");

  document.querySelectorAll("[data-auth-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      mode = btn.dataset.authTab;
      document.querySelectorAll("[data-auth-tab]").forEach((b) => {
        b.classList.toggle("is-active", b === btn);
        b.setAttribute("aria-pressed", String(b === btn));
      });
      document.querySelectorAll("[data-register-only]").forEach((el) => (el.hidden = mode !== "register"));
      submit.textContent = mode === "register" ? "Crea account" : "Accedi";
    });
  });

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const email = String(data.get("email") || "").trim();
    const password = String(data.get("password") || "");
    submit.disabled = true;
    try {
      if (mode === "register") {
        await Store.register(email, password, { name: data.get("name"), role: data.get("role") });
        toast("Account creato. Benvenuto nel team!", "ok");
      } else {
        await Store.login(email, password);
        toast("Accesso effettuato", "ok");
      }
      authEl.dataset.rendered = "";
    } catch (err) {
      toast(esc(authErrorMessage(err)), "err", 5200);
    } finally {
      submit.disabled = false;
    }
  });

  $("#fbReset")?.addEventListener("click", async () => {
    const email = String(new FormData(form).get("email") || "").trim();
    if (!email) return toast("Scrivi prima la tua email nel campo.", "warn");
    try {
      await Store.resetPassword(email);
      toast("Ti abbiamo inviato il link per reimpostare la password.", "ok");
    } catch (err) {
      toast(esc(authErrorMessage(err)), "err");
    }
  });

  $("#fbLocal")?.addEventListener("click", () => {
    toast("Per usare la modalità offline rimuovi la configurazione Firebase dalla sezione Setup.", "warn", 5200);
  });
}

function authErrorMessage(err) {
  const code = err?.code || "";
  const map = {
    "auth/invalid-email": "Email non valida.",
    "auth/user-not-found": "Nessun account con questa email.",
    "auth/wrong-password": "Password errata.",
    "auth/invalid-credential": "Email o password non corretti.",
    "auth/email-already-in-use": "Esiste già un account con questa email: prova ad accedere.",
    "auth/weak-password": "La password deve avere almeno 6 caratteri.",
    "auth/too-many-requests": "Troppi tentativi: riprova tra qualche minuto.",
    "auth/network-request-failed": "Rete non disponibile. Controlla la connessione.",
    "auth/operation-not-allowed": "Attiva il provider Email/Password nella console Firebase.",
    "auth/missing-email": "Scrivi la tua email prima di chiedere il recupero password."
  };
  return map[code] || err?.message || "Operazione non riuscita.";
}

/* ------------------------------------------------------------------ binding vista */
function bindView(view) {
  /* filtri: input di ricerca */
  viewRoot.querySelectorAll("input[data-filter]").forEach((el) => {
    el.addEventListener("input", () => {
      filters[el.dataset.filter] = el.value;
      render({ force: true, refocus: el.id });
    });
  });

  /* filtri: select */
  viewRoot.querySelectorAll("select[data-filter]").forEach((el) => {
    el.addEventListener("change", () => {
      filters[el.dataset.filter] = el.value;
      render({ force: true });
    });
  });

  /* filtri: pulsanti segmentati */
  viewRoot.querySelectorAll("button[data-filter][data-value]").forEach((el) => {
    el.addEventListener("click", () => {
      filters[el.dataset.filter] = el.dataset.value;
      render({ force: true });
    });
  });

  if (view === "kanban") bindKanban();
  if (view === "archivio") bindArchivio();
  if (view === "progetto") bindProgetto();
  if (view === "target") bindTarget();
  if (view === "prototipo") bindPrototipo();
  if (view === "presentazione") bindDeck();
  if (view === "setup") bindSetup();
}

/* ------------------------------------------------------- presentazione */
/* Le slide sono gia' tutte nel documento: si cambia solo quale e' visibile.
   L'indice vive qui, cosi' un aggiornamento dei dati non riporta alla prima. */
let deckIndex = 0;
/* Il ridisegno della vista (arriva anche dal battito di presenza) ricrea le
   slide: questi tre valori rimettono la presentazione com'era. */
let deckGrid = false;
let deckFull = false;
let deckEdit = false;

const deckRoot = () => document.getElementById("deck");
let deckAnimTimer = 0;

function showDeck(n, { keepScroll = false } = {}) {
  const root = deckRoot();
  if (!root) return;
  const slides = Array.from(root.querySelectorAll(".slide"));
  if (!slides.length) return;

  const next = Math.max(0, Math.min(slides.length - 1, Number(n) || 0));
  const moved = next !== deckIndex;
  if (moved) {
    root.dataset.dir = next > deckIndex ? "next" : "prev";
    /* l'animazione parte solo quando si cambia slide: un aggiornamento dei dati
       non deve far rientrare da capo la slide che si sta guardando */
    root.classList.add("is-animating");
    clearTimeout(deckAnimTimer);
    deckAnimTimer = setTimeout(() => root.classList.remove("is-animating"), 520);
  }
  deckIndex = next;

  slides.forEach((slide, i) => {
    const on = i === deckIndex;
    slide.classList.toggle("is-active", on);
    slide.setAttribute("aria-hidden", on ? "false" : "true");
  });

  root.querySelectorAll("[data-deck-go]").forEach((dot) => {
    const on = Number(dot.dataset.deckGo) === deckIndex;
    dot.classList.toggle("is-active", on);
    dot.setAttribute("aria-selected", on ? "true" : "false");
  });

  const pos = root.querySelector("#deckPos");
  if (pos) pos.textContent = String(deckIndex + 1);
  const bar = root.querySelector("#deckBar");
  if (bar) bar.style.width = `${((deckIndex + 1) / slides.length) * 100}%`;

  if (!keepScroll) {
    const active = slides[deckIndex];
    if (active) active.scrollTop = 0;
  }
  if (deckEdit) fillDeckEditor(root);
}

/* ------------------------------------------------- editor delle slide */
/* I campi mostrano il valore attuale (automatico o modificato). Al salvataggio
   si scrive solo quello che differisce dal valore automatico: così, se un dato
   del sito cambia, le parti non toccate restano aggiornate da sole. */
function currentDeckSlides() {
  return { slides: buildSlides(state), base: baseSlides(state) };
}

function deckSlideNow() {
  const { slides, base } = currentDeckSlides();
  if (!slides.length) return null;
  const idx = Math.max(0, Math.min(slides.length - 1, deckIndex));
  const slide = slides[idx];
  return { slide, baseSlide: base.find((s) => s.id === slide.id) || {}, index: idx, total: slides.length };
}

function fillDeckEditor(root = deckRoot()) {
  if (!root) return;
  const form = root.querySelector("#deckEditorForm");
  const now = deckSlideNow();
  if (!form || !now) return;
  const { slide, baseSlide, index, total } = now;
  form.dataset.slideId = slide.id;
  const setVal = (sel, value) => {
    const el = root.querySelector(sel);
    if (el && el.value !== value) el.value = value;
  };
  const setPh = (sel, value) => {
    const el = root.querySelector(sel);
    if (el) el.placeholder = value || "";
  };
  const title = root.querySelector("#deckEditorTitle");
  if (title) title.textContent = `Modifica slide ${index + 1}/${total} · ${slide.title}`;
  setVal("#deckEditKicker", slide.kicker || "");
  setVal("#deckEditTitle", slide.title || "");
  setVal("#deckEditLead", slide.lead || "");
  setVal("#deckEditBullets", (slide.bullets || []).join("\n"));
  setVal("#deckEditNote", slide.note || "");
  setVal("#deckEditImage", slide.image?.src || "");
  setVal("#deckEditBg", slide.background || "");
  setPh("#deckEditKicker", baseSlide.kicker);
  setPh("#deckEditTitle", baseSlide.title);
  setPh("#deckEditLead", baseSlide.lead);
  setPh("#deckEditBullets", (baseSlide.bullets || []).join("\n"));
  setPh("#deckEditNote", baseSlide.note);
  setPh("#deckEditImage", baseSlide.image?.src);
  setPh("#deckEditBg", baseSlide.background);
  const file = root.querySelector("#deckEditFile");
  if (file) file.value = "";
  const bgFile = root.querySelector("#deckEditBgFile");
  if (bgFile) bgFile.value = "";
}

function setDeckEdit(root, on) {
  deckEdit = Boolean(on);
  if (!root) return;
  root.classList.toggle("is-editing", deckEdit);
  const btn = root.querySelector('[data-deck-action="edit"]');
  if (btn) {
    btn.textContent = deckEdit ? "Chiudi modifica" : "Modifica";
    btn.setAttribute("aria-pressed", deckEdit ? "true" : "false");
  }
  const editor = root.querySelector("#deckEditor");
  if (editor) editor.hidden = !deckEdit;
  if (deckEdit) fillDeckEditor(root);
}

function normText(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

async function saveDeckEditor(root) {
  const form = root?.querySelector("#deckEditorForm");
  const id = form?.dataset.slideId;
  const now = deckSlideNow();
  if (!form || !id || !now) return;
  const { baseSlide } = now;
  const val = (sel) => String(root.querySelector(sel)?.value || "").trim();

  const kicker = val("#deckEditKicker");
  const title = val("#deckEditTitle");
  const lead = val("#deckEditLead");
  const note = val("#deckEditNote");
  const bullets = val("#deckEditBullets").split("\n").map((s) => s.trim()).filter(Boolean);
  const image = val("#deckEditImage");
  const background = val("#deckEditBg");

  const patch = {};
  if (kicker && normText(kicker) !== normText(baseSlide.kicker)) patch.kicker = kicker;
  if (title && normText(title) !== normText(baseSlide.title)) patch.title = title;
  if (lead && normText(lead) !== normText(baseSlide.lead)) patch.lead = lead;
  if (note && normText(note) !== normText(baseSlide.note)) patch.note = note;
  const baseBullets = (baseSlide.bullets || []).map(normText);
  if (bullets.length && JSON.stringify(bullets.map(normText)) !== JSON.stringify(baseBullets)) patch.bullets = bullets;
  const baseImage = baseSlide.image?.src || "";
  if (image !== baseImage) patch.image = image ? { src: image, alt: baseSlide.image?.alt || "" } : null;
  const baseBg = baseSlide.background || "";
  if (background && background !== baseBg) patch.background = background;

  const deck = { ...(state.project?.deck || {}) };
  if (Object.keys(patch).length) deck[id] = patch;
  else delete deck[id];

  try {
    await Store.saveProject({ deck }, { silent: true });
    toast("Slide aggiornata", "ok");
    render({ force: true });
  } catch (err) {
    toast(esc(err.message), "err");
  }
}

async function resetDeckSlide(root) {
  const form = root?.querySelector("#deckEditorForm");
  const id = form?.dataset.slideId;
  if (!id) return;
  const ok = await confirmDialog({
    title: "Ripristinare la slide?",
    message: "Testi e immagini tornano a quelli generati dai dati del sito.",
    confirmLabel: "Ripristina"
  });
  if (!ok) return;
  const deck = { ...(state.project?.deck || {}) };
  delete deck[id];
  try {
    await Store.saveProject({ deck }, { silent: true });
    toast("Slide ripristinata", "ok");
    render({ force: true });
  } catch (err) {
    toast(esc(err.message), "err");
  }
}

function bindDeckEditorUploads(root) {
  const wire = (inputSel, targetSel) => {
    const input = root.querySelector(inputSel);
    input?.addEventListener("change", async () => {
      const file = input.files?.[0];
      if (!file) return;
      const target = root.querySelector(targetSel);
      try {
        toast("Carico l'immagine…", "info", 1600);
        const url = await Store.uploadDeckImage(file);
        if (target) target.value = url;
        toast("Immagine pronta: premi Salva modifiche", "ok");
      } catch (err) {
        toast(esc(err.message), "err");
      } finally {
        input.value = "";
      }
    });
  };
  wire("#deckEditFile", "#deckEditImage");
  wire("#deckEditBgFile", "#deckEditBg");
}

function setDeckGrid(root, on) {
  deckGrid = Boolean(on);
  root.classList.toggle("is-grid", deckGrid);
  const btn = root.querySelector('[data-deck-action="grid"]');
  if (btn) {
    btn.textContent = deckGrid ? "Torna alle slide" : "Tutte le slide";
    btn.setAttribute("aria-pressed", deckGrid ? "true" : "false");
  }
}

/* Schermo intero senza l'API del browser: la presentazione esce dal riquadro
   della piattaforma e prende tutta la finestra. Funziona anche su iPad e dentro
   le anteprime, dove requestFullscreen viene rifiutata. */
function setDeckFull(root, on) {
  deckFull = Boolean(on);
  root.classList.toggle("is-full", deckFull);
  document.body.classList.toggle("deck-full", deckFull);
  const btn = root.querySelector('[data-deck-action="full"]');
  if (btn) {
    btn.textContent = deckFull ? "Esci dallo schermo intero" : "Schermo intero";
    btn.setAttribute("aria-pressed", deckFull ? "true" : "false");
  }
}

function toggleDeckFull(root) {
  setDeckFull(root, !deckFull);
  if (deckFull && root.scrollTo) root.scrollTo({ top: 0 });
}

function bindDeck() {
  const root = deckRoot();
  if (!root) return;

  root.querySelectorAll("[data-deck-go]").forEach((dot) => {
    dot.addEventListener("click", () => {
      setDeckGrid(root, false);
      showDeck(Number(dot.dataset.deckGo));
    });
  });

  root.querySelectorAll("[data-deck-slide]").forEach((slide) => {
    slide.addEventListener("click", (e) => {
      if (!root.classList.contains("is-grid")) return;
      if (e.target.closest("a, button")) return;
      setDeckGrid(root, false);
      showDeck(Number(slide.dataset.deckSlide));
    });
  });

  root.querySelectorAll("[data-deck-action]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const action = btn.dataset.deckAction;
      if (action === "prev" || action === "next") {
        setDeckGrid(root, false);
        showDeck(deckIndex + (action === "next" ? 1 : -1));
      } else if (action === "grid") {
        setDeckGrid(root, !root.classList.contains("is-grid"));
      } else if (action === "full") {
        toggleDeckFull(root);
      } else if (action === "edit") {
        setDeckGrid(root, false);
        setDeckEdit(root, !deckEdit);
        if (deckEdit) root.querySelector("#deckEditor")?.scrollIntoView({ block: "nearest", behavior: "smooth" });
      } else if (action === "edit-close") {
        setDeckEdit(root, false);
      } else if (action === "edit-save") {
        saveDeckEditor(root);
      } else if (action === "edit-reset") {
        resetDeckSlide(root);
      }
    });
  });

  root.querySelector("#deckEditorForm")?.addEventListener("submit", (e) => e.preventDefault());
  bindDeckEditorUploads(root);

  const stage = root.querySelector(".deck__stage");
  if (stage) {
    let startX = null;
    stage.addEventListener("touchstart", (e) => {
      startX = e.touches[0].clientX;
    }, { passive: true });
    stage.addEventListener("touchend", (e) => {
      if (startX === null) return;
      const delta = e.changedTouches[0].clientX - startX;
      if (Math.abs(delta) > 50) showDeck(deckIndex + (delta < 0 ? 1 : -1));
      startX = null;
    }, { passive: true });
  }

  setDeckGrid(root, deckGrid);
  setDeckFull(root, deckFull);
  setDeckEdit(root, deckEdit);
  showDeck(deckIndex, { keepScroll: true });
}

document.addEventListener("keydown", (e) => {
  if (currentView !== "presentazione") return;
  if (document.body.classList.contains("modal-open")) return;
  const tag = document.activeElement && document.activeElement.tagName;
  if (["INPUT", "TEXTAREA", "SELECT"].includes(tag)) return;

  const root = deckRoot();
  if (!root) return;

  const key = e.key;
  if (key === "ArrowRight" || key === "PageDown" || key === " ") {
    e.preventDefault();
    setDeckGrid(root, false);
    showDeck(deckIndex + 1);
  } else if (key === "ArrowLeft" || key === "PageUp") {
    e.preventDefault();
    setDeckGrid(root, false);
    showDeck(deckIndex - 1);
  } else if (key === "Home") {
    e.preventDefault();
    showDeck(0);
  } else if (key === "End") {
    e.preventDefault();
    showDeck(root.querySelectorAll(".slide").length - 1);
  } else if (key === "f" || key === "F") {
    toggleDeckFull(root);
  } else if (key === "Escape" && root.classList.contains("is-full")) {
    setDeckFull(root, false);
  } else if (key === "g" || key === "G") {
    setDeckGrid(root, !root.classList.contains("is-grid"));
  } else if (key === "m" || key === "M") {
    setDeckGrid(root, false);
    setDeckEdit(root, !deckEdit);
  }
});

function bindKanban() {
  viewRoot.querySelectorAll(".task").forEach((card) => {
    card.addEventListener("dragstart", (e) => {
      e.dataTransfer.setData("text/plain", card.dataset.id);
      e.dataTransfer.effectAllowed = "move";
      card.classList.add("is-dragging");
    });
    card.addEventListener("dragend", () => card.classList.remove("is-dragging"));
  });

  viewRoot.querySelectorAll(".col").forEach((col) => {
    col.addEventListener("dragover", (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = "move";
      col.classList.add("drag-over");
    });
    col.addEventListener("dragleave", (e) => {
      if (!col.contains(e.relatedTarget)) col.classList.remove("drag-over");
    });
    col.addEventListener("drop", async (e) => {
      e.preventDefault();
      col.classList.remove("drag-over");
      const id = e.dataTransfer.getData("text/plain");
      if (!id) return;
      try {
        await Store.moveTask(id, col.dataset.status);
      } catch (err) {
        toast(esc(err.message), "err");
      }
    });
  });
}

function bindArchivio() {
  const driveInput = $("#driveInput");
  const driveZone = $("#driveDrop");

  driveZone?.addEventListener("dragover", (e) => {
    e.preventDefault();
    driveZone.classList.add("drag-over");
  });
  driveZone?.addEventListener("dragleave", () => driveZone.classList.remove("drag-over"));
  driveZone?.addEventListener("drop", (e) => {
    e.preventDefault();
    driveZone.classList.remove("drag-over");
    if (e.dataTransfer?.files?.length) handleDriveFiles(e.dataTransfer.files);
  });
  driveInput?.addEventListener("change", () => {
    if (driveInput.files?.length) handleDriveFiles(driveInput.files);
    driveInput.value = "";
  });

  const input = $("#fileInput");
  const zone = $("#dropzone");

  zone?.addEventListener("dragover", (e) => {
    e.preventDefault();
    zone.classList.add("drag-over");
  });
  zone?.addEventListener("dragleave", () => zone.classList.remove("drag-over"));
  zone?.addEventListener("drop", (e) => {
    e.preventDefault();
    zone.classList.remove("drag-over");
    if (e.dataTransfer?.files?.length) handleFiles(e.dataTransfer.files);
  });
  input?.addEventListener("change", () => {
    if (input.files?.length) handleFiles(input.files);
    input.value = "";
  });
}

async function handleFiles(fileList) {
  const files = Array.from(fileList);
  const category = $("#uploadCategory")?.value || "altro";
  const host = $("#uploadProgress");
  if (!host) return;

  suppressRender = true;
  for (const file of files) {
    if (state.mode === "local" && file.size > DEFAULTS.localMaxFileMB * 1024 * 1024) {
      toast(`“${esc(file.name)}” supera ${DEFAULTS.localMaxFileMB} MB. Collega Firebase per file più grandi.`, "warn", 6000);
      continue;
    }
    const row = document.createElement("div");
    row.className = "up-row";
    row.innerHTML = `
      <span class="doc__icon doc__icon--doc">…</span>
      <span class="up-row__name">${esc(file.name)}</span>
      <span class="progress" style="width:120px"><span class="progress__bar" style="width:0%"></span></span>
      <span class="muted small">0%</span>`;
    host.appendChild(row);
    const bar = row.querySelector(".progress__bar");
    const label = row.querySelector(".muted");
    try {
      await Store.uploadDocument(file, { category }, (p) => {
        const pct = Math.round(p * 100);
        bar.style.width = `${pct}%`;
        label.textContent = `${pct}%`;
      });
      label.textContent = "✓";
      setTimeout(() => row.remove(), 900);
    } catch (err) {
      console.error(err);
      label.textContent = "errore";
      label.style.color = "#c02626";
      toast(`Caricamento di “${esc(file.name)}” non riuscito: ${esc(err.message)}`, "err", 6000);
      const storageIssue = /storage|bucket|quota|blaze|permission|403|402|unauthorized/i.test(
        `${err?.code || ""} ${err?.message || ""}`
      );
      if (storageIssue) {
        toast(
          "Storage non attivo (piano gratuito): carica il file su Google Drive e usa <b>Aggiungi link</b>.",
          "warn",
          9000
        );
      }
    }
  }
  suppressRender = false;
  render({ force: true });
  if (files.length) toast("Materiale aggiunto all'archivio", "ok");
}

/* Sceglie la cartella del team dall'elenco del Drive collegato: nessun link
   da copiare. La finestra di Google va aperta dentro il click dell'utente,
   per questo la connessione avviene prima di aprire la modale. */
function openDriveFolderPicker() {
  openModal({
    title: "Scegli la cartella Drive del team",
    body: `
      <p class="muted small">Sono le cartelle del tuo Google Drive: scegline una e diventa la cartella del team.</p>
      <input class="input" id="driveFolderSearch" placeholder="Cerca per nome…" autocomplete="off">
      <div id="driveFolderList" style="display:grid;gap:6px;max-height:44vh;overflow:auto;margin-top:12px"></div>`,
    footer: `<button class="btn btn--ghost" type="button" data-close>Annulla</button>`,
    onMount(panel) {
      const list = panel.querySelector("#driveFolderList");
      const search = panel.querySelector("#driveFolderSearch");
      let folders = [];

      const paint = () => {
        const q = search.value.trim().toLowerCase();
        const rows = folders.filter((f) => !q || f.name.toLowerCase().includes(q));
        list.innerHTML = rows.length
          ? rows
              .map(
                (f) => `<button class="btn btn--ghost" type="button" style="justify-content:flex-start;width:100%"
                  data-pick-folder="${esc(f.id)}"
                  data-pick-url="${esc(f.webViewLink || `https://drive.google.com/drive/folders/${f.id}`)}">${esc(f.name)}</button>`
              )
              .join("")
          : `<p class="muted small">Nessuna cartella trovata.</p>`;
      };

      search.addEventListener("input", paint);

      list.addEventListener("click", async (e) => {
        const btn = e.target.closest("[data-pick-folder]");
        if (!btn) return;
        try {
          await Store.saveProject({ driveFolderUrl: btn.dataset.pickUrl });
        } catch (err) {
          toast(`Cartella non salvata: ${esc(err.message)}`, "err", 7000);
          return;
        }
        closeModal();
        toast("Cartella del team impostata", "ok");
        render({ force: true });
      });

      list.innerHTML = `<p class="muted small">Carico le cartelle…</p>`;
      driveListFolders()
        .then((found) => {
          folders = found;
          paint();
        })
        .catch((err) => {
          list.innerHTML = `<p class="note">${esc(err.message)}</p>`;
        });
    }
  });
}

async function handleDriveFiles(fileList) {
  const files = Array.from(fileList);
  if (!driveConfigured()) {
    toast(
      "Questa pagina ha una versione vecchia della configurazione: ricarica con Cmd+Shift+R. Se il Client ID manca davvero, vedi Setup → Upload diretto su Google Drive.",
      "err",
      8000
    );
    return;
  }
  const folderId = folderIdFromUrl(state.project?.driveFolderUrl || "");
  if (!folderId) {
    toast("Salva prima il link della cartella Drive del team.", "warn", 5000);
    return;
  }
  const category = $("#driveCategory")?.value || "altro";
  const host = $("#driveProgress");
  if (!host) return;

  suppressRender = true;
  let done = 0;
  for (const file of files) {
    const row = document.createElement("div");
    row.className = "up-row";
    row.innerHTML = `
      <span class="doc__icon doc__icon--doc">G</span>
      <span class="up-row__name">${esc(file.name)}</span>
      <span class="progress" style="width:120px"><span class="progress__bar" style="width:0%"></span></span>
      <span class="muted small">0%</span>`;
    host.appendChild(row);
    const bar = row.querySelector(".progress__bar");
    const label = row.querySelector(".muted");
    try {
      const result = await driveUploadFile(file, folderId, (p) => {
        const pct = Math.round(p * 100);
        bar.style.width = `${pct}%`;
        label.textContent = `${pct}%`;
      });
      await Store.saveDocumentLink({
        name: result.name || file.name,
        url: result.webViewLink,
        category,
        storage: "drive",
        size: file.size,
        description: ""
      });
      label.textContent = "✓";
      done++;
      setTimeout(() => row.remove(), 1200);
    } catch (err) {
      console.error(err);
      label.textContent = "errore";
      label.style.color = "#c02626";
      toast(`Drive: ${esc(err.message)}`, "err", 7000);
    }
  }
  suppressRender = false;
  render({ force: true });
  if (done) toast(`${done} file depositato/i nella cartella Drive`, "ok", 5000);
}

function bindProgetto() {
  const form = $("#projectForm");
  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = new FormData(form);
    const patch = {
      name: data.get("name"),
      pitch: data.get("pitch"),
      problem: data.get("problem"),
      target: data.get("target"),
      solution: data.get("solution"),
      technology: data.get("technology"),
      impact: data.get("impact"),
      resources: data.get("resources"),
      deadline: data.get("deadline"),
      teamName: data.get("teamName")
    };
    try {
      await Store.saveProject(patch);
      clearDraft(form);
      toast("Scheda progetto salvata", "ok");
      render({ force: true });
    } catch (err) {
      toast(esc(err.message), "err");
    }
  });

  viewRoot.querySelectorAll("[data-deliverable]").forEach((box) => {
    box.addEventListener("change", async () => {
      const project = state.project || {};
      const deliverables = (project.deliverables || []).map((d) =>
        d.id === box.dataset.deliverable ? { ...d, done: box.checked } : d
      );
      await Store.saveProject({ deliverables }, { silent: true });
      render({ force: true });
    });
  });
}

function bindTarget() {
  const save = async (patch, msg) => {
    try {
      await Store.saveProject({ targetProfile: patch });
      toast(msg, "ok");
      render({ force: true });
    } catch (err) {
      toast(esc(err.message), "err");
    }
  };

  const profileForm = $("#targetForm");
  profileForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const data = new FormData(profileForm);
    const get = (k) => String(data.get(k) || "").trim();
    const traits = (state.project?.targetProfile?.traits) || [];
    await save({
      segment: get("segment"),
      ageRange: get("ageRange"),
      peopleTested: get("peopleTested"),
      context: get("context"),
      need: get("need"),
      barrier: get("barrier"),
      usage: get("usage"),
      channel: get("channel"),
      evidence: get("evidence"),
      traits
    }, "Target salvato");
  });

  const traitsForm = $("#traitsForm");
  traitsForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const checked = Array.from(traitsForm.querySelectorAll('input[name="traits"]:checked')).map((i) => i.value);
    const current = state.project?.targetProfile || {};
    await save({ ...current, traits: checked }, "Caratteristiche salvate");
  });
}

/* ---------------------------------------------------------- prototipo 3D */
function destroyPrototipo() {
  if (!proto3d) return;
  protoViewCache = proto3d.getView();
  protoSelectedCache = proto3d.getSelected();
  proto3d.destroy();
  proto3d = null;
}

function paintProtoPanels(model) {
  const side = $("#protoSide");
  if (side) side.innerHTML = renderProtoSide(model);
  const count = $("#protoCountTag");
  if (count) count.textContent = `${model.parts.length} ${model.parts.length === 1 ? "componente" : "componenti"}`;
  const dims = $("#protoDimTag");
  if (dims) dims.textContent = `torace ${model.fit.chest} mm`;
  const fit = $("#batteryFit");
  if (fit) fit.innerHTML = renderBatteryNote(model);
  const anchor = $("#protoAnchor");
  if (anchor && anchor.value !== model.computer.anchor) anchor.value = model.computer.anchor;
  const battery = $("#protoBattery");
  if (battery && battery.value !== model.battery) battery.value = model.battery;
  const lock = $("#protoLock");
  if (lock) lock.checked = Boolean(model.computer.locked);
}

function paintProtoArmed(armedId) {
  const info = armedId ? partById(armedId) : null;
  const chip = $("#protoArmed");
  if (chip) {
    chip.hidden = !info;
    chip.textContent = info ? `Tocca il guscio: ${info.name}` : "";
  }
  viewRoot.querySelectorAll("[data-proto-add]").forEach((btn) => {
    btn.classList.toggle("is-armed", Boolean(info) && btn.dataset.protoAdd === armedId);
  });
}

const PROTO_BACKUP_KEY = "sft.proto.backup";

function readProtoBackup() {
  try {
    const raw = localStorage.getItem(PROTO_BACKUP_KEY);
    const parsed = raw ? JSON.parse(raw) : null;
    return parsed && parsed.model ? parsed : null;
  } catch {
    return null;
  }
}

/* Copia immediata sul computer: se una scrittura non parte, il lavoro resta qui. */
function writeProtoBackup(model) {
  try {
    localStorage.setItem(PROTO_BACKUP_KEY, JSON.stringify({ model, savedAt: Date.now() }));
  } catch {
    /* spazio pieno o localStorage bloccato: si continua comunque */
  }
}

function protoClock(at) {
  return new Date(at || Date.now()).toLocaleTimeString("it-IT", { hour: "2-digit", minute: "2-digit" });
}

function paintProtoSaveStatus(text) {
  const el = $("#protoSaved");
  if (el) el.textContent = text;
}

/* Salvataggio vero e proprio, usato dal pulsante e da ogni modifica. */
async function saveProtoNow(model, { announce = false } = {}) {
  if (!model) return false;
  clearTimeout(protoSaveTimer);
  protoSaveTimer = 0;
  protoModelCache = model;
  const payload = { ...model, savedAt: Date.now() };
  writeProtoBackup(payload);
  if (state.project == null) {
    /* il documento del team non è ancora arrivato: scriverlo ora
       cancellerebbe il lavoro degli altri */
    paintProtoSaveStatus("Copia locale salvata, attendo i dati del team…");
    if (announce) toast("Salvato sul dispositivo: in attesa dei dati del team", "warn");
    return false;
  }
  paintProtoSaveStatus("Salvataggio…");
  try {
    await Store.saveProject({ prototype: payload }, { silent: true });
    protoDirty = false;
    paintProtoSaveStatus(`Salvato alle ${protoClock(payload.savedAt)}`);
    if (announce) toast("Prototipo salvato", "ok");
    return true;
  } catch (err) {
    paintProtoSaveStatus("Non salvato: resta la copia locale");
    toast(`Salvataggio non riuscito: ${esc(err.message)}`, "err");
    return false;
  }
}

/* Scarica la scheda del prototipo: modello 3D, distinta base e costi. */
function exportPrototype(kind) {
  const canvas = $("#protoCanvas");
  const model = proto3d ? proto3d.getModel() : protoModelCache;
  if (!canvas || !model) return toast("Prima apri il prototipo.", "warn");
  try {
    const { blob, filename } = buildPrototypeExport(canvas, model, kind);
    downloadBlob(blob, filename);
    toast(kind === "pdf" ? "PDF scaricato" : "PNG scaricato", "ok");
  } catch (err) {
    toast(`Esportazione non riuscita: ${esc(err.message)}`, "err");
  }
}

/* Il prototipo cambia pezzo per pezzo: copia locale subito, scrittura poco
   dopo, senza sporcare il registro a ogni trascinamento. */
function scheduleProtoSave(model) {
  protoModelCache = model;
  protoDirty = true;
  writeProtoBackup({ ...model, savedAt: Date.now() });
  clearTimeout(protoSaveTimer);
  protoSaveTimer = setTimeout(() => {
    protoSaveTimer = 0;
    saveProtoNow(protoModelCache);
  }, 350);
}

/* Prima di chiudere o ricaricare non si aspetta il timer. */
function flushProtoSave() {
  if (!protoSaveTimer || !protoModelCache || state.project == null) return;
  clearTimeout(protoSaveTimer);
  protoSaveTimer = 0;
  Store.saveProject({ prototype: { ...protoModelCache, savedAt: Date.now() } }, { silent: true }).catch(() => {});
}

window.addEventListener("pagehide", flushProtoSave);
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") flushProtoSave();
});

function bindPrototipo() {
  const canvas = $("#protoCanvas");
  if (!canvas || !canvas.getContext) return;

  const storedProto = state.project?.prototype || null;
  const backup = readProtoBackup();
  const storedAt = Number(storedProto?.savedAt) || 0;
  const backupAt = Number(backup?.savedAt) || 0;
  const recovered = Boolean(backup) && backupAt > storedAt + 1500 && (!protoModelCache || protoDirty);
  const startModel = protoDirty && protoModelCache
    ? protoModelCache
    : recovered
      ? backup.model
      : (storedProto || protoModelCache);

  proto3d = createProto3D(canvas, {
    model: startModel,
    view: protoViewCache,
    selected: protoSelectedCache,
    onDragging(on) {
      protoDragging = on;
      if (!on && pendingRender) {
        pendingRender = false;
        setTimeout(() => render({ force: true }), 0);
      }
    },
    onModelChange(model) {
      paintProtoPanels(model);
      scheduleProtoSave(model);
    },
    onArm(armedId) {
      paintProtoArmed(armedId);
    }
  });

  protoModelCache = proto3d.getModel();
  paintProtoArmed("");

  /* se il documento condiviso è più vecchio della copia locale (per esempio
     una scrittura non era ancora partita), si riparte dalla copia e la si
     riallinea subito */
  if (recovered) {
    paintProtoSaveStatus("Recuperata la copia locale…");
    saveProtoNow(proto3d.getModel());
  } else {
    paintProtoSaveStatus(storedProto ? (storedAt ? `Salvato alle ${protoClock(storedAt)}` : "Salvato") : "");
  }

  viewRoot.querySelectorAll("[data-proto-action]").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const action = btn.dataset.protoAction;
      if (action === "save") saveProtoNow(proto3d ? proto3d.getModel() : protoModelCache, { announce: true });
      else if (action === "png") exportPrototype("png");
      else if (action === "pdf") exportPrototype("pdf");
      else if (action === "reset") proto3d?.resetView();
      else if (action === "bom") {
        const ok = await confirmDialog({
          title: "Caricare la distinta economica?",
          message: "I componenti sulla pettorina vengono sostituiti con la lista confermata: 13 voci, 20 pezzi, 86 € con spedizione e dazi.",
          confirmLabel: "Carica"
        });
        if (ok && proto3d) {
          proto3d.setModel(applyCheapBom(proto3d.getModel()));
          toast("Distinta economica caricata", "ok");
        }
      }
      else if (action === "zoom-in") proto3d?.zoomBy(1.15);
      else if (action === "zoom-out") proto3d?.zoomBy(0.87);
      else if (action === "clear") {
        const ok = await confirmDialog({
          title: "Svuotare il prototipo?",
          message: "Tutti i componenti posizionati vengono tolti dal guscio. La distinta base riparte da zero.",
          confirmLabel: "Svuota"
        });
        if (ok) proto3d?.clear();
      }
    });
  });

  $("#protoLock")?.addEventListener("change", (event) => {
    proto3d?.setLocked(event.target.checked);
  });

  viewRoot.querySelectorAll("[data-proto-add]").forEach((btn) => {
    btn.addEventListener("click", () => proto3d?.arm(btn.dataset.protoAdd));
  });

  /* ricerca e categoria lavorano insieme, senza ridisegnare la vista
     (così il campo di ricerca non perde il fuoco a ogni lettera) */
  const searchField = $("#protoSearch");
  const catalogItems = Array.from(viewRoot.querySelectorAll(".proto-item"));
  const applyCatalogFilters = () => {
    const cat = filters.protoCat || "all";
    const query = catalogKey(searchField ? searchField.value.trim() : "");
    let shown = 0;
    catalogItems.forEach((item) => {
      const okCat = cat === "all" || item.dataset.cat === cat;
      const okText = !query || (item.dataset.search || "").includes(query);
      item.hidden = !(okCat && okText);
      if (!item.hidden) shown++;
    });
    viewRoot.querySelectorAll("[data-proto-cat]").forEach((b) => {
      b.classList.toggle("is-active", b.dataset.protoCat === cat);
    });
    const empty = $("#protoSearchEmpty");
    if (empty) empty.hidden = shown > 0 || (cat === "all" && !query);
  };

  searchField?.addEventListener("input", () => {
    filters.protoSearch = searchField.value;
    applyCatalogFilters();
  });

  viewRoot.querySelectorAll("[data-proto-cat]").forEach((btn) => {
    btn.addEventListener("click", () => {
      filters.protoCat = btn.dataset.protoCat || "all";
      applyCatalogFilters();
    });
  });

  applyCatalogFilters();

  $("#fitForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!proto3d) return;
    proto3d.setModel({
      ...proto3d.getModel(),
      fit: {
        chest: Number($("#protoChest")?.value),
        height: Number($("#protoHeight")?.value),
        depth: Number($("#protoDepth")?.value)
      }
    });
    toast("Misure della pettorina applicate", "ok");
  });

  viewRoot.querySelectorAll('input[name="fabric"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      if (!proto3d || !radio.checked) return;
      viewRoot.querySelectorAll("#protoFabrics .fabric").forEach((el) => {
        const input = el.querySelector("input");
        el.classList.toggle("is-active", Boolean(input && input.checked));
      });
      proto3d.setModel({ ...proto3d.getModel(), fabric: radio.value });
    });
  });

  /* posizione e batteria si applicano appena le scegli: niente pulsante */
  $("#protoAnchor")?.addEventListener("change", (e) => {
    if (!proto3d) return;
    const model = proto3d.getModel();
    proto3d.setModel({ ...model, computer: { ...model.computer, anchor: e.target.value } });
  });

  $("#protoBattery")?.addEventListener("change", (e) => {
    if (!proto3d) return;
    proto3d.setModel({ ...proto3d.getModel(), battery: e.target.value });
  });

  $("#computerForm")?.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!proto3d) return;
    proto3d.setModel({
      ...proto3d.getModel(),
      computer: {
        anchor: $("#protoAnchor")?.value,
        w: Number($("#protoCaseW")?.value),
        h: Number($("#protoCaseH")?.value),
        d: Number($("#protoCaseD")?.value)
      },
      battery: $("#protoBattery")?.value
    });
    toast("Guscio e batteria applicati", "ok");
  });

  viewRoot.querySelectorAll("[data-proto-case]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const preset = CASE_SIZES.find((c) => c.id === btn.dataset.protoCase);
      if (!preset || !proto3d) return;
      const model = proto3d.getModel();
      if ($("#protoCaseW")) $("#protoCaseW").value = preset.w;
      if ($("#protoCaseH")) $("#protoCaseH").value = preset.h;
      if ($("#protoCaseD")) $("#protoCaseD").value = preset.d;
      proto3d.setModel({
        ...model,
        computer: { ...model.computer, w: preset.w, h: preset.h, d: preset.d }
      });
    });
  });

  const side = $("#protoSide");
  side?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-proto-remove]");
    if (btn) proto3d?.remove(btn.dataset.protoRemove);
  });
  side?.addEventListener("change", (e) => {
    if (e.target.id !== "protoUnits") return;
    const units = Math.max(1, Math.min(500, Math.round(Number(e.target.value) || 1)));
    if (proto3d) proto3d.setModel({ ...proto3d.getModel(), units });
  });

  /* materiali e minuteria: solo quantità, vanno nella distinta base */
  $("#protoCatalog")?.addEventListener("change", (e) => {
    const id = e.target.dataset.protoBulk;
    if (!id || !proto3d) return;
    const qty = Math.max(0, Math.min(99, Math.round(Number(e.target.value) || 0)));
    e.target.value = qty;
    const model = proto3d.getModel();
    proto3d.setModel({ ...model, bulk: { ...model.bulk, [id]: qty } });
  });
}

function bindSetup() {
  $("#cfEndpoint")?.addEventListener("change", () => {});
}

/* ------------------------------------------------------------------ azioni globali */
document.addEventListener("click", async (e) => {
  const copyBtn = e.target.closest("[data-copy]");
  if (copyBtn) {
    try {
      await navigator.clipboard.writeText(copyBtn.dataset.copy);
      toast("Copiato negli appunti", "ok");
    } catch {
      toast("Copia non riuscita: seleziona il testo manualmente.", "warn");
    }
    return;
  }

  const el = e.target.closest("[data-action]");
  if (!el) return;
  const action = el.dataset.action;

  try {
    switch (action) {
      case "go":
        closeMobileNav();
        go(el.dataset.view);
        break;

      case "go-team":
        go("team");
        break;

      case "logout":
        closeMobileNav();
        await Store.signOut();
        authEl.dataset.rendered = "";
        render({ force: true });
        break;

      case "new-task":
        openTaskModal(null, el.dataset.status);
        break;

      case "task-open":
        if (el.classList.contains("is-dragging")) return;
        openTaskModal(el.dataset.id);
        break;

      case "toggle-task":
        await Store.toggleTaskDone(el.dataset.id);
        break;

      case "new-reminder":
        openReminderModal(null);
        break;

      case "edit-reminder":
        openReminderModal(el.dataset.id);
        break;

      case "toggle-reminder":
        await Store.toggleReminder(el.dataset.id);
        break;

      case "delete-reminder": {
        const r = state.reminders.find((x) => x.id === el.dataset.id);
        const ok = await confirmDialog({
          title: "Eliminare la scadenza?",
          message: `“${esc(r?.title || "")}” verrà rimossa per tutto il team.`,
          confirmLabel: "Elimina"
        });
        if (ok) {
          await Store.deleteReminder(el.dataset.id);
          toast("Scadenza eliminata", "ok");
        }
        break;
      }

      case "doc-download":
        await downloadDocument(el.dataset.id);
        break;

      case "doc-open": {
        const link = state.documents.find((x) => x.id === el.dataset.id);
        if (link?.url) {
          window.open(link.url, "_blank", "noopener");
          if (state.mode === "firebase") Store.logActivity("file", "ha aperto un materiale", link.name);
        }
        break;
      }

      case "new-link":
        openLinkModal();
        break;

      case "save-drive-folder": {
        const url = ($("#driveFolder")?.value || "").trim();
        if (!folderIdFromUrl(url)) {
          toast("Link non valido: incolla l'indirizzo di una cartella Drive (…/folders/…).", "warn", 6000);
          break;
        }
        await Store.saveProject({ driveFolderUrl: url });
        toast("Cartella Drive salvata", "ok");
        render({ force: true });
        break;
      }

      case "choose-drive-folder":
        try {
          if (!driveConfigured()) {
            toast("Manca il Client ID Google Drive: vedi Setup.", "warn", 6000);
            break;
          }
          if (!driveIsConnected()) await driveConnect();
          openDriveFolderPicker();
        } catch (err) {
          toast(esc(err.message), "err", 8000);
        }
        break;

      case "open-drive-folder": {
        const url = state.project?.driveFolderUrl || "";
        if (!folderIdFromUrl(url)) {
          toast("Nessuna cartella impostata: usa “Scegli la cartella da Drive”.", "warn", 5000);
          break;
        }
        window.open(url, "_blank", "noopener");
        break;
      }

      case "connect-drive":
        try {
          await driveConnect();
          toast("Google Drive collegato: ora puoi caricare i file", "ok");
        } catch (err) {
          toast(esc(err.message), "err", 7000);
        }
        break;

      case "doc-delete": {
        const d = state.documents.find((x) => x.id === el.dataset.id);
        const ok = await confirmDialog({
          title: "Eliminare il file?",
          message: `“${esc(d?.name || "")}” verrà rimosso dall'archivio condiviso.`,
          confirmLabel: "Elimina"
        });
        if (ok) {
          await Store.deleteDocument(d);
          toast("File eliminato", "ok");
        }
        break;
      }

      case "add-member":
        if (!canInviteMembers(state)) {
          toast("Gli inviti li gestisce il team leader: chiedi a lui di autorizzarti.", "warn", 6000);
          break;
        }
        if (state.mode === "firebase") openInviteModal();
        else openMemberModal();
        break;

      case "copy-invite": {
        const inv = (state.invites || []).find((x) => x.id === el.dataset.id);
        if (!inv) break;
        try {
          await navigator.clipboard.writeText(inviteMessage(inv));
          toast("Messaggio di invito copiato: incollalo su WhatsApp o via email", "ok", 5000);
        } catch {
          toast("Copia non riuscita: apri il messaggio e copialo a mano.", "warn");
        }
        break;
      }

      case "delete-invite": {
        const inv = (state.invites || []).find((x) => x.id === el.dataset.id);
        const ok = await confirmDialog({
          title: "Eliminare l'invito?",
          message: `“${esc(inv?.email || "")}” non potrà più registrarsi come invitato (potrà comunque creare un account).`,
          confirmLabel: "Elimina invito"
        });
        if (ok) {
          await Store.deleteInvite(el.dataset.id);
          toast("Invito eliminato", "ok");
        }
        break;
      }

      case "save-fb-config":
        await saveFbConfig();
        break;

      case "clear-fb-config": {
        const ok = await confirmDialog({
          title: "Rimuovere la configurazione?",
          message: "La piattaforma tornerà in modalità locale e i dati Firebase non saranno più visibili da qui.",
          confirmLabel: "Rimuovi"
        });
        if (ok) await Store.clearFirebaseConfig();
        break;
      }

      case "reset-local": {
        const ok = await confirmDialog({
          title: "Azzerare tutti i dati locali?",
          message: "Attività, scadenze, file e registro salvati su questo dispositivo verranno cancellati definitivamente.",
          confirmLabel: "Azzera tutto"
        });
        if (ok) await Store.resetLocal();
        break;
      }
    }
  } catch (err) {
    console.error(err);
    toast(esc(err.message || "Operazione non riuscita"), "err", 5200);
  }
});

/* ------------------------------------------------------------------ modali */
function openTaskModal(id, presetStatus = "idee") {
  const task = id ? state.tasks.find((t) => t.id === id) : null;
  const t = task || { title: "", description: "", status: presetStatus, priority: "media", assignee: "", dueDate: "" };

  openModal({
    title: task ? "Modifica attività" : "Nuova attività",
    body: `
      <form id="taskForm" class="form-grid">
        <div class="field span-2">
          <label class="field__label" for="tTitle">Titolo</label>
          <input class="input" id="tTitle" name="title" value="${esc(t.title)}" placeholder="Es. Preparare il pitch per i giudici" required>
        </div>
        <div class="field span-2">
          <label class="field__label" for="tDesc">Descrizione</label>
          <textarea class="textarea" id="tDesc" name="description" rows="3" placeholder="Cosa va fatto, con quali criteri di qualità">${esc(t.description || "")}</textarea>
        </div>
        <div class="field">
          <label class="field__label" for="tStatus">Stato</label>
          <select class="select" id="tStatus" name="status">
            ${STATUSES.map((s) => `<option value="${s.id}" ${t.status === s.id ? "selected" : ""}>${s.label}</option>`).join("")}
          </select>
        </div>
        <div class="field">
          <label class="field__label" for="tPriority">Priorità</label>
          <select class="select" id="tPriority" name="priority">
            ${PRIORITIES.map((p) => `<option value="${p.id}" ${t.priority === p.id ? "selected" : ""}>${p.label}</option>`).join("")}
          </select>
        </div>
        <div class="field">
          <label class="field__label" for="tAssignee">Assegnata a</label>
          <select class="select" id="tAssignee" name="assignee">
            <option value="">Non assegnata</option>
            ${(state.members || []).map((m) => `<option value="${esc(m.uid)}" ${t.assignee === m.uid ? "selected" : ""}>${esc(m.name)}</option>`).join("")}
          </select>
        </div>
        <div class="field">
          <label class="field__label" for="tDue">Scadenza</label>
          <input class="input" type="date" id="tDue" name="dueDate" value="${esc(t.dueDate || "")}">
        </div>
      </form>`,
    footer: `
      ${task ? `<button class="btn btn--danger" type="button" data-role="delete">${ICONS.trash} Elimina</button>` : ""}
      <span style="flex:1"></span>
      <button class="btn btn--ghost" type="button" data-close>Annulla</button>
      <button class="btn btn--primary" type="button" data-role="save">${task ? "Salva" : "Crea attività"}</button>`,
    onMount(panel) {
      const form = panel.querySelector("#taskForm");
      panel.querySelector('[data-role="save"]').addEventListener("click", async () => {
        const data = new FormData(form);
        try {
          await Store.saveTask({
            id: task?.id,
            title: data.get("title"),
            description: data.get("description"),
            status: data.get("status"),
            priority: data.get("priority"),
            assignee: data.get("assignee"),
            dueDate: data.get("dueDate"),
            order: task?.order ?? Date.now() % 100000
          });
          closeModal();
          toast(task ? "Attività aggiornata" : "Attività creata", "ok");
        } catch (err) {
          toast(esc(err.message), "err");
        }
      });
      panel.querySelector('[data-role="delete"]')?.addEventListener("click", async () => {
        const ok = await confirmDialog({
          title: "Eliminare l'attività?",
          message: `“${esc(task.title)}” verrà rimossa dalla board.`,
          confirmLabel: "Elimina"
        });
        if (ok) {
          await Store.deleteTask(task.id);
          toast("Attività eliminata", "ok");
        }
      });
    }
  });
}

function openReminderModal(id) {
  const r = id ? state.reminders.find((x) => x.id === id) : null;
  const d = r || { title: "", note: "", date: todayISO(), kind: "scadenza" };

  openModal({
    title: r ? "Modifica promemoria" : "Nuovo promemoria",
    body: `
      <form id="remForm" class="form-grid">
        <div class="field span-2">
          <label class="field__label" for="rTitle">Cosa c'è da fare</label>
          <input class="input" id="rTitle" name="title" value="${esc(d.title)}" placeholder="Es. Consegna della bozza del concept" required>
        </div>
        <div class="field">
          <label class="field__label" for="rDate">Data</label>
          <input class="input" type="date" id="rDate" name="date" value="${esc(d.date || "")}">
        </div>
        <div class="field">
          <label class="field__label" for="rKind">Tipo</label>
          <select class="select" id="rKind" name="kind">
            ${["scadenza", "consegna", "riunione", "altro"]
              .map((k) => `<option value="${k}" ${d.kind === k ? "selected" : ""}>${k.charAt(0).toUpperCase() + k.slice(1)}</option>`)
              .join("")}
          </select>
        </div>
        <div class="field span-2">
          <label class="field__label" for="rNote">Note</label>
          <textarea class="textarea" id="rNote" name="note" rows="3" placeholder="Dettagli utili per il team">${esc(d.note || "")}</textarea>
        </div>
      </form>`,
    footer: `
      <button class="btn btn--ghost" type="button" data-close>Annulla</button>
      <button class="btn btn--primary" type="button" data-role="save">${r ? "Salva" : "Aggiungi"}</button>`,
    onMount(panel) {
      const form = panel.querySelector("#remForm");
      panel.querySelector('[data-role="save"]').addEventListener("click", async () => {
        const data = new FormData(form);
        try {
          await Store.saveReminder({
            id: r?.id,
            title: data.get("title"),
            note: data.get("note"),
            date: data.get("date"),
            kind: data.get("kind"),
            done: r?.done || false
          });
          closeModal();
          toast(r ? "Promemoria aggiornato" : "Promemoria aggiunto", "ok");
        } catch (err) {
          toast(esc(err.message), "err");
        }
      });
    }
  });
}

function inviteMessage(inv) {
  const url = `${location.origin}${location.pathname}`;
  return (
    `Ciao ${inv.name}, ti ho aggiunto al team del progetto su SFT Operative Platform.\n\n` +
    `1) Apri ${url}\n` +
    `2) Premi “Crea account”\n` +
    `3) Registrati con questa email: ${inv.email}\n` +
    `4) Scegli la tua password (almeno 6 caratteri)\n\n` +
    `Ruolo nel team: ${inv.role || "Membro del team"}.\n` +
    `Se dimentichi la password usa “Password dimenticata?” nella schermata di accesso.`
  );
}

function openInviteModal() {
  openModal({
    title: "Invita un compagno",
    body: `
      <form id="inviteForm" class="form-grid">
        <div class="field span-2">
          <label class="field__label" for="iName">Nome e cognome</label>
          <input class="input" id="iName" name="name" placeholder="Es. Giulia Rossi" required>
        </div>
        <div class="field span-2">
          <label class="field__label" for="iEmail">Email</label>
          <input class="input" type="email" id="iEmail" name="email" placeholder="giulia.rossi@scuola.it" required>
          <span class="field__hint">Con questa email entrerà al primo accesso, scegliendo la propria password.</span>
        </div>
        <div class="field span-2">
          <label class="field__label" for="iRole">Ruolo nel team</label>
          <select class="select" id="iRole" name="role">
            ${ROLES.map((r) => `<option value="${esc(r)}">${esc(r)}</option>`).join("")}
          </select>
        </div>
        <p class="muted small span-2">Nessuna password viene creata adesso: il compagno la imposta lui al primo accesso. Dopo aver salvato, usa <b>Copia invito</b> e mandagli il messaggio.</p>
      </form>`,
    footer: `
      <button class="btn btn--ghost" type="button" data-close>Annulla</button>
      <button class="btn btn--primary" type="button" data-role="save">Crea invito</button>`,
    onMount(panel) {
      const form = panel.querySelector("#inviteForm");
      panel.querySelector('[data-role="save"]').addEventListener("click", async () => {
        const data = new FormData(form);
        try {
          await Store.addInvite({
            name: data.get("name"),
            email: data.get("email"),
            role: data.get("role")
          });
          closeModal();
          toast("Invito creato: copia il messaggio e mandalo al compagno", "ok", 5000);
        } catch (err) {
          toast(esc(err.message), "err");
        }
      });
    }
  });
}

function openLinkModal() {
  openModal({
    title: "Aggiungi un materiale da link",
    body: `
      <form id="linkForm" class="form-grid">
        <div class="field span-2">
          <label class="field__label" for="lUrl">Link del materiale</label>
          <input class="input" type="url" id="lUrl" name="url" placeholder="https://drive.google.com/file/d/…" required>
          <span class="field__hint">Google Drive, YouTube, Figma, Canva, GitHub… Condividi il file con “chiunque abbia il link”.</span>
        </div>
        <div class="field span-2">
          <label class="field__label" for="lName">Nome del materiale</label>
          <input class="input" id="lName" name="name" placeholder="Es. Concept v2 — PDF">
        </div>
        <div class="field span-2">
          <label class="field__label" for="lCat">Categoria</label>
          <select class="select" id="lCat" name="category">
            ${DOC_CATEGORIES.map((c) => `<option value="${c.id}">${c.label}</option>`).join("")}
          </select>
        </div>
        <div class="field span-2">
          <label class="field__label" for="lDesc">Descrizione</label>
          <textarea class="textarea" id="lDesc" name="description" rows="2" placeholder="A cosa serve, cosa contiene"></textarea>
        </div>
      </form>`,
    footer: `
      <button class="btn btn--ghost" type="button" data-close>Annulla</button>
      <button class="btn btn--primary" type="button" data-role="save">Aggiungi all'archivio</button>`,
    onMount(panel) {
      const form = panel.querySelector("#linkForm");
      panel.querySelector('[data-role="save"]').addEventListener("click", async () => {
        const data = new FormData(form);
        try {
          await Store.saveDocumentLink({
            url: data.get("url"),
            name: data.get("name"),
            category: data.get("category"),
            description: data.get("description")
          });
          closeModal();
          toast("Materiale aggiunto all'archivio", "ok");
        } catch (err) {
          toast(esc(err.message), "err");
        }
      });
    }
  });
}

function openMemberModal() {
  openModal({
    title: "Aggiungi un compagno",
    body: `
      <form id="memberForm" class="form-grid">
        <div class="field span-2">
          <label class="field__label" for="mName">Nome e cognome</label>
          <input class="input" id="mName" name="name" placeholder="Es. Giulia Rossi" required>
        </div>
        <div class="field span-2">
          <label class="field__label" for="mRole">Ruolo nel team</label>
          <select class="select" id="mRole" name="role">
            ${ROLES.map((r) => `<option value="${esc(r)}">${esc(r)}</option>`).join("")}
          </select>
        </div>
        <p class="muted small span-2">In modalità locale i compagni non hanno una password: servono per assegnare attività e registrare i contributi. Con Firebase ognuno accede con il proprio account.</p>
      </form>`,
    footer: `
      <button class="btn btn--ghost" type="button" data-close>Annulla</button>
      <button class="btn btn--primary" type="button" data-role="save">Aggiungi al team</button>`,
    onMount(panel) {
      const form = panel.querySelector("#memberForm");
      panel.querySelector('[data-role="save"]').addEventListener("click", async () => {
        const data = new FormData(form);
        try {
          await Store.addMember(data.get("name"), data.get("role"));
          closeModal();
          toast("Compagno aggiunto al team", "ok");
        } catch (err) {
          toast(esc(err.message), "err");
        }
      });
    }
  });
}

async function downloadDocument(id) {
  const docItem = state.documents.find((d) => d.id === id);
  if (!docItem) return;
  const url = await Store.documentUrl(docItem);
  if (!url) return toast("File non disponibile: potrebbe essere stato rimosso.", "warn");
  const a = document.createElement("a");
  a.href = url;
  a.download = docItem.name || "file";
  a.target = "_blank";
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  if (state.mode === "firebase") {
    Store.logActivity("file", "ha aperto un file", docItem.name);
  }
}

/* ------------------------------------------------------------------ setup */
function parseFbConfig(text) {
  const out = {};
  const clean = String(text).replace(/^\s*(const|var|let)\s+firebaseConfig\s*=/, "").replace(/;\s*$/, "");
  try {
    const json = JSON.parse(clean);
    return { ...json };
  } catch {}
  const re = /["']?([A-Za-z0-9_]+)["']?\s*:\s*["']([^"']+)["']/g;
  let m;
  while ((m = re.exec(clean))) out[m[1]] = m[2];
  return out;
}

async function saveFbConfig() {
  const text = $("#fbConfigInput")?.value || "";
  const endpoint = ($("#cfEndpoint")?.value || "").trim();
  const cfg = parseFbConfig(text);

  if (text.trim() && (!cfg.apiKey || !cfg.projectId)) {
    toast("Configurazione non valida: mancano apiKey o projectId.", "err", 5000);
    return;
  }
  if (cfg.apiKey) await Store.saveFirebaseConfig(cfg);
  if (endpoint) await Store.saveCloudflareConfig({ uploadEndpoint: endpoint });
  else await Store.saveCloudflareConfig({ uploadEndpoint: "" });

  toast("Configurazione salvata. Ricarico la piattaforma…", "ok");
  setTimeout(() => location.reload(), 900);
}

/* ------------------------------------------------------------------ utility */
function setMobileNav(open) {
  $("#sidebar")?.classList.toggle("is-open", open);
  document.body.classList.toggle("nav-open", open);
  $("#menuBtn")?.setAttribute("aria-expanded", String(open));
}
function closeMobileNav() {
  setMobileNav(false);
}

$("#menuBtn")?.addEventListener("click", () => setMobileNav(!document.body.classList.contains("nav-open")));
$("#scrim")?.addEventListener("click", closeMobileNav);
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && document.body.classList.contains("nav-open")) {
    closeMobileNav();
    $("#menuBtn")?.focus();
  }
  /* le schede della board si aprono anche da tastiera */
  if ((e.key === "Enter" || e.key === " ") && e.target.matches?.(".task[data-action]")) {
    e.preventDefault();
    e.target.click();
  }
});

/* navigazione della sidebar */
document.querySelectorAll(".nav__item").forEach((btn) => {
  btn.addEventListener("click", () => {
    closeMobileNav();
    go(btn.dataset.view);
  });
});

document.addEventListener("focusout", () => {
  if (pendingRender) setTimeout(() => render({ force: true }), 0);
});

/* Registra quello che si sta scrivendo, così sopravvive a un nuovo render. */
document.addEventListener(
  "input",
  (e) => {
    const el = e.target;
    if (!el || !el.id || !viewRoot.contains(el)) return;
    draftFields.set(el.id, el.type === "checkbox" ? el.checked : el.value);
  },
  true
);

document.addEventListener(
  "change",
  (e) => {
    const el = e.target;
    if (!el || !el.id || !viewRoot.contains(el)) return;
    draftFields.set(el.id, el.type === "checkbox" ? el.checked : el.value);
  },
  true
);

/* Il team leader concede o toglie il permesso di invitare. */
document.addEventListener("change", async (e) => {
  const box = e.target?.closest?.("[data-can-invite]");
  if (!box) return;
  try {
    await Store.setCanInvite(box.dataset.canInvite, box.checked);
    toast(box.checked ? "Ora può invitare nuovi compagni" : "Permesso di invito rimosso", "ok", 3500);
  } catch (err) {
    toast(esc(err.message), "err", 6000);
  }
  render({ force: true });
});

/* ------------------------------------------------------------------ tema */
const LS_THEME = "sft.theme.v1";
const darkQuery = window.matchMedia ? window.matchMedia("(prefers-color-scheme: dark)") : null;

function themePreference() {
  try {
    return localStorage.getItem(LS_THEME) || "auto";
  } catch (_) {
    return "auto";
  }
}

function applyTheme(pref = themePreference()) {
  const resolved = pref === "auto" ? (darkQuery?.matches ? "dark" : "light") : pref;
  document.documentElement.dataset.theme = resolved;
  document.querySelectorAll("[data-theme-set]").forEach((btn) => {
    const on = btn.dataset.themeSet === pref;
    btn.classList.toggle("is-active", on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
  });
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = resolved === "dark" ? "#000000" : "#ffffff";
}

function setTheme(pref) {
  try {
    localStorage.setItem(LS_THEME, pref);
  } catch (_) {
    /* storage non disponibile: il tema vale per questa sessione */
  }
  applyTheme(pref);
  const label = pref === "auto" ? "Tema automatico (come il sistema)" : pref === "dark" ? "Tema scuro attivo" : "Tema chiaro attivo";
  toast(label, "ok", 2000);
}

document.querySelectorAll("[data-theme-set]").forEach((btn) => {
  btn.addEventListener("click", () => setTheme(btn.dataset.themeSet));
});

if (darkQuery) {
  const onSystemChange = () => {
    if (themePreference() === "auto") applyTheme("auto");
  };
  if (darkQuery.addEventListener) darkQuery.addEventListener("change", onSystemChange);
  else if (darkQuery.addListener) darkQuery.addListener(onSystemChange);
}

applyTheme();

/* ------------------------------------------------------------------ start */
onChange(() => render());

async function boot() {
  if (location.protocol === "file:") {
    bootEl.innerHTML = `<div class="boot__mark">SFT</div>
      <p class="boot__text">
        Per avviare la piattaforma serve un piccolo server locale.<br>
        Apri il Terminale nella cartella del progetto e lancia:<br><br>
        <span class="mono">python3 -m http.server 5173</span><br><br>
        poi visita <span class="mono">http://localhost:5173</span>
      </p>`;
    return;
  }

  try {
    await Store.init();
  } catch (err) {
    console.error(err);
    bootEl.innerHTML = `<div class="boot__mark">!</div><p class="boot__text">Errore di avvio: ${esc(err.message)}</p>`;
    return;
  }

  currentView = readHash();
  Store.setCurrentView(currentView);
  render({ force: true });
  if (state.user) Store.setView(currentView);

  if (state.warning) toast(esc(state.warning), "warn", 6000);
  if (state.error) toast(esc(state.error), "err", 8000);
}

mountSteve();
boot();
