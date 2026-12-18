/* ==========================================================================
   STEVE — assistente AI della piattaforma
   --------------------------------------------------------------------------
   Pannello di chat disponibile in ogni sezione. Funziona in due modi:
   • con una chiave Google Gemini (Impostazioni di Steve): risponde con un
     modello vero e può proporre modifiche alle slide della presentazione;
   • senza chiave (modalità locale): risponde con i dati del sito e spiega
     come usarlo, senza chiamare nessun servizio esterno.

   Steve non salva niente da solo: quando propone una modifica compare il
   pulsante "Applica" e decide l'utente.
   ========================================================================== */

import { state, Store } from "./store.js";
import { esc, toast } from "./ui.js";
import { buildSlides, DECK_EDITABLE } from "./deck.js";
import { VIEWS } from "./views.js";
import { normalizeModel, costOf, money } from "./proto3d.js";

const LS_CFG = "sft.steve.cfg.v1";
const LS_CHAT = "sft.steve.chat.v1";
const DEFAULT_MODEL = "gemini-2.5-flash";
const MAX_HISTORY = 24;

/* ------------------------------------------------------------------ config */
function loadCfg() {
  try {
    const parsed = JSON.parse(localStorage.getItem(LS_CFG) || "{}") || {};
    return { key: String(parsed.key || ""), model: String(parsed.model || DEFAULT_MODEL) };
  } catch {
    return { key: "", model: DEFAULT_MODEL };
  }
}

function saveCfg() {
  try {
    localStorage.setItem(LS_CFG, JSON.stringify(cfg));
  } catch {
    /* storage pieno o bloccato: la chiave vale per questa sessione */
  }
}

function loadChat() {
  try {
    const parsed = JSON.parse(localStorage.getItem(LS_CHAT) || "[]");
    return Array.isArray(parsed) ? parsed.slice(-MAX_HISTORY) : [];
  } catch {
    return [];
  }
}

function saveChat() {
  try {
    localStorage.setItem(LS_CHAT, JSON.stringify(messages.slice(-MAX_HISTORY)));
  } catch {
    /* niente storage: la chat resta in memoria */
  }
}

let cfg = loadCfg();
let messages = loadChat();
let mounted = false;
let busy = false;

/* ------------------------------------------------------------------ stato */
const el = {};

function renderHeaderStatus() {
  if (!el.status) return;
  el.status.textContent = cfg.key ? `AI collegata · ${cfg.model}` : "Modalità locale · senza chiave AI";
}

function scrollMsgs() {
  if (el.msgs) el.msgs.scrollTop = el.msgs.scrollHeight;
}

/* ------------------------------------------------------------- prompt sito */
function siteContext() {
  const p = state.project || {};
  const target = p.targetProfile || {};
  const model = normalizeModel(p.prototype);
  const cost = costOf(model);
  const slides = buildSlides(state);
  const members = (state.members || []).filter((m) => m && m.name);
  const tasks = (state.tasks || []).filter(Boolean);
  const byStatus = tasks.reduce((acc, t) => {
    acc[t.status || "?"] = (acc[t.status || "?"] || 0) + 1;
    return acc;
  }, {});
  const deliverables = (p.deliverables || []).filter(Boolean);
  const doneDel = deliverables.filter((d) => d.done).length;
  const reminders = (state.reminders || []).filter((r) => r && !r.done);

  const lines = [
    `Data di oggi: ${new Date().toLocaleDateString("it-IT", { day: "2-digit", month: "long", year: "numeric" })}`,
    `Progetto: ${p.name || "—"}`,
    `Pitch: ${p.pitch || "—"}`,
    `Problema: ${p.problem || "—"}`,
    `Soluzione: ${p.solution || "—"}`,
    `Tecnologia: ${p.technology || "—"}`,
    `Impatto: ${p.impact || "—"}`,
    `Scadenza: ${p.deadline || "non impostata"}`,
    `Team: ${p.teamName || "—"} · membri: ${members.map((m) => `${m.name} (${m.role || "membro"})`).join(", ") || "nessuno"}`,
    `Target: ${target.segment || "—"}; età ${target.ageRange || "—"}; bisogno: ${target.need || "—"}; barriera: ${target.barrier || "—"}`,
    `Prototipo: ${cost.count} componenti montati, stima ${money(cost.total)} per ${model.units} pettorina/e (${money(cost.unit)} l'una)`,
    `Attività: ${tasks.length} in totale (${Object.entries(byStatus).map(([k, v]) => `${k}: ${v}`).join(", ") || "nessuna"})`,
    `Materiali pronti: ${doneDel}/${deliverables.length}`,
    `Scadenze aperte: ${reminders.map((r) => `${r.date || "?"} ${r.title}`).join("; ") || "nessuna"}`,
    `Sezioni del sito: ${Object.entries(VIEWS).map(([k, v]) => `${k}=${v.title}`).join(", ")}`,
    `Slide della presentazione (id · titolo): ${slides.map((s) => `${s.id} · ${s.title}`).join(" | ")}`
  ];
  return lines.join("\n");
}

