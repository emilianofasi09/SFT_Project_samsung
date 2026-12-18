/* =============================================================================
   STORE — livello dati unico
   -----------------------------------------------------------------------------
   Due modalità, stessa API:
     • "firebase" → Firestore + Auth + Storage (multiutente, tempo reale)
     • "local"    → localStorage + IndexedDB (demo / lavoro offline)
   ========================================================================== */

import { firebaseConfig as FILE_FB, cloudflareConfig as FILE_CF, DEFAULTS } from "./firebase-config.js";
import * as idb from "./idb.js";

const CDN = "https://www.gstatic.com/firebasejs/10.14.1";
const LS_DATA = "sft.data.v1";
const LS_SESSION = "sft.session.v1";
const LS_FB = "sft.firebase.v1";
const LS_CF = "sft.cloudflare.v1";

const COLLECTIONS = ["members", "presence", "tasks", "documents", "reminders", "activity"];

/* ------------------------------------------------------------------ state */
export const state = {
  ready: false,
  mode: "local",
  configured: false,
  warning: "",
  error: "",
  user: null,
  members: [],
  invites: [],
  presence: [],
  tasks: [],
  documents: [],
  reminders: [],
  activity: [],
  project: null,
  uploads: [],
  config: { fb: null, cf: null }
};

const subs = new Set();
export function onChange(fn) {
  subs.add(fn);
  return () => subs.delete(fn);
}
let emitTimer = null;
export function emit() {
  if (emitTimer) return;
  emitTimer = setTimeout(() => {
    emitTimer = null;
    subs.forEach((fn) => {
      try {
        fn(state);
      } catch (err) {
        console.error(err);
      }
    });
  }, 40);
}

