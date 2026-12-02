/* =============================================================================
   CONFIGURAZIONE — SFT Operative Platform
   -----------------------------------------------------------------------------
   1) Firebase: incolla qui la configurazione del TUO progetto Firebase
      (Console Firebase → Impostazioni progetto → Le tue app → Configurazione SDK).
      Serve anche attivare: Authentication (Email/Password), Firestore, Storage.
   2) Cloudflare (opzionale): se vuoi depositare i file su R2 invece che su
      Firebase Storage, imposta l'endpoint del tuo Worker (vedi README).
   3) Puoi anche compilare questi dati direttamente dalla pagina "Setup"
      dell'applicazione: verranno salvati nel browser e avranno la precedenza.
   ========================================================================== */

export const firebaseConfig = {
  apiKey: "",
  authDomain: "",
  projectId: "",
  storageBucket: "",
  messagingSenderId: "",
  appId: ""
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