const SYSTEM_PROMPT = `Sei Steve, l'assistente AI della piattaforma "SFT Operative Platform", il gestionale del team che partecipa a Samsung Solve for Tomorrow con una pettorina smart per il nuoto.
Rispondi in italiano, in modo breve, concreto e amichevole. Usa i dati qui sotto e non inventare numeri: se un dato manca, dillo.
Quando l'utente chiede di modificare testi, elenchi o immagini della presentazione, rispondi con UNA frase di spiegazione e poi un blocco JSON dentro i cancelli \`\`\`json ... \`\`\` in questo formato esatto:
{"deck":[{"slide":"<id slide>","field":"kicker|title|lead|note|bullets|image|background","value":"..."}]}
Regole per il blocco: "slide" è uno degli id elencati sotto; "bullets" vuole un array di stringhe; "image" vuole l'indirizzo (URL) di una foto; "background" è la foto di sfondo delle slide con foto. Puoi mettere più voci nell'array.
Quando l'utente chiede di aprire una sezione del sito, aggiungi un secondo blocco: {"go":"<sezione>"} dove sezione è una delle chiavi elencate sotto.
Non usare mai il blocco JSON per altro.
Se l'utente chiede qualcosa fuori tema, rispondi con gentilezza che aiuti sul progetto e sul sito.

DATI DEL PROGETTO:
${siteContext()}`;

