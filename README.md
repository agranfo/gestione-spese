# Spese di coppia
App statica, mobile-first, senza dipendenze runtime. Due profili, un solo codice.

## Struttura
- `index.html`: scelta del profilo.
- `andrea/`, `giulia/`: pagina di avvio e manifest PWA distinti.
- `js/config.js`: giorni di inizio periodo, chiavi storage, categorie e intervallo promemoria.
- `js/periodi.js`: calendario locale e importi in centesimi.
- `js/modello.js`: ricorrenze versionate, riepiloghi e storico.
- `js/storage.js`: unica interfaccia di persistenza, validazione schema e backup.
- `js/app.js`: rendering, moduli e azioni dell'interfaccia.
- `js/pwa.js`, `sw.js`: registrazione del service worker e cache offline.
- `css/style.css`: stile responsive e tema chiaro/scuro.
- `icons/`: icone PWA.
- `tests/test.mjs`: test automatici, eseguibili con Node.js 22 (`node tests/test.mjs`). Node è solo per i test, non per l'app.

## Regole
- Andrea: 10–9; Giulia: mese civile. Il 31 diventa l'ultimo giorno dei mesi più corti.
- Saldo netto del periodo = entrate − spese pagate − trasferimenti ai risparmi. Saldo previsto del periodo = netto − fisse non pagate. Il riepilogo mensile rimane indipendente dai saldi dei conti.
- Conto principale = saldo iniziale modificabile + tutte le entrate − tutte le spese pagate − trasferimenti ai risparmi. Conto risparmi = saldo iniziale modificabile + trasferimenti ai risparmi. I conti conservano il saldo tra periodi; i movimenti con data futura non sono inclusi nei saldi attuali. Le ricorrenze marcate pagate nel periodo attuale o precedente sono già addebitate anche se la scadenza nominale è futura. I saldi iniziali devono precedere tutti i movimenti registrati; non modificano i riepiloghi dei periodi. Nessun patrimonio aggregato.
- Le ricorrenze si creano dal periodo selezionato. Modifiche/interruzioni valgono da tale periodo fino a una revisione successiva. Lo stato pagato è indipendente per periodo. La modifica o l'eliminazione dal periodo corrente può cambiare il saldo corrente.
- Backup JSON con versione 3 (i dati e i backup versione 1 e 2 sono migrati automaticamente, mantenendo la chiave storage); l'importazione sostituisce i dati, rifiuta schema non supportato e profilo diverso. Promemoria ogni 14 giorni. Conservare i backup fuori dal repository.
- Tema chiaro/scuro: sole o luna nell’intestazione di ogni profilo. Al primo avvio segue il sistema; una scelta manuale si conserva sul browser con una chiave separata per profilo. Non fa parte del backup finanziario.
- LocalStorage separato per profilo, dominio e browser. Non è autenticazione, cifratura o sincronizzazione. Evitare modifiche simultanee da più schede dello stesso profilo.

## Avvio e pubblicazione
Serve un server HTTP locale o GitHub Pages in HTTPS; non aprire direttamente l'HTML con `file://`. Per prova locale, se Python è già installato, dalla radice del progetto: `python -m http.server 8000` e aprire `http://localhost:8000/`. Su GitHub Pages pubblicare dalla radice del branch scelto. Tutti gli URL sono relativi, adatti anche a un sito sotto una sottocartella del dominio. Il file `.nojekyll` disattiva la trasformazione Jekyll.

Documentazione ufficiale: https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site

## PWA e aggiornamenti
Aprire il profilo online almeno una volta e attendere l'installazione del service worker. Installare il profilo dal menu del browser (su iOS, da Safari: Condividi → Aggiungi alla schermata Home, se disponibile). Le opzioni di installazione variano per browser. Per ogni modifica ai file dell'app incrementare `VERSIONE` in `sw.js`; aggiornare `FILES` se si aggiungono risorse. Chiudere tutte le schede e riaprire per attivare il nuovo worker. Il worker non rimuove localStorage.

## Futuro backend
Implementare in `storage.js` la stessa interfaccia asincrona (`carica`, `salva`, `elenca`, `esporta`, `leggiBackup`, `importa`). `salva` e `importa` restituiscono lo snapshot validato. Per un server condiviso sarà anche necessario progettare autenticazione, autorizzazioni, gestione della concorrenza e migrazione; questi servizi non sono implementati in questa versione locale.

### v1.3.1 – Correzione avvio
Pacchetto completo, non incrementale. Comprende modello.js compatibile con i due conti e messaggio diagnostico in caso di errore di caricamento. Cache PWA v1.3.1. Le chiavi storage e lo schema finanziario non cambiano.

## v1.4 — Accesso locale cifrato

Tutte le pagine, comprese `/andrea/` e `/giulia/`, richiedono username e password. Registrare una volta il proprio profilo **sul browser/dispositivo usato**. Username univoco nel browser, password di almeno 12 caratteri. La registrazione conserva e cifra i movimenti preesistenti (AES-256-GCM, PBKDF2-HMAC-SHA256 600.000 iterazioni, sale e nonce casuali). La chiave è in memoria, non persistente; Esci o ricarica richiedono il login. I nomi account e metadati della busta non sono cifrati. Non esiste un server di identità; non è possibile verificare l'identità di chi registra per primo un profilo non ancora protetto. Non è possibile recuperare la password: conservare un backup JSON prima dell'aggiornamento e periodicamente. I backup sono in chiaro e vanno conservati privatamente, non su GitHub. I dati non si sincronizzano tra dispositivi. Il browser, eventuali estensioni, codice dello stesso origin o un aggiornamento malevolo possono accedere ai dati durante lo sblocco; non è una garanzia contro tali minacce. Per un login universale con autorizzazione server serve un backend.

La radice e i precedenti URL dei profili hanno la stessa schermata di login. Il manifest alla radice consente l'installazione della PWA. La nuova cache include tutti i moduli; gli aggiornamenti successivi mostrano il pulsante Aggiorna. Per uscire dalla vecchia cache v1.3.1 chiudere tutte le schede/app oppure rimuovere soltanto il vecchio service worker, senza cancellare i dati del sito. Non riportare l'app a versioni che non comprendono la busta cifrata.