/* ------------------------------------------------------------------ utils */
const uid = (prefix = "id") =>
  `${prefix}_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

const now = () => Date.now();

function safeParse(raw, fallback) {
  try {
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function sanitizeName(name = "file") {
  return name
    .normalize("NFKD")
    .replace(/[^\w.\-]+/g, "-")
    .replace(/-+/g, "-")
    .slice(-120);
}

/* Riduce una foto a un data URL leggero (max 1400 px, JPEG): serve quando
   manca Firebase Storage, perché localStorage non regge immagini grandi. */
function shrinkImageToDataUrl(file, maxSide = 1400, quality = 0.82) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error("Impossibile leggere l'immagine."));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => resolve(String(reader.result));
      img.onload = () => {
        try {
          const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
          const canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(img.width * scale));
          canvas.height = Math.max(1, Math.round(img.height * scale));
          canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", quality));
        } catch (_) {
          resolve(String(reader.result));
        }
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function dayOffset(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

/* ------------------------------------------------------------------ config */
export function loadConfig() {
  const localFb = safeParse(localStorage.getItem(LS_FB), null);
  const localCf = safeParse(localStorage.getItem(LS_CF), null);
  const fb = { ...FILE_FB, ...(localFb || {}) };
  const cf = { ...FILE_CF, ...(localCf || {}) };
  const configured = Boolean(fb.apiKey && fb.projectId);
  state.config = { fb, cf };
  state.configured = configured;
  return { fb, cf, configured };
}

/* ------------------------------------------------------------------ seed */
function seedData() {
  const t = now();
  const seeds = [
    ["Definire il problema e il target del progetto", "Chi è la persona per cui stiamo progettando? Quale barriera vive ogni giorno?", "fatto", "alta", 0, -6],
    ["Intervistare 5 persone tra utenti e caregiver", "Raccogliere bisogni reali, non supposizioni. Salvare le note in Archivio.", "in-corso", "alta", 1, -2],
    ["Analizzare le soluzioni già esistenti", "Cosa esiste già? Perché non basta? Serve per il posizionamento nel pitch.", "in-corso", "media", 3, -1],
    ["Mappare il flusso utente del prototipo", "Disegnare i 3 passaggi chiave dell'esperienza e i punti di attrito.", "idee", "media", 0, 0],
    ["Costruire il prototipo navigabile", "HTML/CSS/JS oppure Figma: deve essere provabile davanti ai giudici.", "idee", "alta", 0, 0],
    ["Scrivere il concept di una pagina", "Problema, soluzione, tecnologia, impatto atteso. Serve per la candidatura.", "idee", "media", 0, 0],
    ["Testare il prototipo con 3 utenti reali", "Raccogliere feedback e annotare le modifiche da fare.", "idee", "alta", 0, 0],
    ["Preparare il pitch (max 10 slide)", "Una slide per: problema, dati, soluzione, demo, impatto, team, piano.", "idee", "media", 0, 0],
    ["Girare il video di presentazione", "Massimo 3 minuti, audio pulito, sottotitoli (inclusione anche qui).", "idee", "bassa", 0, 0]
  ];

  const tasks = seeds.map(([title, description, status, priority, order, created]) => ({
    id: uid("task"),
    title,
    description,
    status,
    priority,
    assignee: "",
    dueDate: "",
    tags: [],
    order,
    createdAt: t + created * 3600000,
    createdBy: "system",
    createdByName: "Setup iniziale",
    updatedAt: t + created * 3600000,
    updatedBy: "system",
    updatedByName: "Setup iniziale"
  }));

  const reminders = [
    { title: "Riunione di allineamento del team", note: "30 minuti: cosa è fatto, cosa manca, chi fa cosa.", date: dayOffset(3), kind: "riunione" },
    { title: "Bozza del concept pronta", note: "Da caricare in Archivio nella categoria Concept.", date: dayOffset(10), kind: "consegna" },
    { title: "Test del prototipo con utenti", note: "Almeno 3 persone esterne al team.", date: dayOffset(21), kind: "scadenza" },
    { title: "Candidatura Solve for Tomorrow", note: "Controllare il regolamento: materiali, formati, liberatorie.", date: dayOffset(45), kind: "scadenza" }
  ].map((r) => ({
    id: uid("rem"),
    ...r,
    done: false,
    createdAt: t,
    createdBy: "system",
    createdByName: "Setup iniziale"
  }));

  return {
    members: [],
    presence: [],
    tasks,
    documents: [],
    reminders,
    activity: [],
    project: defaultProject(),
    seededAt: t
  };
}

export function defaultProject() {
  return {
    name: DEFAULTS.projectName,
    pitch: "",
    problem: "",
    target: "",
    solution: "",
    technology: "",
    impact: "",
    resources: "",
    deadline: "",
    deliverables: [
      { id: "d1", label: "Concept del progetto (1 pagina)", done: false },
      { id: "d2", label: "Presentazione / pitch (max 10 slide)", done: false },
      { id: "d3", label: "Video di presentazione (max 3 minuti)", done: false },
      { id: "d4", label: "Prototipo / demo funzionante", done: false },
      { id: "d5", label: "Ricerca utenti e analisi del problema", done: false },
      { id: "d6", label: "Piano di realizzazione e budget", done: false },
      { id: "d7", label: "Liberatorie immagini e consensi", done: false },
      { id: "d8", label: "Verbali delle riunioni di team", done: false }
    ],
    updatedAt: now(),
    updatedBy: "",
    updatedByName: ""
  };
}

/* Solo il team leader, o chi è stato autorizzato da lui, può gestire gli inviti. */
function canInviteNow() {
  const me = (state.members || []).find((m) => m.uid === state.user?.uid) || {};
  const role = me.role || state.user?.role || "";
  return role === "Team leader" || me.canInvite === true;
}

/* ------------------------------------------------------------------ local */
let local = null;

function readLocal() {
  const raw = localStorage.getItem(LS_DATA);
  const parsed = raw ? safeParse(raw, null) : null;
  if (parsed && parsed.tasks) return parsed;
  const seeded = seedData();
  localStorage.setItem(LS_DATA, JSON.stringify(seeded));
  return seeded;
}

function writeLocal() {
  localStorage.setItem(LS_DATA, JSON.stringify(local));
}

function hydrateLocal() {
  state.members = [...local.members];
  state.presence = [...local.presence];
  state.tasks = [...local.tasks].sort(sortTasks);
  state.documents = [...local.documents].sort((a, b) => b.createdAt - a.createdAt);
  state.reminders = [...local.reminders].sort((a, b) => (a.date || "").localeCompare(b.date || ""));
  state.activity = [...local.activity].sort((a, b) => b.ts - a.ts).slice(0, 400);
  state.project = { ...defaultProject(), ...(local.project || {}) };
}

function sortTasks(a, b) {
  const ao = typeof a.order === "number" ? a.order : 0;
  const bo = typeof b.order === "number" ? b.order : 0;
  if (ao !== bo) return ao - bo;
  return (a.createdAt || 0) - (b.createdAt || 0);
}

function pushActivity({ kind, action, detail }) {
  const entry = {
    id: uid("act"),
    ts: now(),
    uid: state.user?.uid || "anon",
    name: state.user?.name || "Ospite",
    kind,
    action,
    detail: detail || ""
  };
  return entry;
}

/* ------------------------------------------------------------------ firebase */
let fb = null;
let unsubs = [];
let heartbeat = null;
let lastView = "dashboard";

async function initFirebase(cfg) {
  const [appMod, authMod, fsMod, stMod] = await Promise.all([
    import(`${CDN}/firebase-app.js`),
    import(`${CDN}/firebase-auth.js`),
    import(`${CDN}/firebase-firestore.js`),
    import(`${CDN}/firebase-storage.js`)
  ]);
  const app = appMod.getApps().length ? appMod.getApp() : appMod.initializeApp(cfg);
  const auth = authMod.getAuth(app);

  /* Cache locale persistente: se il wifi cade a scuola le modifiche restano in
     coda e vengono sincronizzate appena torna la connessione. Se il browser non
     la supporta si usa la cache in memoria, senza bloccare l'avvio. */
  let db;
  try {
    db = fsMod.initializeFirestore(app, {
      localCache: fsMod.persistentLocalCache({ tabManager: fsMod.persistentMultipleTabManager() })
    });
  } catch (err) {
    console.warn("[firestore] cache persistente non disponibile, uso quella in memoria", err);
    db = fsMod.getFirestore(app);
  }

  const storage = stMod.getStorage(app);
  fb = { appMod, authMod, fsMod, stMod, app, auth, db, storage };
  return fb;
}

async function findInvite(email) {
  if (!fb || !email) return null;
  const { collection, query, where, getDocs } = fb.fsMod;
  try {
    const snap = await getDocs(query(collection(fb.db, "invites"), where("email", "==", email.toLowerCase())));
    if (snap.empty) return null;
    const first = snap.docs[0];
    return { id: first.id, ...first.data() };
  } catch (err) {
    console.warn("[invites]", err);
    return null;
  }
}

async function ensureMember(fbUser) {
  const { doc, getDoc, setDoc } = fb.fsMod;
  const ref = doc(fb.db, "members", fbUser.uid);
  const snap = await getDoc(ref);
  const session = safeParse(localStorage.getItem(LS_SESSION), null);
  const fallbackName = fbUser.displayName || fbUser.email?.split("@")[0] || "Compagno";

  /* se l'email è stata invitata, nome e ruolo li ha già scelti il responsabile */
  const invite = await findInvite(fbUser.email);

  if (!snap.exists()) {
    await setDoc(ref, {
      uid: fbUser.uid,
      name: invite?.name || session?.name || fallbackName,
      email: fbUser.email || "",
      role: invite?.role || session?.role || "Membro del team",
      createdAt: now()
    });
  } else if (invite?.name && invite.name !== snap.data().name) {
    await setDoc(ref, { name: invite.name, role: invite.role || snap.data().role }, { merge: true });
  } else if (session?.name && session.name !== snap.data().name) {
    /* nome scelto al momento dell'accesso: lo manteniamo */
    await setDoc(ref, { name: session.name }, { merge: true });
  }

  if (invite && invite.status !== "joined") {
    try {
      await setDoc(doc(fb.db, "invites", invite.id), { status: "joined", joinedAt: now(), uid: fbUser.uid }, { merge: true });
    } catch (err) {
      console.warn("[invites] aggiornamento", err);
    }
  }
}

async function logInvites(log) {
  if (state.mode === "firebase") {
    const { addDoc, collection } = fb.fsMod;
    const entry = pushActivity(log);
    try {
      await addDoc(collection(fb.db, "activity"), {
        uid: entry.uid,
        name: entry.name,
        kind: entry.kind,
        action: entry.action,
        detail: entry.detail,
        ts: entry.ts
      });
    } catch (err) {
      console.warn("[activity]", err);
    }
  }
}

function stopFirebaseSession() {
  unsubs.forEach((u) => {
    try {
      u();
    } catch {}
  });
  unsubs = [];
  if (heartbeat) clearInterval(heartbeat);
  heartbeat = null;
}

function subscribeAll() {
  const { collection, doc, onSnapshot, query, limit } = fb.fsMod;
  stopFirebaseSession();

  const fail = (label) => (err) => {
    console.warn(`[firestore] ${label}`, err);
    state.error =
      "Impossibile leggere i dati da Firestore. Controlla le regole di sicurezza e che Firestore sia attivo (vedi Setup).";
    emit();
  };

  unsubs.push(
    onSnapshot(
      query(collection(fb.db, "tasks"), limit(600)),
      (snap) => {
        state.tasks = snap.docs.map((d) => ({ id: d.id, ...d.data() })).sort(sortTasks);
        state.error = "";
        emit();
      },
      fail("tasks")
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(fb.db, "documents"), limit(400)),
      (snap) => {
        state.documents = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        emit();
      },
      fail("documents")
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(fb.db, "reminders"), limit(300)),
      (snap) => {
        state.reminders = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (a.date || "").localeCompare(b.date || ""));
        emit();
      },
      fail("reminders")
    )
  );

  unsubs.push(
    onSnapshot(
      query(collection(fb.db, "activity"), limit(250)),
      (snap) => {
        state.activity = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.ts || 0) - (a.ts || 0));
        emit();
      },
      fail("activity")
    )
  );

  unsubs.push(
    onSnapshot(
      collection(fb.db, "members"),
      (snap) => {
        state.members = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        state.user = state.members.find((m) => m.uid === state.user?.uid) || state.user;
        emit();
      },
      fail("members")
    )
  );

  unsubs.push(
    onSnapshot(
      collection(fb.db, "presence"),
      (snap) => {
        state.presence = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        emit();
      },
      fail("presence")
    )
  );

  unsubs.push(
    onSnapshot(
      collection(fb.db, "invites"),
      (snap) => {
        state.invites = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
        emit();
      },
      fail("invites")
    )
  );

  unsubs.push(
    onSnapshot(
      doc(fb.db, "project", "main"),
      (snap) => {
        state.project = snap.exists() ? { ...defaultProject(), ...snap.data() } : defaultProject();
        emit();
      },
      fail("project")
    )
  );
}

async function pushPresence(online = true) {
  if (state.mode !== "firebase" || !fb || !state.user) return;
  const { doc, setDoc } = fb.fsMod;
  try {
    await setDoc(
      doc(fb.db, "presence", state.user.uid),
      {
        uid: state.user.uid,
        name: state.user.name,
        email: state.user.email || "",
        view: lastView,
        online,
        lastSeen: now()
      },
      { merge: true }
    );
  } catch (err) {
    console.warn("[presence]", err);
  }
}

function startPresence() {
  if (heartbeat) clearInterval(heartbeat);
  pushPresence(true);
  heartbeat = setInterval(() => pushPresence(true), DEFAULTS.heartbeatMs);
  window.addEventListener("beforeunload", () => {
    pushPresence(false);
  });
}

/* ------------------------------------------------------------------ API */
export const Store = {
  state,

  async init() {
    const { fb: cfg, configured } = loadConfig();
    const savedSession = safeParse(localStorage.getItem(LS_SESSION), null);

    if (configured) {
      try {
        await initFirebase(cfg);
        state.mode = "firebase";
        await new Promise((resolve) => {
          fb.authMod.onAuthStateChanged(fb.auth, async (fbUser) => {
            if (!fbUser) {
              state.user = null;
              state.ready = true;
              emit();
              resolve();
              return;
            }
            try {
              await ensureMember(fbUser);
              state.user = {
                uid: fbUser.uid,
                name: savedSession?.name || fbUser.displayName || fbUser.email,
                email: fbUser.email || "",
                role: savedSession?.role || "Membro del team"
              };
              subscribeAll();
              startPresence();
            } catch (err) {
              console.error(err);
              state.error = "Accesso riuscito ma profilo non disponibile: controlla le regole di Firestore.";
            }
            state.ready = true;
            emit();
            resolve();
          });
        });
        state.ready = true;
        emit();
        return state;
      } catch (err) {
        console.error("[firebase]", err);
        state.mode = "local";
        state.warning =
          "Firebase non raggiungibile: la piattaforma funziona in modalità locale. I dati resteranno su questo dispositivo.";
      }
    }

    local = readLocal();
    state.mode = "local";

    if (savedSession?.uid) {
      const member = local.members.find((m) => m.uid === savedSession.uid);
      state.user = member
        ? { ...member }
        : { uid: savedSession.uid, name: savedSession.name, role: savedSession.role, email: "" };
      if (!member) {
        local.members.push({ ...state.user, joinedAt: now() });
      }
    }
    hydrateLocal();
    this.heartbeatLocal();
    state.ready = true;
    emit();
    return state;
  },

  /* ---------------------------- presenza locale ---------------------------- */
  heartbeatLocal() {
    if (state.mode !== "local") return;
    const beat = () => {
      if (!local || !state.user) return;
      const entry = {
        uid: state.user.uid,
        name: state.user.name,
        view: lastView,
        online: true,
        lastSeen: now()
      };
      local.presence = local.presence.filter((p) => p.uid !== state.user.uid);
      local.presence.push(entry);
      writeLocal();
      hydrateLocal();
      emit();
    };
    beat();
    if (heartbeat) clearInterval(heartbeat);
    heartbeat = setInterval(beat, DEFAULTS.heartbeatMs);
    window.addEventListener("storage", (e) => {
      if (e.key !== LS_DATA) return;
      local = readLocal();
      hydrateLocal();
      emit();
    });
  },

  /* ---------------------------- autenticazione ---------------------------- */
  async signInLocal({ name, role, uid: existingUid }) {
    const displayName = (name || "").trim();
    if (!displayName) throw new Error("Inserisci il tuo nome.");

    if (state.mode === "firebase") {
      localStorage.setItem(LS_SESSION, JSON.stringify({ name: displayName, role: role || "Membro del team" }));
      const { updateProfile, doc, setDoc } = { ...fb.authMod, ...fb.fsMod };
      if (state.user?.uid) {
        try {
          await updateProfile(fb.auth.currentUser, { displayName });
          await setDoc(doc(fb.db, "members", state.user.uid), { name: displayName, role: role || "Membro del team" }, { merge: true });
        } catch (err) {
          console.warn(err);
        }
        state.user.name = displayName;
        state.user.role = role || "Membro del team";
        emit();
      }
      return;
    }

    const persona =
      (existingUid && local.members.find((m) => m.uid === existingUid)) ||
      local.members.find((m) => m.name.toLowerCase() === displayName.toLowerCase()) || {
        uid: uid("u"),
        name: displayName,
        role: role || "Membro del team",
        email: "",
        joinedAt: now()
      };

    if (role) persona.role = role;
    if (!local.members.some((m) => m.uid === persona.uid)) local.members.push(persona);

    localStorage.setItem(LS_SESSION, JSON.stringify({ uid: persona.uid, name: persona.name, role: persona.role }));
    state.user = { ...persona };
    writeLocal();
    hydrateLocal();
    this.heartbeatLocal();
    emit();
  },

  async register(email, password, profile = {}) {
    if (!fb) throw new Error("Firebase non configurato.");
    localStorage.setItem(LS_SESSION, JSON.stringify({ name: profile.name || "", role: profile.role || "" }));
    const cred = await fb.authMod.createUserWithEmailAndPassword(fb.auth, email, password);
    if (profile.name) {
      try {
        await fb.authMod.updateProfile(cred.user, { displayName: profile.name });
      } catch {}
    }
    return cred;
  },

  async login(email, password) {
    if (!fb) throw new Error("Firebase non configurato.");
    return fb.authMod.signInWithEmailAndPassword(fb.auth, email, password);
  },

  async resetPassword(email) {
    if (!fb) throw new Error("Firebase non configurato.");
    return fb.authMod.sendPasswordResetEmail(fb.auth, email);
  },

  async signOut() {
    if (state.mode === "firebase") {
      await pushPresence(false);
      stopFirebaseSession();
      await fb.authMod.signOut(fb.auth);
      state.user = null;
      state.tasks = [];
      state.documents = [];
      state.reminders = [];
      state.activity = [];
      state.members = [];
      state.invites = [];
      state.presence = [];
      state.project = null;
      emit();
      return;
    }
    localStorage.removeItem(LS_SESSION);
    if (local && state.user) {
      local.presence = local.presence.filter((p) => p.uid !== state.user.uid);
      writeLocal();
    }
    state.user = null;
    hydrateLocal();
    emit();
  },

  async updateProfile(patch) {
    if (!state.user) return;
    state.user = { ...state.user, ...patch };
    if (state.mode === "firebase") {
      const { doc, setDoc } = fb.fsMod;
      await setDoc(doc(fb.db, "members", state.user.uid), patch, { merge: true });
      if (patch.name) {
        try {
          await fb.authMod.updateProfile(fb.auth.currentUser, { displayName: patch.name });
        } catch {}
      }
      const session = safeParse(localStorage.getItem(LS_SESSION), {}) || {};
      localStorage.setItem(LS_SESSION, JSON.stringify({ ...session, ...patch }));
    } else {
      local.members = local.members.map((m) => (m.uid === state.user.uid ? { ...m, ...patch } : m));
      localStorage.setItem(LS_SESSION, JSON.stringify({ uid: state.user.uid, ...patch }));
      writeLocal();
      hydrateLocal();
    }
    emit();
  },

  /* ---------------------------- inviti ---------------------------- */
  async addInvite({ name, email, role }) {
    if (state.mode !== "firebase") throw new Error("Gli inviti servono la modalità Firebase.");
    if (!canInviteNow()) throw new Error("Solo il team leader può invitare nuovi compagni.");
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanName = String(name || "").trim();
    if (!cleanName) throw new Error("Inserisci il nome del compagno.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) throw new Error("Inserisci un indirizzo email valido.");
    if (state.members.some((m) => (m.email || "").toLowerCase() === cleanEmail)) {
      throw new Error("Questa email è già nel team.");
    }
    if ((state.invites || []).some((i) => i.email === cleanEmail && i.status !== "joined")) {
      throw new Error("Esiste già un invito in attesa per questa email.");
    }

    const { addDoc, collection } = fb.fsMod;
    await addDoc(collection(fb.db, "invites"), {
      name: cleanName,
      email: cleanEmail,
      role: role || "Membro del team",
      status: "pending",
      createdAt: now(),
      createdBy: state.user.uid,
      createdByName: state.user.name
    });
    await this.logActivity("team", "ha invitato nel team", `${cleanName} (${cleanEmail})`);
    return cleanEmail;
  },

  async setCanInvite(memberUid, value) {
    const allowed = Boolean(value);
    const member = (state.members || []).find((m) => m.uid === memberUid);
    if (state.mode === "firebase") {
      const { doc, updateDoc } = fb.fsMod;
      await updateDoc(doc(fb.db, "members", memberUid), { canInvite: allowed });
      await this.logActivity(
        "team",
        allowed ? "ha autorizzato a invitare" : "ha revocato il permesso di invito",
        member?.name || ""
      );
      return;
    }
    const localMember = local.members.find((m) => m.uid === memberUid);
    if (!localMember) return;
    localMember.canInvite = allowed;
    local.activity.push(
      pushActivity({
        kind: "team",
        action: allowed ? "ha autorizzato a invitare" : "ha revocato il permesso di invito",
        detail: localMember.name || ""
      })
    );
    writeLocal();
    hydrateLocal();
    emit();
  },

  async deleteInvite(id) {
    if (state.mode !== "firebase") return;
    if (!canInviteNow()) throw new Error("Solo il team leader può annullare un invito.");
    const inv = (state.invites || []).find((i) => i.id === id);
    const { doc, deleteDoc } = fb.fsMod;
    await deleteDoc(doc(fb.db, "invites", id));
    if (inv) await this.logActivity("team", "ha annullato un invito", inv.email || inv.name || "");
  },

  async addMember(name, role, email = "") {
    if (state.mode !== "local") throw new Error("In modalità Firebase i compagni creano il proprio account.");
    const clean = (name || "").trim();
    if (!clean) throw new Error("Inserisci il nome del compagno.");
    if (local.members.some((m) => m.name.toLowerCase() === clean.toLowerCase())) {
      throw new Error("Esiste già un membro con questo nome.");
    }
    local.members.push({ uid: uid("u"), name: clean, role: role || "Membro del team", email, joinedAt: now() });
    writeLocal();
    hydrateLocal();
    emit();
    return clean;
  },

  async removeMember(memberUid) {
    if (state.mode !== "local") throw new Error("Solo l'amministratore può rimuovere un account Firebase.");
    local.members = local.members.filter((m) => m.uid !== memberUid);
    local.presence = local.presence.filter((p) => p.uid !== memberUid);
    writeLocal();
    hydrateLocal();
    emit();
  },

  /* ---------------------------- presenza ---------------------------- */
  async setView(view) {
    lastView = view;
    if (state.mode === "firebase") {
      pushPresence(true);
      return;
    }
    if (!local || !state.user) return;
    const entry = local.presence.find((p) => p.uid === state.user.uid);
    if (entry) {
      entry.view = view;
      entry.lastSeen = now();
      entry.online = true;
      writeLocal();
      hydrateLocal();
      emit();
    }
  },

  /* ---------------------------- task ---------------------------- */
  async saveTask(task) {
    const base = {
      title: (task.title || "").trim(),
      description: task.description || "",
      status: task.status || "idee",
      priority: task.priority || "media",
      assignee: task.assignee || "",
      dueDate: task.dueDate || "",
      tags: task.tags || [],
      order: typeof task.order === "number" ? task.order : 0
    };
    if (!base.title) throw new Error("Il titolo è obbligatorio.");

    if (state.mode === "firebase") {
      const { doc, addDoc, updateDoc, collection } = fb.fsMod;
      if (task.id) {
        await updateDoc(doc(fb.db, "tasks", task.id), {
          ...base,
          updatedAt: now(),
          updatedBy: state.user.uid,
          updatedByName: state.user.name
        });
        await this.logActivity("task", "ha modificato l'attività", base.title);
      } else {
        await addDoc(collection(fb.db, "tasks"), {
          ...base,
          createdAt: now(),
          createdBy: state.user.uid,
          createdByName: state.user.name,
          updatedAt: now(),
          updatedBy: state.user.uid,
          updatedByName: state.user.name
        });
        await this.logActivity("task", "ha creato l'attività", base.title);
      }
      return;
    }

    if (task.id) {
      local.tasks = local.tasks.map((t) =>
        t.id === task.id
          ? { ...t, ...base, updatedAt: now(), updatedBy: state.user.uid, updatedByName: state.user.name }
          : t
      );
      local.activity.push(pushActivity({ kind: "task", action: "ha modificato l'attività", detail: base.title }));
    } else {
      local.tasks.push({
        ...base,
        id: uid("task"),
        createdAt: now(),
        createdBy: state.user.uid,
        createdByName: state.user.name,
        updatedAt: now(),
        updatedBy: state.user.uid,
        updatedByName: state.user.name
      });
      local.activity.push(pushActivity({ kind: "task", action: "ha creato l'attività", detail: base.title }));
    }
    writeLocal();
    hydrateLocal();
    emit();
  },

  async moveTask(id, status) {
    const task = state.tasks.find((t) => t.id === id);
    if (!task || task.status === status) return;

    if (state.mode === "firebase") {
      const { doc, updateDoc } = fb.fsMod;
      await updateDoc(doc(fb.db, "tasks", id), {
        status,
        updatedAt: now(),
        updatedBy: state.user.uid,
        updatedByName: state.user.name
      });
      await this.logActivity("task", `ha spostato in "${statusLabel(status)}"`, task.title);
      return;
    }

    local.tasks = local.tasks.map((t) =>
      t.id === id
        ? { ...t, status, updatedAt: now(), updatedBy: state.user.uid, updatedByName: state.user.name }
        : t
    );
    local.activity.push(
      pushActivity({ kind: "task", action: `ha spostato in "${statusLabel(status)}"`, detail: task.title })
    );
    writeLocal();
    hydrateLocal();
    emit();
  },

  async toggleTaskDone(id) {
    const task = state.tasks.find((t) => t.id === id);
    if (!task) return;
    await this.moveTask(id, task.status === "fatto" ? "in-corso" : "fatto");
  },

  async deleteTask(id) {
    const task = state.tasks.find((t) => t.id === id);
    if (state.mode === "firebase") {
      const { doc, deleteDoc } = fb.fsMod;
      await deleteDoc(doc(fb.db, "tasks", id));
      if (task) await this.logActivity("task", "ha eliminato l'attività", task.title);
      return;
    }
    local.tasks = local.tasks.filter((t) => t.id !== id);
    if (task) local.activity.push(pushActivity({ kind: "task", action: "ha eliminato l'attività", detail: task.title }));
    writeLocal();
    hydrateLocal();
    emit();
  },

  /* ---------------------------- promemoria ---------------------------- */
  async saveReminder(reminder) {
    const base = {
      title: (reminder.title || "").trim(),
      note: reminder.note || "",
      date: reminder.date || "",
      kind: reminder.kind || "scadenza",
      done: Boolean(reminder.done)
    };
    if (!base.title) throw new Error("Il titolo è obbligatorio.");

    if (state.mode === "firebase") {
      const { doc, addDoc, updateDoc, collection } = fb.fsMod;
      if (reminder.id) {
        await updateDoc(doc(fb.db, "reminders", reminder.id), base);
        await this.logActivity("reminder", "ha aggiornato la scadenza", base.title);
      } else {
        await addDoc(collection(fb.db, "reminders"), {
          ...base,
          createdAt: now(),
          createdBy: state.user.uid,
          createdByName: state.user.name
        });
        await this.logActivity("reminder", "ha aggiunto una scadenza", base.title);
      }
      return;
    }

    if (reminder.id) {
      local.reminders = local.reminders.map((r) => (r.id === reminder.id ? { ...r, ...base } : r));
      local.activity.push(pushActivity({ kind: "reminder", action: "ha aggiornato la scadenza", detail: base.title }));
    } else {
      local.reminders.push({
        ...base,
        id: uid("rem"),
        createdAt: now(),
        createdBy: state.user.uid,
        createdByName: state.user.name
      });
      local.activity.push(pushActivity({ kind: "reminder", action: "ha aggiunto una scadenza", detail: base.title }));
    }
    writeLocal();
    hydrateLocal();
    emit();
  },

  async toggleReminder(id) {
    const r = state.reminders.find((x) => x.id === id);
    if (!r) return;
    if (state.mode === "firebase") {
      const { doc, updateDoc } = fb.fsMod;
      await updateDoc(doc(fb.db, "reminders", id), { done: !r.done });
      await this.logActivity("reminder", !r.done ? "ha completato la scadenza" : "ha riaperto la scadenza", r.title);
      return;
    }
    local.reminders = local.reminders.map((x) => (x.id === id ? { ...x, done: !x.done } : x));
    local.activity.push(
      pushActivity({
        kind: "reminder",
        action: !r.done ? "ha completato la scadenza" : "ha riaperto la scadenza",
        detail: r.title
      })
    );
    writeLocal();
    hydrateLocal();
    emit();
  },

  async deleteReminder(id) {
    const r = state.reminders.find((x) => x.id === id);
    if (state.mode === "firebase") {
      const { doc, deleteDoc } = fb.fsMod;
      await deleteDoc(doc(fb.db, "reminders", id));
      if (r) await this.logActivity("reminder", "ha eliminato la scadenza", r.title);
      return;
    }
    local.reminders = local.reminders.filter((x) => x.id !== id);
    if (r) local.activity.push(pushActivity({ kind: "reminder", action: "ha eliminato la scadenza", detail: r.title }));
    writeLocal();
    hydrateLocal();
    emit();
  },

  /* ---------------------------- progetto ---------------------------- */
  async saveProject(patch, { silent = false } = {}) {
    const data = {
      ...patch,
      updatedAt: now(),
      updatedBy: state.user.uid,
      updatedByName: state.user.name
    };
    if (state.mode === "firebase") {
      const { doc, setDoc } = fb.fsMod;
      await setDoc(doc(fb.db, "project", "main"), data, { merge: true });
      if (!silent) await this.logActivity("project", "ha aggiornato la scheda progetto", patch.name || "");
      return;
    }
    local.project = { ...defaultProject(), ...(local.project || {}), ...data };
    if (!silent) local.activity.push(pushActivity({ kind: "project", action: "ha aggiornato la scheda progetto", detail: patch.name || "" }));
    writeLocal();
    hydrateLocal();
    emit();
  },

  /* ---------------------------- immagini presentazione ---------------------------- */
  /* Carica una foto scelta dall'editor delle slide e restituisce un indirizzo
     usabile come src: su Firebase Storage se collegato, altrimenti data URL. */
  async uploadDeckImage(file) {
    if (!file) throw new Error("Nessun file scelto.");
    if (!/^image\//.test(file.type || "")) throw new Error("Scegli un file immagine (JPG, PNG, WebP).");
    if (state.mode === "firebase") {
      const { ref, uploadBytes, getDownloadURL } = fb.stMod;
      const objectPath = `projects/sft/deck-${Date.now()}-${sanitizeName(file.name || "immagine.jpg")}`;
      const snap = await uploadBytes(ref(fb.storage, objectPath), file, {
        contentType: file.type || "image/jpeg",
        customMetadata: { uploadedBy: state.user.uid, uploadedByName: state.user.name }
      });
      return getDownloadURL(snap.ref);
    }
    return shrinkImageToDataUrl(file);
  },

  /* ---------------------------- documenti ---------------------------- */
  async uploadDocument(file, meta = {}, onProgress) {
    const category = meta.category || "altro";
    const description = meta.description || "";
    const record = {
      name: file.name,
      size: file.size,
      type: file.type || "",
      category,
      description,
      uploadedBy: state.user.uid,
      uploadedByName: state.user.name,
      createdAt: now()
    };

    if (state.mode === "firebase") {
      const storageType = state.config.cf?.uploadEndpoint ? "cloudflare" : "firebase";
      let url = "";
      let path = "";

      if (storageType === "cloudflare") {
        const form = new FormData();
        form.append("file", file);
        form.append("ownerUid", state.user.uid);
        form.append("category", category);
        const res = await fetch(state.config.cf.uploadEndpoint, { method: "POST", body: form });
        if (!res.ok) throw new Error(`Upload su Cloudflare fallito (${res.status}).`);
        const json = await res.json();
        url = json.url || (state.config.cf.publicBaseUrl ? `${state.config.cf.publicBaseUrl}/${json.key}` : "");
        path = json.key || "";
      } else {
        const { ref, uploadBytesResumable, getDownloadURL } = fb.stMod;
        const objectPath = `projects/sft/${Date.now()}-${sanitizeName(file.name)}`;
        const task = uploadBytesResumable(ref(fb.storage, objectPath), file, {
          contentType: file.type || "application/octet-stream",
          customMetadata: { uploadedBy: state.user.uid, uploadedByName: state.user.name }
        });
        url = await new Promise((resolve, reject) => {
          task.on(
            "state_changed",
            (snap) => onProgress?.(snap.totalBytes ? snap.bytesTransferred / snap.totalBytes : 0),
            reject,
            async () => {
              try {
                resolve(await getDownloadURL(task.snapshot.ref));
              } catch (err) {
                reject(err);
              }
            }
          );
        });
        path = objectPath;
      }

      const { addDoc, collection } = fb.fsMod;
      await addDoc(collection(fb.db, "documents"), { ...record, url, path, storage: storageType });
      await this.logActivity("file", "ha caricato un file", file.name);
      onProgress?.(1);
      return;
    }

    const key = uid("blob");
    await idb.putBlob(key, file);
    local.documents.push({ ...record, id: uid("doc"), url: `local:${key}`, path: key, storage: "local" });
    local.activity.push(pushActivity({ kind: "file", action: "ha caricato un file", detail: file.name }));
    writeLocal();
    hydrateLocal();
    emit();
    onProgress?.(1);
  },

  /* Documento “link”: il file resta su Drive/YouTube/Figma, il database conserva
     nome, categoria, autore e URL. Funziona anche senza piano Blaze. */
  async saveDocumentLink({ name, url, category, description, storage = "link", size = 0 }) {
    const cleanUrl = String(url || "").trim();
    if (!/^https?:\/\//i.test(cleanUrl)) {
      throw new Error("Inserisci un link valido che inizi con https://");
    }
    const cleanName =
      (name || "").trim() || cleanUrl.replace(/^https?:\/\//i, "").replace(/\/$/, "").slice(0, 80);

    const record = {
      name: cleanName,
      size: size || 0,
      type: storage === "drive" ? "drive" : "link",
      category: category || "altro",
      description: description || "",
      url: cleanUrl,
      path: "",
      storage,
      uploadedBy: state.user.uid,
      uploadedByName: state.user.name,
      createdAt: now()
    };

    const azione = storage === "drive" ? "ha caricato su Drive" : "ha aggiunto un link al materiale";

    if (state.mode === "firebase") {
      const { addDoc, collection } = fb.fsMod;
      await addDoc(collection(fb.db, "documents"), record);
      await this.logActivity("file", azione, cleanName);
      return;
    }

    local.documents.push({ ...record, id: uid("doc") });
    local.activity.push(pushActivity({ kind: "file", action: azione, detail: cleanName }));
    writeLocal();
    hydrateLocal();
    emit();
  },

  async deleteDocument(docItem) {
    if (state.mode === "firebase") {
      const { doc, deleteDoc } = fb.fsMod;
      try {
        if (docItem.storage === "firebase" && docItem.path) {
          await fb.stMod.deleteObject(fb.stMod.ref(fb.storage, docItem.path));
        }
      } catch (err) {
        console.warn("Storage:", err);
      }
      await deleteDoc(doc(fb.db, "documents", docItem.id));
      await this.logActivity("file", "ha eliminato un file", docItem.name);
      return;
    }
    if (docItem.storage === "local" && docItem.path) await idb.deleteBlob(docItem.path);
    local.documents = local.documents.filter((d) => d.id !== docItem.id);
    local.activity.push(pushActivity({ kind: "file", action: "ha eliminato un file", detail: docItem.name }));
    writeLocal();
    hydrateLocal();
    emit();
  },

  async documentUrl(docItem) {
    if (docItem.storage === "local" && docItem.path) {
      return idb.blobUrl(docItem.path);
    }
    return docItem.url || "";
  },

  /* ---------------------------- attività ---------------------------- */
  async logActivity(kind, action, detail = "") {
    const entry = pushActivity({ kind, action, detail });
    if (state.mode === "firebase") {
      const { addDoc, collection } = fb.fsMod;
      try {
        await addDoc(collection(fb.db, "activity"), {
          uid: entry.uid,
          name: entry.name,
          kind: entry.kind,
          action: entry.action,
          detail: entry.detail,
          ts: entry.ts
        });
      } catch (err) {
        console.warn("[activity]", err);
      }
      return;
    }
    local.activity.push(entry);
    if (local.activity.length > 500) local.activity = local.activity.slice(-500);
    writeLocal();
  },

  /* ---------------------------- manutenzione ---------------------------- */
  async resetLocal() {
    localStorage.removeItem(LS_DATA);
    localStorage.removeItem(LS_SESSION);
    await idb.clearBlobs();
    location.reload();
  },

  async saveFirebaseConfig(cfg) {
    localStorage.setItem(LS_FB, JSON.stringify(cfg));
  },
  async saveCloudflareConfig(cfg) {
    localStorage.setItem(LS_CF, JSON.stringify(cfg));
  },
  async clearFirebaseConfig() {
    localStorage.removeItem(LS_FB);
    localStorage.removeItem(LS_CF);
    location.reload();
  },

  /* ---------------------------- vista corrente ---------------------------- */
  setCurrentView(view) {
    lastView = view;
  },
  getCurrentView() {
    return lastView;
  }
};

export function statusLabel(status) {
  return (
    {
      idee: "Idee",
      "in-corso": "In corso",
      revisione: "In revisione",
      fatto: "Completato"
    }[status] || status
  );
}

export const STATUSES = [
  { id: "idee", label: "Idee" },
  { id: "in-corso", label: "In corso" },
  { id: "revisione", label: "In revisione" },
  { id: "fatto", label: "Completato" }
];

export const PRIORITIES = [
  { id: "alta", label: "Alta" },
  { id: "media", label: "Media" },
  { id: "bassa", label: "Bassa" }
];

export const DOC_CATEGORIES = [
  { id: "concept", label: "Concept" },
  { id: "presentazione", label: "Presentazione" },
  { id: "video", label: "Video" },
  { id: "prototipo", label: "Prototipo" },
  { id: "ricerca", label: "Ricerca utenti" },
  { id: "verbale", label: "Verbali" },
  { id: "amministrativo", label: "Amministrativo" },
  { id: "altro", label: "Altro" }
];

export { COLLECTIONS, DEFAULTS };