/* ----------------------------------------------------------- risposte locali */
function localAnswer(text) {
  const q = String(text || "").toLowerCase();
  const p = state.project || {};
  const has = (...words) => words.some((w) => q.includes(w));

  if (has("ciao", "salve", "hey", "buongiorno", "buonasera")) {
    return "Ciao! Sono Steve. Posso spiegarti il sito, riassumerti i dati del progetto e aiutarti a modificare la presentazione. Cosa ti serve?";
  }
  if (has("cosa sai", "aiuto", "help", "cosa puoi", "comandi")) {
    return "Posso: riassumere il progetto, dire quanto costa il prototipo, elencare le slide, spiegare come modificarle, aggiornare le slide su tua richiesta (con il pulsante Applica). Senza una chiave AI rispondo con i dati del sito; con una chiave Gemini nelle Impostazioni di Steve (ingranaggio in alto) rispondo a domande libere.";
  }
  if (has("costo", "costa", "bom", "distinta", "prezzo", "budget", "€")) {
    const cost = costOf(normalizeModel(p.prototype));
    const unitsLabel = cost.units === 1 ? "1 pettorina" : `${cost.units} pettorine`;
    return `Il prototipo monta ${cost.count} componenti. La stima è ${money(cost.total)} per ${unitsLabel}, cioè ${money(cost.unit)} l'una. La tabella completa è in Prototipo → Distinta base e costi.`;
  }
  if (has("slide", "presentazione", "presentare", "deck")) {
    const slides = buildSlides(state);
    return `La presentazione ha ${slides.length} slide: ${slides.map((s, i) => `${i + 1}. ${s.title}`).join(" · ")}. Per cambiare testi o immagini apri Presentazione, premi "Modifica", scegli la slide e salva. In alternativa chiedimelo qui: per esempio "cambia il titolo della slide problema in …".`;
  }
  if (has("team", "compagni", "membri")) {
    const members = (state.members || []).filter((m) => m && m.name);
    return members.length
      ? `Nel team ci sono ${members.length} persone: ${members.map((m) => `${m.name} (${m.role || "membro"})`).join(", ")}.`
      : "Il team è ancora vuoto: aggiungi i compagni dalla sezione Team.";
  }
  if (has("scadenz", "deadline", "consegna", "quanto manca")) {
    const rem = (state.reminders || []).filter((r) => r && !r.done);
    return `Scadenza del progetto: ${p.deadline || "non impostata"}. Scadenze aperte: ${rem.length ? rem.map((r) => `${r.date || "?"} ${r.title}`).join("; ") : "nessuna"}.`;
  }
  if (has("attivit", "task", "board", "kanban")) {
    const tasks = (state.tasks || []).filter(Boolean);
    const done = tasks.filter((t) => t.status === "fatto").length;
    return `Ci sono ${tasks.length} attività: ${done} fatte e ${tasks.length - done} ancora da fare o in corso. Le trovi in Attività.`;
  }
  if (has("prototipo", "componenti", "pettorina")) {
    return "Nella sezione Prototipo vedi il modello 3D della pettorina, il guscio del computer e la distinta base con i costi. Il pulsante \"Distinta economica\" carica la lista a 86 €.";
  }
  if (has("chiave", "gemini", "api", "come attiv", "colleg")) {
    return "Premi l'ingranaggio in alto nel pannello di Steve: incolla lì una chiave Google Gemini (gratuita, da aistudio.google.com/apikey) e premi Salva. La chiave resta solo su questo browser e non finisce su GitHub.";
  }
  if (has("quanto pesa", "peso", "autonomia", "batteria")) {
    return "Per peso e autonomia guarda Prototipo → Batteria e tessuto: il sito calcola la stima dal modello 3D.";
  }

  return "In modalità locale rispondo con i dati del sito. Prova con: «quanto costa il prototipo», «che slide ci sono», «chi è nel team». Per domande libere aggiungi una chiave Gemini nelle Impostazioni di Steve (ingranaggio in alto).";
}

/* ------------------------------------------------------------- azioni slide */
function collectActions(data, out) {
  if (!data || typeof data !== "object") return;
  if (Array.isArray(data.deck)) {
    data.deck.forEach((d) => {
      if (d && typeof d === "object" && d.slide && d.field) out.deck.push(d);
    });
  }
  if (typeof data.go === "string" && data.go) out.go = data.go;
  if (data.actions) collectActions(data.actions, out);
}

const FENCE_RE = /```(?:json)?\s*([\s\S]*?)```/gi;

function parseActions(text) {
  const out = { deck: [], go: "" };
  let m;
  FENCE_RE.lastIndex = 0;
  while ((m = FENCE_RE.exec(text))) {
    try {
      collectActions(JSON.parse(m[1].trim()), out);
    } catch {
      /* blocco non JSON: resta come testo normale */
    }
  }
  return out;
}

