/* =============================================================================
   UI helpers condivisi
   ========================================================================== */

/* ------------------------------ sicurezza ------------------------------ */
const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (value) => String(value ?? "").replace(/[&<>"']/g, (c) => ESCAPES[c]);

export const nl2br = (value) => esc(value).replace(/\n/g, "<br>");

/* ------------------------------ identità ------------------------------ */
export function initials(name = "") {
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

const HUES = [214, 168, 268, 24, 340, 190, 46, 300, 130, 8];
export function hueOf(str = "") {
  let h = 0;
  for (let i = 0; i < String(str).length; i++) h = (h * 31 + String(str).charCodeAt(i)) % 9973;
  return HUES[h % HUES.length];
}
export function avatar(name, size = "") {
  const cls = "av" + (size ? ` av--${size}` : "");
  return `<span class="${cls}" style="background:hsl(${hueOf(name)} 62% 46%)" title="${esc(name)}">${esc(initials(name))}</span>`;
}

/* ------------------------------ date e numeri ------------------------------ */
const dtfShort = new Intl.DateTimeFormat("it-IT", { day: "2-digit", month: "short" });
const dtfLong = new Intl.DateTimeFormat("it-IT", { day: "2-digit", month: "long", year: "numeric" });
const dtfFull = new Intl.DateTimeFormat("it-IT", {
  day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit"
});

export const fmtDate = (ts) => (ts ? dtfShort.format(new Date(ts)) : "—");
export const fmtDateLong = (ts) => (ts ? dtfLong.format(new Date(ts)) : "—");
export const fmtDateTime = (ts) => (ts ? dtfFull.format(new Date(ts)) : "—");

export function fmtDayMonth(ts) {
  if (!ts) return { day: "—", month: "" };
  const d = new Date(ts);
  return {
    day: String(d.getDate()).padStart(2, "0"),
    month: new Intl.DateTimeFormat("it-IT", { month: "short" }).format(d).replace(".", "")
  };
}

export function relTime(ts) {
  if (!ts) return "—";
  const diff = Date.now() - new Date(ts).getTime();
  const abs = Math.abs(diff);
  const future = diff < 0;
  const m = Math.round(abs / 60000);
  if (m < 1) return future ? "tra pochi secondi" : "adesso";
  if (m < 60) return future ? `tra ${m} min` : `${m} min fa`;
  const h = Math.round(m / 60);
  if (h < 24) return future ? `tra ${h} h` : `${h} h fa`;
  const d = Math.round(h / 24);
  if (d < 30) return future ? `tra ${d} g` : `${d} g fa`;
  return fmtDate(ts);
}

export function daysUntil(ts) {
  if (!ts) return null;
  const target = new Date(ts);
  const now = new Date();
  const a = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const b = Date.UTC(target.getFullYear(), target.getMonth(), target.getDate());
  return Math.round((b - a) / 86400000);
}

export function fmtSize(bytes = 0) {
  if (!bytes) return "0 B";
  const u = ["B", "KB", "MB", "GB"];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), u.length - 1);
  const n = bytes / Math.pow(1024, i);
  return `${n >= 10 || i === 0 ? Math.round(n) : n.toFixed(1)} ${u[i]}`;
}

export const todayISO = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export const toISO = (ts) => (ts ? new Date(ts).toISOString().slice(0, 10) : "");

/* ------------------------------ icone ------------------------------ */
export const ICONS = {
  plus: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`,
  check: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5.2 5L20 6.5"/></svg>`,
  clock: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.6"/><path d="M12 7.5V12l3 2"/></svg>`,
  download: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12M7.5 10.5L12 15l4.5-4.5"/><path d="M4 17.5V20h16v-2.5"/></svg>`,
  trash: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 7h16M9.5 7V4.5h5V7M6.5 7l.8 13h9.4l.8-13"/></svg>`,
  edit: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M16.5 3.5l4 4L8 20H4v-4z"/></svg>`,
  search: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg>`,
  upload: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 17V5M7.5 9.5L12 5l4.5 4.5"/><path d="M4 19.5V21h16v-1.5"/></svg>`,
  calendar: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="3.5" y="5" width="17" height="15.5" rx="2.2"/><path d="M8 3v3.5M16 3v3.5M3.5 10h17"/></svg>`,
  file: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3.5h7.5L19 9v11.5H6z"/><path d="M13.5 3.5V9H19"/></svg>`,
  folder: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7.5A2.5 2.5 0 0 1 5.5 5H9l2 2h7.5A2.5 2.5 0 0 1 21 9.5v7A2.5 2.5 0 0 1 18.5 19h-13A2.5 2.5 0 0 1 3 16.5z"/></svg>`,
  users: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="8" r="3.3"/><path d="M2.6 20a6.6 6.6 0 0 1 12.8 0"/><path d="M16.2 5.4a3.3 3.3 0 0 1 0 6.4M17.8 14.4A6.6 6.6 0 0 1 21.8 20"/></svg>`,
  pulse: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 12h4l2.6-7 4.2 14 2.4-7h5.8"/></svg>`,
  target: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r=".8" fill="currentColor"/></svg>`,
  arrow: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`,
  close: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>`,
  bolt: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2.5L5 13.5h6l-1 8 8-11h-6z"/></svg>`
};

/* ------------------------------ toast ------------------------------ */
export function toast(message, kind = "info", ms = 3600) {
  const host = document.getElementById("toasts");
  if (!host) return;
  const node = document.createElement("div");
  node.className = `toast toast--${kind}`;
  node.innerHTML = `<span class="toast__dot"></span><div>${message}</div>`;
  host.appendChild(node);
  setTimeout(() => {
    node.style.opacity = "0";
    node.style.transform = "translateY(6px)";
    node.style.transition = "opacity .2s, transform .2s";
    setTimeout(() => node.remove(), 220);
  }, ms);
}

/* ------------------------------ modal ------------------------------ */
const modalEl = document.getElementById("modal");
let onCloseHook = null;

export function openModal({ title = "", body = "", footer = "", onMount = null, onClose = null }) {
  const panel = modalEl.querySelector(".modal__panel");
  document.getElementById("modalTitle").textContent = title;
  document.getElementById("modalBody").innerHTML = body;
  document.getElementById("modalFoot").innerHTML = footer;
  document.getElementById("modalFoot").hidden = !footer;
  modalEl.hidden = false;
  document.body.classList.add("modal-open");
  onCloseHook = onClose;
  panel.scrollTop = 0;
  onMount?.(modalEl);
  const first = modalEl.querySelector("input,textarea,select");
  if (first) setTimeout(() => first.focus(), 60);
  return modalEl;
}

export function closeModal() {
  if (modalEl.hidden) return;
  modalEl.hidden = true;
  document.body.classList.remove("modal-open");
  const hook = onCloseHook;
  onCloseHook = null;
  hook?.();
}

modalEl?.addEventListener("click", (e) => {
  if (e.target.closest("[data-close]")) closeModal();
});
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") closeModal();
});

export function confirmDialog({
  title = "Confermi l'operazione?",
  message = "",
  confirmLabel = "Conferma",
  danger = true
} = {}) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (value) => {
      if (settled) return;
      settled = true;
      closeModal();
      resolve(value);
    };
    openModal({
      title,
      body: `<p class="muted" style="font-size:13.4px;line-height:1.55">${message}</p>`,
      footer: `<button class="btn btn--ghost" data-cancel>Annulla</button>
               <button class="btn ${danger ? "btn--danger" : "btn--primary"}" data-ok>${esc(confirmLabel)}</button>`,
      onClose: () => done(false),
      onMount(panel) {
        panel.querySelector("[data-cancel]").addEventListener("click", () => done(false));
        panel.querySelector("[data-ok]").addEventListener("click", () => done(true));
      }
    });
  });
}
