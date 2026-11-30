# Spese di coppia v2.0 — Supabase
PWA statica, JavaScript puro, nessuna dipendenza runtime. Due account privati, due saldi separati, periodi Andrea 10–9 e Giulia mese civile. Il database PostgreSQL conserva uno snapshot JSON v3 per utente, con revisione per evitare sovrascritture concorrenti. Il backend non è ancora configurato: completare i passaggi seguenti prima di pubblicare.

## Configurazione (una sola volta)
1. Esportare un backup JSON per ciascun profilo dalla versione precedente; se esistono dati diversi su più browser, riconciliarli prima di importare. Non caricare i backup su GitHub.
2. Creare un progetto su https://supabase.com/dashboard (regione UE consigliata). Usare una password DB robusta e conservarla privatamente.
3. In SQL Editor, eseguire il contenuto di `supabase/schema.sql` una sola volta.
4. Authentication > Users > Add user: creare Andrea e Giulia con email reali distinte e password robuste; confermare gli account come amministratore. Disabilitare le registrazioni pubbliche nelle impostazioni Auth. Non disabilitare l'accesso email/password.
5. In SQL Editor, eseguire `supabase/associa-utenti.sql` sostituendo EMAIL_ANDREA ed EMAIL_GIULIA direttamente nella dashboard. Non salvare le email reali nel repository. La corrispondenza viene stabilita dal database, non dal frontend.
6. Copiare Project URL e chiave `sb_publishable_...` da Connect o Settings > API Keys in `js/supabase-config.js`. NON utilizzare password DB, secret key, service_role o access token personale nel codice. La publishable key è pubblica per definizione.
7. Pubblicare su GitHub Pages come prima. Incrementare la versione della cache per ogni successivo cambiamento dei file pubblicati, incluse le configurazioni.
8. Accedere a ciascun account, importare il rispettivo backup JSON una sola volta, dopo aver verificato che il profilo sia quello giusto. L'importazione sostituisce i dati server, non li fonde. Verificare su PC e telefono prima di rimuovere eventuali archivi locali.

## Uso e limiti
- Login con email/password, account creati dall'amministratore. I token rimangono in memoria e il login si ripete dopo una ricarica. Le credenziali locali v1.4 non diventano automaticamente account online.
- RLS e grant limitano ogni utente alla propria riga e alle colonne dati/revisione. Il profilo non è modificabile dal client. La validazione finanziaria resta nel client; la tabella controlla schema/profilo dello snapshot, non ogni movimento.
- Connessione richiesta per login e salvataggi. La shell PWA si apre offline, ma non offre ancora login o scritture offline. I dati già aperti rimangono leggibili in memoria. I salvataggi non confermati non devono essere considerati sincronizzati. Il tasto Aggiorna dati e il ritorno in primo piano rileggono lo snapshot; se una revisione è cambiata, la scrittura è rifiutata. Non c'è merge automatico né sincronizzazione in background.
- I vecchi dati del browser non vengono cancellati né caricati automaticamente. I backup JSON restano in chiaro; Supabase contiene lo snapshot leggibile dal gestore del progetto. Non è cifratura end-to-end. Nessuna password nel database applicativo; le gestisce Supabase Auth.
- `js/backend.js`: adattatore REST e gestione sessione; `js/storage.js`: validazione, backup e compatibilità v1.4; `js/supabase-config.js`: URL e chiave pubblica; `supabase/`: script SQL; `sw.js`: cache solo per asset statici, non API.
- Test: `node tests/test.mjs`, `node tests/login.test.mjs` (compatibilità vecchio archivio), `node tests/backend.test.mjs` (API simulata). RLS, autentificazione e deploy reali richiedono un progetto configurato.

## Documentazione
- https://supabase.com/docs/guides/auth/passwords
- https://supabase.com/docs/guides/database/postgres/row-level-security
- https://supabase.com/docs/guides/getting-started/api-keys
- https://supabase.com/docs/guides/api
- https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site
