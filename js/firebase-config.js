/* =============================================================================
   CONFIGURAZIONE — SFT Operative Platform
   -----------------------------------------------------------------------------
   Progetto Firebase: sft-samsung-d0ce8 (configurazione pubblica dell'app web).
   La sicurezza NON dipende da questi valori (sono pubblici per design) ma dalle
   regole in firestore.rules / storage.rules.
   ========================================================================== */

export const firebaseConfig = {
  apiKey: "AIzaSyCDhkLv2I0PZWYSvHiM3K9y_ahSMniYMPg",
  authDomain: "sft-samsung-d0ce8.firebaseapp.com",
  projectId: "sft-samsung-d0ce8",
  storageBucket: "sft-samsung-d0ce8.firebasestorage.app",
  messagingSenderId: "924622018138",
  appId: "1:924622018138:web:d2f956f37b911cc3852a63"
};

/* Google Drive — upload diretto nella cartella del team.
   Incolla qui il Client ID OAuth (Google Cloud → API e servizi → Credenziali
   → ID client OAuth, tipo "Applicazione web"). È un valore pubblico. */
export const googleDrive = {
  clientId: "924622018138-7k0a62uhboqfj673hepee848ptkfs2ft.apps.googleusercontent.com",
  scope: "https://www.googleapis.com/auth/drive"
};

/* Endpoint opzionale per l'upload su Cloudflare R2 (Worker).
   Deve accettare POST multipart/form-data con i campi:
     file, ownerUid, category
   e rispondere JSON: { "url": "https://...", "key": "..." } */
export const cloudflareConfig = {
  uploadEndpoint: "",
  publicBaseUrl: ""
};

/* Parametri generali dell'applicazione */
export const DEFAULTS = {
  projectName: "Solve for Tomorrow · Tecnologie per l'inclusione",
  teamName: "Team SFT",
  competition: "Samsung Solve for Tomorrow",
  /* data di consegna finale: modificabile dall'app (sezione Progetto) */
  deadline: "",
  /* presenza: battito ogni 20s, considerato online se visto negli ultimi 70s */
  heartbeatMs: 20000,
  onlineWindowMs: 70000,
  /* limite dei file in modalità locale (IndexedDB non ha un vero limite,
     questo è solo per evitare upload enormi per sbaglio) */
  localMaxFileMB: 80
};

export const GITHUB_URL = "https://github.com/emilianofasiello-max/SFT_Project_samsung";

/* Sito che presenta il prototipo (la fascia smart), mostrato nella sezione Prototipo.
   Se FASCIA_SITE_URL è vuoto la sezione mostra solo il collegamento al codice. */
export const FASCIA_SITE_URL = "https://progetto-samsung.samu009009.workers.dev/";
export const FASCIA_REPO_URL = "https://github.com/sam09-d/progetto-samsung";
