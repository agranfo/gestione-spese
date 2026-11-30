# Spese di coppia v2.1 – account personali

Aggiornamento per il progetto v2.0 già configurato. Mantiene i saldi, i periodi, lo storico e le autorizzazioni RLS. Il login usa username senza distinguere maiuscole e minuscole e password dedicate all'app, gestite da Supabase Auth. Nessuna password nel codice o nelle query SQL.

## Aggiornamento di un progetto v2.0
1. Conservare i backup JSON dei due profili e non cancellare i dati locali delle versioni precedenti.
2. In Supabase > Authentication > Users > Add user > Create user, creare due nuovi utenti confermati con gli alias `agranfo@spese-coppia.example.com` e `giulia@spese-coppia.example.com`. Scegliere password iniziali distinte e robuste, da comunicare privatamente. Sono indirizzi segnaposto non recapitabili, non credenziali amministrative. Lasciare le registrazioni pubbliche disabilitate; il provider email/password deve restare attivo.
3. Nel SQL Editor eseguire `supabase/migrazione-v2.1.sql` (non rieseguire schema.sql o associa-utenti.sql). La transazione aggiorna soltanto user_id delle due righe esistenti; dati e revisioni non sono modificati. Verificare che le due associazioni siano corrette. Se manca una riga, un account non è confermato o le associazioni sono incrociate, la transazione fallisce senza modificare i bilanci. Non cancellare i vecchi utenti prima del collaudo.
4. Nelle impostazioni di sicurezza Auth, abilitare Require current password when changing password, se disponibile. Per gli alias non recapitabili non usare recupero o verifica via email; se è attiva la richiesta di ri-autenticazione per sessioni non recenti, uscire e rientrare prima del cambio password.
5. Estrarre il pacchetto nella cartella del repository. Il file `js/supabase-config.js` non è incluso intenzionalmente: mantenere quello già configurato. Il file `js/supabase-config.example.js` è solo un modello, non utilizzato a runtime. Se manca la configurazione reale, copiarvi il modello e inserire URL e publishable key (mai sb_secret, service_role o password).
6. git status, git add ., git commit, git push. Verificare il deployment; usare il pulsante Aggiorna della PWA o una nuova sessione in incognito, senza cancellare i dati locali.
7. Accedere come Agranfo e Giulia con le password iniziali; in Backup > Account personale > Cambia password ciascuno sceglie la propria password. Dopo il cambio rientrare con la nuova password. Verificare entrambi i profili anche da telefono, i saldi e la sincronizzazione.

## Limiti
- Non è una registrazione pubblica: gli username sono due alias predefiniti. Le password sono individuali, modificabili dall'app, e gli account sono distinti da quelli di amministrazione Supabase e PostgreSQL. Non sincronizza credenziali o dati locali v1.4 automaticamente; importare un backup solo se necessario, perché sostituisce i dati server.
- Gli alias non sono caselle email reali. Se si dimentica la password, occorre un reset amministrativo tramite Supabase Auth Admin, senza cambiare l'ID utente. Non inviare email agli alias. L'amministratore del progetto mantiene il controllo del backend e può accedere ai dati; non è cifratura end-to-end.
- L'accesso e le scritture richiedono Internet. La sessione vive in memoria e il login si ripete dopo una ricarica. Le API non vengono memorizzate nella cache PWA. La revisione impedisce sovrascritture concorrenti; non esiste merge automatico.
- I test automatici coprono la logica finanziaria, l'archivio locale precedente, il backend REST simulato, il cambio password e l'isolamento nel simulatore. Autenticazione reale, RLS e collaudo browser/dispositivi sono da verificare sul progetto dell'utente.

## Documentazione
- https://supabase.com/docs/guides/auth/passwords
- https://supabase.com/docs/guides/auth/password-security
- https://supabase.com/docs/reference/javascript/auth-admin-createuser
- https://supabase.com/docs/guides/database/postgres/row-level-security
- https://supabase.com/docs/guides/getting-started/api-keys
