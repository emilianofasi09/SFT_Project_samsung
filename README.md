# SFT Operative Platform

Piattaforma gestionale di squadra per il progetto **Samsung Solve for Tomorrow — Tecnologie per l'inclusione**.
Nasce per far lavorare serenamente 6 persone sullo stesso progetto: attività, materiali, scadenze, presenza online e registro delle modifiche in un unico posto.

Solo **HTML, CSS e JavaScript puro** (moduli ES), nessun build step, nessuna dipendenza da installare. Già predisposta per **Firebase** (Auth + Firestore + Storage) e per **Cloudflare R2** come alternativa per i file.

## Stato del collegamento

| Voce | Stato |
|---|---|
| Progetto Firebase | `sft-samsung-d0ce8` |
| App web registrata | `SFT Operative Platform` |
| Auth Email/Password | attivo (ogni compagno crea il proprio account) |
| Regole Firestore | pubblicate con la CLI (`firestore.rules`) |
| Firestore | attivo, scritture verificate con un utente autenticato |
| File | modalità **link** (Drive/YouTube/Figma): Storage richiede il piano Blaze |
| Sito online | <https://sft-samsung-d0ce8.web.app> (Firebase Hosting, piano gratuito) |

> La chiave di servizio usata per il setup (`*firebase-adminsdk*.json`) è esclusa da git, da Hosting e va **cancellata** dopo il setup: non serve all'applicazione.

---

## 1. Avvio in 10 secondi

I moduli ES non funzionano aprendo il file con doppio clic: serve un server locale.

```bash
# nella cartella del progetto
python3 -m http.server 5173 --bind 127.0.0.1
```

Poi apri **http://localhost:5173**.

Su macOS puoi anche usare `./avvio.sh` (stessa cosa, con la porta come primo argomento).

Alla prima apertura la piattaforma funziona in **modalità locale**: i dati restano in questo browser (localStorage + IndexedDB). Serve per provare tutto subito, senza configurare nulla. Appena colleghi Firebase, gli stessi dati diventano condivisi in tempo reale con il team.

---

## 2. Cosa c'è dentro

| Sezione | A cosa serve |
|---|---|
| **Dashboard** | Avanzamento, attività in lavorazione, prossime scadenze, chi è online, ultime modifiche, countdown alla consegna |
| **Attività** | Board Kanban (Idee → In corso → In revisione → Completato) con trascinamento, priorità, assegnatario, scadenza, ricerca e filtro per persona |
| **Archivio** | Deposito materiali con drag & drop oppure come link (Drive, YouTube, Figma): concept, slide, video, prototipo, verbali, documenti amministrativi. Categorie, ricerca, apertura, eliminazione |
| **Scadenze** | Promemoria raggruppati in In ritardo / Oggi / Questa settimana / Più avanti, con data, note e tipo (scadenza, consegna, riunione) |
| **Team** | Inviti via email con ruolo già assegnato, presenza in tempo reale (chi è online e in quale sezione), contributi di ciascuno (attività, file, azioni) |
| **Registro** | Log automatico di ogni modifica: chi, cosa, quando. Filtrabile per utente e per tipo di azione |
| **Progetto** | Scheda del contest: problema, target, soluzione, tecnologia, impatto, risorse, data di consegna e checklist dei materiali richiesti |
| **Prototipo** | La fascia smart: collegamento al sito che la presenta e al suo codice (indirizzo in `FASCIA_SITE_URL` dentro `js/firebase-config.js`), più il configuratore 3D della pettorina: misure e tessuto del capo, guscio computerizzato spostabile davanti o dietro con batteria, microcontrollori e sensori da posizionare su tutta la superficie, catalogo dei componenti reali (ESP32-CAM, VL53L0X, conduzione ossea, TP4056…), materiali e minuteria a quantità, distinta base e stima dei costi |
| **Presentazione** | Slide da esporre alla giuria, generate ogni volta dai dati del sito (scheda progetto, target, distinta base, materiali, team, scadenze). I prezzi non compaiono: restano solo nella stima della sezione Prototipo. Frecce o spazio per avanzare, `F` per lo schermo intero, `G` per vedere tutte le slide |
| **Setup** | Stato della piattaforma, collegamento Firebase in 6 passi, regole di sicurezza pronte da incollare, endpoint Cloudflare, azzeramento dati |

