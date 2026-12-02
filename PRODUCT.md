# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

Una squadra di 5 studenti che partecipa a Samsung Solve for Tomorrow (tema: tecnologie per l'inclusione). Usano la piattaforma alla pari da laptop (sessioni di lavoro a casa o a scuola) e da telefono (controlli veloci: cosa devo fare, cosa scade, chi è online). Nessuno dei due dispositivi è secondario.

## Product Purpose

Un unico posto dove la squadra vede chi fa cosa, quali materiali esistono, cosa scade e chi ha modificato cosa, fino alla consegna del contest. Successo: ogni componente apre la piattaforma e capisce in pochi secondi cosa tocca a lui e quanto manca.

## Positioning

Strumento interno fatto dal team per il team: niente da installare, funziona in locale e diventa condiviso in tempo reale appena si collega Firebase. Ogni azione finisce in un registro con nome e orario, così il lavoro di ciascuno è dimostrabile.

## Operating Context

Otto sezioni: Dashboard, Attività (kanban a 4 stati), Archivio (file e link Drive/YouTube/Figma), Scadenze, Team (inviti, presenza), Registro, Progetto (scheda contest e checklist materiali), Setup (Firebase, Drive, Cloudflare R2). Interfaccia interamente in italiano.

## Capabilities and Constraints

- Solo HTML, CSS e JavaScript puro (moduli ES), nessun build step, nessuna dipendenza da installare.
- Due modalità dati con la stessa API: locale (localStorage + IndexedDB) e Firebase (Auth + Firestore).
- Le viste sono funzioni pure `(state, filters) → HTML` in `js/views.js`; `js/app.js` aggancia il comportamento tramite classi e attributi `data-*` che non vanno rotti.
- Pubblicata su Firebase Hosting; avvio locale con `python3 -m http.server 5173`.

## Brand Commitments

- Nome: SFT Operative Platform, sigla "SFT".
- Rapporto con il brand Samsung: non deciso dall'utente, delegato. Scelta presa: identità propria della squadra, senza usare marchi o loghi Samsung.

## Evidence on Hand

Nessun logo, illustrazione o fotografia. I contenuti reali sono quelli inseriti dal team (attività, materiali, scadenze); i dati dimostrativi vengono dal seed di `js/store.js`.

## Product Principles

1. Prima cosa tocca a me, poi tutto il resto.
2. Il tempo che manca alla consegna è sempre visibile.
3. Laptop e telefono hanno pari dignità.
4. Ogni modifica ha un autore: il registro è una funzione, non un dettaglio.
5. Nessuna dipendenza: deve restare apribile e modificabile da studenti.

## Accessibility & Inclusion

Il progetto del contest riguarda l'inclusione: contrasto del testo almeno WCAG AA, focus da tastiera sempre visibile, rispetto di `prefers-reduced-motion`, stato mai comunicato dal solo colore.
