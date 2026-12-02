# SFT Operative Platform

Piattaforma gestionale di squadra per il progetto **Samsung Solve for Tomorrow — Tecnologie per l'inclusione**.
Nasce per far lavorare serenamente 5 persone sullo stesso progetto: attività, materiali, scadenze, presenza online e registro delle modifiche in un unico posto.

Solo **HTML, CSS e JavaScript puro** (moduli ES), nessun build step, nessuna dipendenza da installare. Già predisposta per **Firebase** (Auth + Firestore + Storage) e per **Cloudflare R2** come alternativa per i file.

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
| **Archivio** | Deposito materiali con drag & drop: concept, slide, video, prototipo, verbali, documenti amministrativi. Categorie, ricerca, download, eliminazione |
| **Scadenze** | Promemoria raggruppati in In ritardo / Oggi / Questa settimana / Più avanti, con data, note e tipo (scadenza, consegna, riunione) |
| **Team** | Presenza in tempo reale (chi è online e in quale sezione), ruoli, contributi di ciascuno (attività, file, azioni) |
| **Registro** | Log automatico di ogni modifica: chi, cosa, quando. Filtrabile per utente e per tipo di azione |
| **Progetto** | Scheda del contest: problema, target, soluzione, tecnologia, impatto, risorse, data di consegna e checklist dei materiali richiesti |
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

### Struttura dati

```
members/{uid}      { uid, name, email, role, createdAt }
presence/{uid}     { uid, name, view, online, lastSeen }        ← heartbeat ogni 20s
tasks/{autoId}     { title, description, status, priority, assignee, dueDate, order, createdAt, createdBy, updatedAt, updatedBy … }
documents/{autoId} { name, size, type, category, description, url, path, storage, uploadedBy, createdAt }
reminders/{autoId} { title, note, date, kind, done, createdBy, createdByName }
activity/{autoId}  { uid, name, kind, action, detail, ts }
project/main       { name, pitch, problem, target, solution, technology, impact, resources, deadline, deliverables[] }
```

Se cambi i nomi delle collezioni, aggiorna sia `js/store.js` sia le regole.

---

## 4. Cloudflare R2 per i file (opzionale)

Se preferisci non usare Firebase Storage, i file possono andare su R2 tramite un Worker.

1. In Cloudflare crea un bucket R2 (es. `sft-materiali`).
2. Crea un Worker con un endpoint `POST /upload` che riceve `multipart/form-data` con i campi `file`, `ownerUid`, `category`, salva l'oggetto su R2 e risponde:

```json
{ "url": "https://tuo-dominio/file.pdf", "key": "2026/file.pdf" }
```

3. Nella piattaforma → **Setup → Endpoint Cloudflare** incolla l'URL del Worker e salva.

Se il campo è vuoto, i file vanno su **Firebase Storage** (comportamento predefinito). In modalità locale i file restano su questo dispositivo in IndexedDB (fino a 80 MB per file).

---

## 5. Pubblicare su Firebase Hosting

```bash
npm i -g firebase-tools
firebase login
firebase use --add          # scegli il tuo progetto
firebase deploy --only firestore:rules,storage,hosting
```

`firebase.json` è già configurato: `public` è la radice del progetto e vengono ignorati `firebase.json`, i file nascosti e il README.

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
js/views.js              rendering delle 8 sezioni (funzioni pure → HTML)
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