Ogni azione importante (creare/modificare/spostare un'attività, caricare o eliminare un file, aggiungere una scadenza, aggiornare la scheda progetto) produce una voce nel **Registro** con nome e orario.

---

## 3. Collegare Firebase (consigliato: è ciò che rende il lavoro condiviso)

1. **Crea il progetto** su [console.firebase.google.com](https://console.firebase.google.com/) → nome consigliato `sft-operative-platform`.
2. **Authentication → Inizia → Email/Password → Attiva.** I compagni creano l'account dalla schermata di accesso.
3. **Firestore Database → Crea database → modalità produzione → località `europe-west`** (o la più vicina). Poi incolla le regole del file `firestore.rules` (sono anche nella sezione Setup, con il pulsante Copia).
4. **Storage → Inizia** e incolla le regole del file `storage.rules`.
5. **Impostazioni progetto → Le tue app → Web (`</>`)** → registra l'app e copia l'oggetto `firebaseConfig`.
6. **Incolla la configurazione** in uno di questi due modi:
   - dentro la piattaforma → **Setup → Configurazione** → incolla e premi *Salva e connetti* (vale solo per questo browser);
   - oppure in `js/firebase-config.js`, così la configurazione viaggia con il repository e tutto il team la usa.

Dopo il collegamento: badge **Firebase live** in basso a sinistra, dati sincronizzati, presenza e registro condivisi.

> La configurazione web di Firebase è pubblica per design (`apiKey` non è un segreto): la sicurezza la fanno le regole Firestore/Storage. **Non** inserire mai chiavi `serviceAccount` o file JSON privati nel progetto.

### Come entrano i compagni

1. Il responsabile apre **Team → Invita compagno**, inserisce nome, email e ruolo. Non viene creata nessuna password.
2. **Copia invito** produce un messaggio pronto (link, email da usare, ruolo): si manda su WhatsApp o via email.
3. Il compagno apre il sito, sceglie **Crea account**, inserisce **la stessa email** e sceglie la sua password: nome e ruolo arrivano dall'invito, non deve compilarli.
4. L'invito passa da *in attesa* a membro attivo.

Password dimenticata: dalla schermata di accesso, **Password dimenticata?** invia via Firebase l'email di reimpostazione all'indirizzo indicato. Non serve alcun backend. Se un invito è stato creato con un indirizzo sbagliato, si elimina e si ricrea da **Team → Inviti in attesa**.

### Struttura dati

```
members/{uid}      { uid, name, email, role, canInvite, createdAt }   ← inviti riservati al team leader
invites/{autoId}   { name, email, role, status: pending|joined, createdAt, createdBy }
presence/{uid}     { uid, name, view, online, lastSeen }        ← heartbeat ogni 20s
tasks/{autoId}     { title, description, status, priority, assignee, dueDate, order, createdAt, createdBy, updatedAt, updatedBy … }
documents/{autoId} { name, size, type, category, description, url, path, storage, uploadedBy, createdAt }
reminders/{autoId} { title, note, date, kind, done, createdBy, createdByName }
activity/{autoId}  { uid, name, kind, action, detail, ts }
project/main       { name, pitch, problem, target, solution, technology, impact, resources, deadline, deliverables[] }
```

Se cambi i nomi delle collezioni, aggiorna sia `js/store.js` sia le regole.

---

## 4. Dove mettere i file (senza pagare)

**Firebase Storage richiede il piano Blaze** (carta di credito) per i progetti creati dopo settembre 2024: la quota resta gratuita (5 GB), ma l'attivazione richiede un metodo di pagamento. Non serve per il progetto: ci sono tre strade a costo zero.

### A. Link su Google Drive — consigliata, zero configurazione

Il team ha già Drive. Il flusso è:

1. Il file (PDF, slide, video, zip) va su Google Drive, condivisione **“chiunque abbia il link”**.
2. Nella piattaforma → **Archivio → Aggiungi link** → incolla l'URL, scegli categoria e nome.

Su Firestore restano **nome, categoria, autore, data e URL**: chiunque apra la piattaforma vede il materiale, chi ha il link apre il file. Funziona su piano gratuito, con account separati e registro delle modifiche completo. YouTube e Figma funzionano allo stesso modo.

### A2. Caricare i file dalla piattaforma (upload diretto su Drive)

Oltre ai link, l'Archivio ha il riquadro **Carica su Google Drive**: incolli il link della cartella, premi **Collega Google** e trascini il file. Il file viene **creato davvero dentro la cartella** (Drive API v3) e la riga compare nell'archivio con autore, data e categoria.

Serve un **Client ID OAuth** pubblico, da creare una volta sola:

1. [Google Drive API](https://console.cloud.google.com/apis/library/drive.googleapis.com) → **Abilita** (stesso progetto di Firebase).
2. API e servizi → **Schermata di consenso OAuth** → **Esterno** → aggiungi i 5 indirizzi del team come **utenti di test**.
3. Credenziali → **Crea credenziali → ID client OAuth → Applicazione web** → origini JavaScript autorizzate: `http://localhost:5173` (più il dominio di hosting quando pubblicate).
4. Incolla il Client ID in `js/firebase-config.js` → `googleDrive.clientId`.

Note pratiche:

- L'accesso è **per persona**: ogni componente collega il proprio account Google, così i file risultano creati da lui.
- Lo scope richiesto è `drive` (completo): con l'app in stato *Testing* Google mostra la schermata "app non verificata" → **Continua**. Va bene per un progetto scolastico con pochi utenti.
- Il token dura circa un'ora: se scade, la piattaforma richiede di nuovo l'accesso al primo upload.
- I file vengono creati con l'account collegato, quindi contano sulla sua quota Drive.

### B. Cloudflare R2 — 10 GB gratis

R2 dà 10 GB/mese e traffico in uscita gratuito, ma l'attivazione passa da un checkout con metodo di pagamento. Se lo attivi:

1. Crea un bucket R2 (es. `sft-materiali`).
2. Crea un Worker con un endpoint `POST /upload` che riceve `multipart/form-data` (`file`, `ownerUid`, `category`) e risponde:

```json
{ "url": "https://tuo-dominio/file.pdf", "key": "2026/file.pdf" }
```

3. Nella piattaforma → **Setup → Endpoint Cloudflare** incolla l'URL e salva.

Da quel momento i file vanno su R2 invece che su Firebase Storage.

### C. Modalità locale

Senza Firebase i file restano su questo dispositivo in IndexedDB (fino a 80 MB per file): utile per provare, non per condividere.

> L'upload diretto in Firebase Storage continua a funzionare se in futuro attivate Blaze: la piattaforma lo usa automaticamente quando l'endpoint Cloudflare è vuoto.

---

## 5. Pubblicare su Firebase Hosting

Il sito è già pubblicato su **<https://sft-samsung-d0ce8.web.app>** (hosting gratuito, senza carta). Per aggiornarlo dopo una modifica:

```bash
npx firebase-tools deploy --only hosting --project sft-samsung-d0ce8
```

Per le regole del database:

```bash
npx firebase-tools deploy --only firestore:rules --project sft-samsung-d0ce8
```

`firebase.json` è già configurato: `public` è la radice del progetto, mentre `firebase.json`, i file nascosti, il README, `server.py`, le regole e le **chiavi di servizio** (`*firebase-adminsdk*.json`) sono esclusi dall'upload.

> Se cambi dominio, aggiungi la nuova origine in **Google Cloud → Credenziali → Client OAuth → Origini JavaScript autorizzate**, altrimenti l'upload su Drive risponde `origin_mismatch`. Le email di invito usano automaticamente il dominio da cui si apre la piattaforma.

---

## 6. Repository GitHub

<https://github.com/emilianofasiello-max/SFT_Project_samsung>

```bash
git add .
git commit -m "Aggiornamento piattaforma"
git push
```

---

## 7. Struttura del codice

```
index.html               shell dell'app (sidebar, topbar, modale, toast)
css/styles.css           design system completo (variabili, componenti, responsive)
js/firebase-config.js    configurazione Firebase / Cloudflare / scadenze globali
js/store.js              livello dati: stessa API per modalità locale e Firebase
js/views.js              rendering delle sezioni (funzioni pure → HTML)
js/proto3d.js            motore 3D della pettorina su canvas: pannelli del capo, guscio e batteria, catalogo componenti, costi
js/export.js             scheda del prototipo scaricabile in PNG e PDF (distinta base e costi), senza librerie esterne
js/deck.js               presentazione del prodotto: slide costruite dai dati della piattaforma, con navigazione da tastiera
js/app.js                bootstrap, routing, modali, upload, drag & drop
js/ui.js                 helper: escape, date, avatar, toast, modali
js/idb.js                IndexedDB per i file in modalità locale
firestore.rules          regole Firestore
storage.rules            regole Storage
firebase.json            configurazione Firebase CLI / Hosting
avvio.sh                 server locale
```

### Come aggiungere una sezione

1. Scrivi `renderMiaSezione(state, filters)` in `js/views.js`.
2. Registrala in `VIEWS` (`title`, `sub`, `render`).
3. Aggiungi il pulsante in `index.html` (`.nav__item` con `data-view`).
4. Se ha interazioni, gestiscile in `bindView()` dentro `js/app.js`.

---

## 8. Note utili per il team

- **Modalità locale**: i dati sono per browser. Se due compagni aprono la piattaforma senza Firebase, non si vedono. Per lavorare insieme serve Firebase.
- **Presenza**: si aggiorna ogni 20 secondi; un utente è "online" se visto negli ultimi 70 secondi.
- **Chiudere la sessione** dalla freccia in basso a sinistra nella sidebar.
- **Scadenze del contest**: controllate sempre il regolamento ufficiale della vostra edizione (formati, minuti del video, numero di slide, liberatorie). La data in *Progetto* serve solo al countdown della dashboard.
