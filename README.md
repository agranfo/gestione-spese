# Spese di coppia v2.2 – primo accesso e recupero via email

Aggiornamento per il progetto Supabase v2.0/v2.1 già configurato. I bilanci, le revisioni, i saldi, i periodi e lo storico non vengono ricreati. Il login quotidiano usa username e password scelti dall'utente. Il primo accesso e il recupero usano il codice OTP di recupero nativo di Supabase Auth.

## Prima della pubblicazione

1. Esportare i backup JSON dei profili se accessibili; conservarli privatamente. Non cancellare i dati dei browser delle vecchie versioni. Non eliminare gli account esistenti.
2. Configurare il servizio SMTP in Supabase Authentication > Emails / SMTP settings. Per due utenti si può usare una casella Gmail dedicata, se supporta le password per le app: host `smtp.gmail.com`, porta `587` (STARTTLS), username e sender email uguali alla casella, password per le app Google (non password normale). Salvare la password esclusivamente nel pannello SMTP. In alternativa usare un altro provider SMTP compatibile. Le password per le app richiedono 2FA Google e possono essere indisponibili su alcuni account.
3. In Authentication > Email Templates > Reset password impostare l'oggetto `Spese di coppia – Codice di verifica` e il corpo contenuto in `supabase/email-recupero.html`. Usa `{{ .Token }}` (senza link di reset). Impostare nel provider Email OTP length = 6, OTP expiry = 600 secondi, e intervallo minimo invio 60 secondi. Se la dashboard non offre questi parametri, verificare le impostazioni Auth e non promettere la scadenza di 10 minuti finché non è configurata. L'invio effettivo è soggetto ai limiti del provider e di Auth. Site URL: `https://agranfo.github.io/spese-coppia/`. Lasciare disabilitata la registrazione pubblica e mantenere il provider email/password attivo. Abilitare, se disponibile, Require current password when changing password; il flusso di recupero ne è esente.
4. In Authentication > Users verificare che esistano due account con gli indirizzi email reali, distinti, di Andrea e Giulia. Riutilizzare gli account reali già creati nella v2.0, se presenti. Solo se mancanti, creare e confermare i due account (Auto Confirm User); se la dashboard richiede una password iniziale, usare una password provvisoria casuale lunga e diversa per ciascuno, che nessuno dovrà usare. La verifica del possesso dell'email avverrà con OTP nell'app. Non usare più gli alias example.com e non eliminare gli account precedenti prima del collaudo.
5. Nel SQL Editor eseguire `supabase/migrazione-v2.2.sql` e poi `supabase/associa-email-v2.2.sql`. Nel secondo sostituire i segnaposto email SOLO nel SQL Editor, mai nel file del repository. La transazione aggiorna soltanto le associazioni user_id; i due profili sono già presenti e restano distinti. Verificare che le righe restituite siano corrette. Non rieseguire schema.sql, associa-utenti.sql o migrazione-v2.1.sql. La nuova colonna username è inizialmente NULL e viene impostata dal titolare una volta, con unicità case-insensitive. Il ruolo anon non può risolvere gli indirizzi email.
6. In Edge Functions > Deploy a new function > Via Editor, creare `login-username`, sostituire tutto il codice del file index.ts con `supabase/functions/login-username/index.ts`, effettuare il deploy e disattivare Verify JWT (o Verify JWT with legacy secret) solo per questa funzione, se attivo. È un endpoint di login utilizzabile prima di avere un JWT; verifica le credenziali tramite Supabase Auth. La funzione usa le chiavi server già iniettate dall'ambiente Supabase, con fallback legacy. Non copiare chiavi amministrative nel codice. CORS è limitato all'origin GitHub Pages; non è un controllo di autenticazione. La funzione non restituisce l'indirizzo email, non legge i bilanci, non crea utenti e non restituisce chiavi di servizio. I limiti dei tentativi sono applicati da Supabase Auth (il proxy può condividere il limite per IP).
7. Estrarre lo ZIP nella cartella del repository Git locale. Il file reale `js/supabase-config.js` non è incluso: verificare che sia ancora presente e contenga URL e publishable key. Il file `js/supabase-config.example.js` è un modello. Non pubblicare password, backup o chiavi segrete.
8. git status, git add ., git commit -m "v2.2 - Primo accesso OTP via email", git push origin main. Controllare GitHub Actions e aprire il sito in incognito, o usare il pulsante Aggiorna della PWA. Non cancellare i dati locali.

## Primo accesso e recupero

Dalla schermata di login, scegliere Primo accesso / Password dimenticata, inserire la propria email reale, richiedere il codice, incollare il codice ricevuto (gli spazi sono rimossi automaticamente) e impostare username e password. Se lo username è già stato impostato, sarà mostrato e non potrà essere modificato durante il recupero. Minimo 10 caratteri, massimo 72 byte UTF-8 per la password. Dopo la conferma, accedere con username e password su qualsiasi dispositivo. Se l'email non è associata al bilancio, non sarà possibile attivare un profilo. Se non arriva il codice, controllare spam e Auth Logs/SMTP; attendere almeno 60 secondi per reinviare. Non condividere OTP o password.

Se erano presenti dati soltanto nella v1.4 locale, importarli una sola volta dal proprio backup dopo aver controllato i dati cloud. L'importazione sostituisce i dati, non li unisce.

## Test e limiti

Test automatici Node: `node tests/test.mjs`, `node tests/login.test.mjs` (legacy), `node tests/backend.test.mjs`, `node --experimental-strip-types tests/edge.test.mjs` (Node 22+). I test del backend e della funzione usano risposte simulate, non un progetto reale. Il test nel browser Chromium non è stato completato perché l'ambiente ha bloccato la navigazione. Invio reale SMTP, configurazione Auth, RLS e collaudo PWA/dispositivi sono da verificare. Nessuna modifica applicata automaticamente al repository o al progetto Supabase.

La connessione Internet è necessaria; l'amministratore del progetto mantiene il controllo dei dati e degli account, non è cifratura end-to-end. Nessuna password nel sorgente, token solo in memoria, niente cache delle risposte API. Gli aggiornamenti della PWA non cancellano i dati locali.

## Fonti ufficiali
- https://supabase.com/docs/guides/auth/auth-smtp
- https://supabase.com/docs/guides/auth/auth-email-templates
- https://supabase.com/docs/reference/javascript/auth-resetpasswordforemail
- https://supabase.com/docs/guides/auth/passwords
- https://supabase.com/docs/guides/functions/quickstart-dashboard
- https://supabase.com/docs/guides/functions/secrets
- https://supabase.com/docs/guides/database/postgres/row-level-security
- https://support.google.com/mail/answer/185833