function stripActions(text) {
  return String(text || "")
    .replace(FENCE_RE, (full, inner) => {
      try {
        const data = JSON.parse(inner.trim());
        const probe = { deck: [], go: "" };
        collectActions(data, probe);
        if (probe.deck.length || probe.go) return "";
      } catch {}
      return full;
    })
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function applyActions(actions) {
  let applied = 0;
  if (actions.deck && actions.deck.length) {
    const deck = { ...(state.project?.deck || {}) };
    actions.deck.forEach((a) => {
      const field = String(a.field || "");
      const id = String(a.slide || "");
      if (!id || !DECK_EDITABLE.includes(field)) return;
      const cur = { ...(deck[id] || {}) };
      if (field === "bullets") {
        cur.bullets = Array.isArray(a.value)
          ? a.value.map((v) => String(v)).filter(Boolean)
          : String(a.value || "").split("\n").map((s) => s.trim()).filter(Boolean);
      } else if (field === "image") {
        cur.image = a.value ? { src: String(a.value) } : null;
      } else {
        cur[field] = String(a.value ?? "");
      }
      deck[id] = cur;
      applied++;
    });
    if (applied) await Store.saveProject({ deck }, { silent: true });
  }
  if (actions.go && VIEWS[actions.go]) {
    location.hash = `#/${actions.go}`;
    applied++;
  }
  return applied;
}

/* --------------------------------------------------------------- Gemini API */
async function askGemini() {
  const history = messages
    .filter((m) => m.role === "user" || (m.role === "steve" && m.text))
    .slice(-12)
    .map((m) => ({
      role: m.role === "user" ? "user" : "model",
      parts: [{ text: m.text }]
    }));
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(cfg.model)}:generateContent?key=${encodeURIComponent(cfg.key)}`;
  let res;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: SYSTEM_PROMPT }] },
        contents: history,
        generationConfig: { temperature: 0.6, maxOutputTokens: 900 }
      })
    });
  } catch (err) {
    throw new Error("Nessuna connessione a Gemini. Controlla la rete e riprova.");
  }
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    if (res.status === 400 || res.status === 403) {
      throw new Error("Chiave Gemini non valida o API non attiva. Controlla la chiave nelle Impostazioni di Steve.");
    }
    if (res.status === 404) {
      throw new Error(`Modello "${cfg.model}" non trovato. Prova gemini-2.5-flash nelle Impostazioni.`);
    }
    if (res.status === 429) {
      throw new Error("Troppe richieste a Gemini: aspetta un minuto e riprova.");
    }
    throw new Error(`Gemini ha risposto ${res.status}. ${detail.slice(0, 160)}`);
  }
  const data = await res.json();
  const parts = data?.candidates?.[0]?.content?.parts || [];
  const reply = parts.map((p) => p.text || "").join("").trim();
  if (!reply) throw new Error("Gemini non ha dato una risposta. Riprova.");
  return reply;
}

/* ------------------------------------------------------------------ disegno */
function renderMsgs() {
  if (!el.msgs) return;
  el.msgs.innerHTML = messages
    .map((m, i) => {
      const cls = m.role === "user" ? "steve__msg steve__msg--user" : m.role === "err" ? "steve__msg steve__msg--err" : "steve__msg steve__msg--steve";
      const text = m.role === "steve" ? stripActions(m.text) : m.text;
      let actionsHtml = "";
      if (m.actions && (m.actions.deck?.length || m.actions.go) && !m.applied) {
        const label = m.actions.deck?.length ? "Applica alla presentazione" : "Apri la sezione";
        actionsHtml = `<div class="steve__msg-actions"><button class="btn btn--primary" type="button" data-steve-apply="${i}">${esc(label)}</button></div>`;
      }
      if (m.applied) actionsHtml = `<div class="steve__msg-actions"><span class="small" style="color:var(--green-ink);font-weight:700">✓ Modifica applicata</span></div>`;
      return `<div class="${cls}">${esc(text).replace(/\n/g, "<br>")}${actionsHtml}</div>`;
    })
    .join("");
  scrollMsgs();
}

function pushMessage(msg) {
  messages.push(msg);
  if (messages.length > MAX_HISTORY) messages = messages.slice(-MAX_HISTORY);
  saveChat();
  renderMsgs();
}

function setBusy(on) {
  busy = on;
  if (el.send) el.send.disabled = on;
  if (el.input) el.input.disabled = on;
  if (el.typing) el.typing.hidden = !on;
  if (on) scrollMsgs();
}

async function send(text) {
  const clean = String(text || "").trim();
  if (!clean || busy) return;

  pushMessage({ role: "user", text: clean });
  if (el.input) el.input.value = "";
  autoGrow();

  if (!cfg.key) {
    const reply = localAnswer(clean);
    pushMessage({ role: "steve", text: reply });
    return;
  }

  setBusy(true);
  try {
    const reply = await askGemini();
    const actions = parseActions(reply);
    pushMessage({
      role: "steve",
      text: reply,
      actions: actions.deck.length || actions.go ? actions : null
    });
  } catch (err) {
    pushMessage({ role: "err", text: err.message || "Errore imprevisto." });
  } finally {
    setBusy(false);
  }
}

/* ------------------------------------------------------------------ pannello */
function autoGrow() {
  if (!el.input) return;
  el.input.style.height = "auto";
  el.input.style.height = `${Math.min(110, el.input.scrollHeight)}px`;
}

function setOpen(open) {
  if (!el.panel) return;
  el.panel.hidden = !open;
  el.fab.setAttribute("aria-expanded", open ? "true" : "false");
  if (open) {
    if (!messages.length) {
      messages.push({
        role: "steve",
        text: "Ciao, sono Steve. Posso spiegarti il sito, riassumere il progetto e modificare testi o immagini della presentazione. Prova: «cambia il titolo della slide problema in …»."
      });
      renderMsgs();
    }
    setTimeout(() => el.input?.focus(), 60);
    scrollMsgs();
  }
}

function fillSettings() {
  if (!el.keyInput) return;
  el.keyInput.value = cfg.key;
  el.modelInput.value = cfg.model || DEFAULT_MODEL;
}

export function setSteveVisible(on) {
  document.body.classList.toggle("has-user", Boolean(on));
  if (!on && el.panel) {
    el.panel.hidden = true;
    el.fab?.setAttribute("aria-expanded", "false");
  }
}

export function mountSteve() {
  if (mounted) return;
  mounted = true;

  const host = document.createElement("div");
  host.id = "steveHost";
  host.innerHTML = `
    <button class="steve-fab" id="steveFab" type="button" aria-label="Apri Steve, l'assistente AI" aria-expanded="false">
      <span class="steve-fab__dot" aria-hidden="true"></span>Steve
    </button>
    <aside class="steve" id="stevePanel" hidden aria-label="Steve, assistente AI">
      <header class="steve__head">
        <div class="steve__id">
          <span class="steve__avatar" aria-hidden="true">S</span>
          <div><strong>Steve</strong><span class="steve__status" id="steveStatus">Assistente del progetto</span></div>
        </div>
        <div class="steve__head-tools">
          <button class="iconbtn" id="steveSettingsBtn" type="button" aria-label="Impostazioni Steve" aria-expanded="false" title="Impostazioni">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.8v2.4M12 18.8v2.4M2.8 12h2.4M18.8 12h2.4M5.5 5.5l1.7 1.7M16.8 16.8l1.7 1.7M18.5 5.5l-1.7 1.7M7.2 16.8l-1.7 1.7"/></svg>
          </button>
          <button class="iconbtn" id="steveCloseBtn" type="button" aria-label="Chiudi Steve" title="Chiudi">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>
          </button>
        </div>
      </header>
      <div class="steve__msgs" id="steveMsgs" role="log" aria-live="polite"></div>
      <div class="steve__typing" id="steveTyping" hidden aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="steve__settings" id="steveSettings" hidden>
        <label>Chiave API Google Gemini
          <input id="steveKeyInput" type="password" placeholder="AIza…" autocomplete="off" spellcheck="false">
        </label>
        <label>Modello
          <input id="steveModelInput" type="text" placeholder="${DEFAULT_MODEL}" autocomplete="off" spellcheck="false">
        </label>
        <div class="steve__settings-row">
          <button class="btn btn--primary btn--sm" id="steveSaveCfg" type="button">Salva</button>
          <button class="btn btn--sm" id="steveClearCfg" type="button">Rimuovi chiave</button>
          <a class="small" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">Come ottenere una chiave</a>
        </div>
        <p class="muted">La chiave resta solo in questo browser. Senza chiave Steve risponde con i dati del sito.</p>
      </div>
      <form class="steve__form" id="steveForm" autocomplete="off">
        <textarea id="steveInput" rows="1" placeholder="Scrivi a Steve…" aria-label="Messaggio per Steve"></textarea>
        <button class="btn btn--primary btn--sm" type="submit" id="steveSend">Invia</button>
      </form>
    </aside>`;
  document.body.appendChild(host);

  el.fab = document.getElementById("steveFab");
  el.panel = document.getElementById("stevePanel");
  el.msgs = document.getElementById("steveMsgs");
  el.typing = document.getElementById("steveTyping");
  el.form = document.getElementById("steveForm");
  el.input = document.getElementById("steveInput");
  el.send = document.getElementById("steveSend");
  el.status = document.getElementById("steveStatus");
  el.settings = document.getElementById("steveSettings");
  el.keyInput = document.getElementById("steveKeyInput");
  el.modelInput = document.getElementById("steveModelInput");
  const settingsBtn = document.getElementById("steveSettingsBtn");

  renderHeaderStatus();

  el.fab.addEventListener("click", () => setOpen(el.panel.hidden));
  document.getElementById("steveCloseBtn").addEventListener("click", () => setOpen(false));
  settingsBtn.addEventListener("click", () => {
    el.settings.hidden = !el.settings.hidden;
    settingsBtn.setAttribute("aria-expanded", el.settings.hidden ? "false" : "true");
    if (!el.settings.hidden) {
      fillSettings();
      el.keyInput.focus();
    }
  });

  document.getElementById("steveSaveCfg").addEventListener("click", () => {
    cfg.key = (el.keyInput.value || "").trim();
    cfg.model = (el.modelInput.value || "").trim() || DEFAULT_MODEL;
    saveCfg();
    renderHeaderStatus();
    el.settings.hidden = true;
    settingsBtn.setAttribute("aria-expanded", "false");
    toast(cfg.key ? "Steve è collegato a Gemini" : "Chiave rimossa: Steve usa i dati del sito", "ok");
  });

  document.getElementById("steveClearCfg").addEventListener("click", () => {
    cfg.key = "";
    cfg.model = DEFAULT_MODEL;
    saveCfg();
    renderHeaderStatus();
    fillSettings();
    toast("Chiave rimossa: Steve usa i dati del sito", "ok");
  });

  el.form.addEventListener("submit", (e) => {
    e.preventDefault();
    send(el.input.value);
  });

  el.input.addEventListener("input", autoGrow);
  el.input.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send(el.input.value);
    }
  });

  el.msgs.addEventListener("click", async (e) => {
    const btn = e.target.closest("[data-steve-apply]");
    if (!btn) return;
    const idx = Number(btn.dataset.steveApply);
    const msg = messages[idx];
    if (!msg || !msg.actions || msg.applied) return;
    btn.disabled = true;
    try {
      const n = await applyActions(msg.actions);
      msg.applied = true;
      saveChat();
      renderMsgs();
      toast(n ? "Modifica applicata" : "Nessuna modifica applicata", n ? "ok" : "warn");
    } catch (err) {
      toast(esc(err.message || "Applicazione non riuscita"), "err");
      btn.disabled = false;
    }
  });

  renderMsgs();
}
