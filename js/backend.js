// Adattatore REST: token solo in memoria, niente SDK o segreti amministrativi.
import { SUPABASE_URL, SUPABASE_KEY } from './supabase-config.js';
import { profiloServer } from './config.js';
import { creaStorage, valida } from './storage.js';
import { ricalcolaPeriodo } from './modello.js';

// Il nome utente è un alias privato associato al bilancio nel database.
export function normalizzaUsername(username){
  const u=String(username).trim().toLowerCase();
  if(!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(u))throw Error('Username: da 3 a 40 caratteri, lettere, numeri, punti, trattini o underscore.');
  return u;
}
export function normalizzaCodice(value){
  const code=String(value).replace(/\s/g,'');
  if(!/^\d{6}$/.test(code))throw Error('Inserisci il codice di 6 cifre ricevuto via email.');
  return code;
}
export function verificaNuovaPassword(password){
  if(typeof password!=='string'||[...password].length<10||new TextEncoder().encode(password).length>72)
    throw Error('Usa almeno 10 caratteri e non superare 72 byte UTF-8.');
}
export function creaBackend({url=SUPABASE_URL,key=SUPABASE_KEY,fetcher=globalThis.fetch,preferenze=globalThis.localStorage}={}) {
  const base=url.replace(/\/$/,'');
  function configurato(){return /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(base)&&/^sb_publishable_[A-Za-z0-9_-]+$/.test(key);}
  async function richiesta(path,{method='GET',body,token,headers={}}={}) {
    if(!configurato())throw Error('Backend non configurato. Completa js/supabase-config.js.');
    let r;
    try{r=await fetcher(base+path,{method,headers:{apikey:key,...(token?{Authorization:`Bearer ${token}`} : {}),...(body===undefined?{}:{'Content-Type':'application/json'}),...headers},...(body===undefined?{}:{body:JSON.stringify(body)}),cache:'no-store',signal:AbortSignal.timeout(20000)});}
    catch{throw Error('Connessione al backend non disponibile. Riprova quando sei online.');}
    const raw=await r.text();let data=null;try{data=raw?JSON.parse(raw):null;}catch{throw Error('Risposta del backend non valida.');}
    if(!r.ok){
      const messages={backend_not_configured:'Servizio di login non configurato. Contatta l’amministratore.',backend_unavailable:'Servizio di login temporaneamente non disponibile.',otp_expired:'Codice scaduto o non valido. Richiedine uno nuovo.',validation_failed:'Controlla i dati inseriti.',username_taken:'Username già utilizzato. Scegline un altro.',invalid_credentials:'Username o password non validi.',email_not_confirmed:'Account non ancora confermato dall’amministratore.',weak_password:'Password non conforme alle impostazioni di sicurezza.',same_password:'Scegli una password diversa dalla precedente.',reauthentication_needed:'Accedi di nuovo prima di cambiare password.',reauthentication_not_valid:'Verifica di sicurezza non riuscita.',over_request_rate_limit:'Troppi tentativi. Riprova più tardi.',over_email_send_rate_limit:'Troppi tentativi. Riprova più tardi.'};
      const code=data?.error_code||data?.code;
      const msg=data?.message==='username_gia_impostato'?'Username già impostato. Ripeti il recupero per visualizzarlo.':data?.message==='username_taken'?'Username già utilizzato. Scegline un altro.':Object.hasOwn(messages,code)?messages[code]:r.status===429?'Troppi tentativi. Riprova più tardi.':r.status===401?'Sessione scaduta o credenziali errate. Accedi nuovamente.':r.status===403?'Accesso non autorizzato.':`Richiesta al backend non riuscita (${r.status}).`;
      const e=Error(msg);e.status=r.status;e.code=code;throw e;
    }
    return data;
  }
  async function accedi(username,password){
    const auth=await richiesta('/functions/v1/login-username',{method:'POST',body:{username:normalizzaUsername(username),password}});
    if(!auth?.access_token||!auth?.refresh_token||!auth?.user?.id)throw Error('Sessione non valida.');
    const uid=auth.user.id;
    let session=auth, scade=Date.now()+1000*(auth.expires_in||3600), refreshInCorso=null, chiusa=false;
    async function token(){
      if(chiusa)throw Error('Sessione chiusa.');
      if(Date.now()<scade-60000)return session.access_token;
      if(!refreshInCorso)refreshInCorso=(async()=>{
        const s=await richiesta('/auth/v1/token?grant_type=refresh_token',{method:'POST',body:{refresh_token:session.refresh_token}});
        if(!s?.access_token||!s?.refresh_token||s.user?.id!==uid)throw Error('Sessione scaduta. Accedi nuovamente.');
        session=s;scade=Date.now()+1000*(s.expires_in||3600);return s.access_token;
      })().finally(()=>{refreshInCorso=null;});
      return refreshInCorso;
    }
    const endpoint='/rest/v1/bilanci?user_id=eq.'+encodeURIComponent(uid);
    async function leggi(){const rows=await richiesta(endpoint+'&select=profilo,dati,revisione,username,giorno_inizio',{token:await token()});if(!Array.isArray(rows)||rows.length!==1)throw Error('Account non associato a un profilo. Contatta l’amministratore.');return rows[0];}
    const prima=await leggi(), p=profiloServer(prima,uid);
    if(!p)throw Error('Profilo non valido.');
    let revisione=prima.revisione, iniziale=prima;
    const provider={
      async getItem(k){if(k!==p.chiaveStorage)throw Error('Accesso non consentito.');const r=iniziale??await leggi();iniziale=null;if(r.profilo!==p.id)throw Error('Profilo non valido.');const aggiornato=profiloServer(r,uid);if(!aggiornato)throw Error('Periodo non valido.');const pulito=r.dati===null?null:valida(r.dati,aggiornato);p.giornoInizio=aggiornato.giornoInizio;revisione=r.revisione;return pulito===null?null:JSON.stringify(pulito);},
      async setItem(k,v){if(k!==p.chiaveStorage)throw Error('Accesso non consentito.');const d=valida(JSON.parse(v),p);const next=revisione+1;
        const rows=await richiesta(endpoint+'&revisione=eq.'+revisione+'&giorno_inizio=eq.'+p.giornoInizio+'&select=revisione',{method:'PATCH',token:await token(),body:{dati:d,revisione:next},headers:{Prefer:'return=representation'}});
        if(!Array.isArray(rows)||rows.length!==1||rows[0].revisione!==next)throw Error('I dati sono cambiati su un altro dispositivo. Aggiorna i dati e ripeti la modifica.');
        revisione=next;
      }
    };
    const storage=creaStorage(p,provider,preferenze);
    storage.cambiaPeriodo=async(dati,nuovo)=>{
      if(!Number.isInteger(nuovo)||nuovo<1||nuovo>28)throw Error('Scegli un giorno da 1 a 28.');
      if(nuovo===p.giornoInizio)return dati;
      const vecchio=p.giornoInizio;
      const convertito=valida(ricalcolaPeriodo(valida(dati,p),vecchio,nuovo),{...p,giornoInizio:nuovo});
      const next=revisione+1;
      const r=await richiesta('/rest/v1/rpc/cambia_periodo_personale',{method:'POST',token:await token(),body:{giorno:nuovo,giorno_atteso:vecchio,revisione_attesa:revisione,dati_nuovi:convertito}});
      if(r!==next)throw Error('I dati sono cambiati su un altro dispositivo. Aggiorna i dati e riprova.');
      revisione=next;p.giornoInizio=nuovo;iniziale=null;return convertito;
    };
    storage.cambiaPassword=async(attuale,nuova)=>{
      verificaNuovaPassword(nuova);
      if(!attuale||attuale===nuova)throw Error('Inserisci la password attuale e una nuova password diversa.');
      // Supabase verifica la password attuale; nessun dato sensibile viene salvato dal client.
      await richiesta('/auth/v1/user',{method:'PUT',token:await token(),body:{password:nuova,current_password:attuale}});
    };
    storage.logout=async()=>{try{await richiesta('/auth/v1/logout?scope=local',{method:'POST',token:await token()});}finally{chiusa=true;session=null;}};
    return {profilo:p,storage};
  }
  // Registrazione OTP e recupero sono gestiti da Supabase Auth.
  async function inviaCodice(email, registrazione=false){
    email=String(email).trim().toLowerCase();
    if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)||email.length>254)throw Error('Inserisci un indirizzo email valido.');
    await richiesta(registrazione?'/auth/v1/otp':'/auth/v1/recover',{method:'POST',body:registrazione?{email,create_user:true}:{email}});
  }
  async function verificaCodice(email,codice,registrazione=false){
    const auth=await richiesta('/auth/v1/verify',{method:'POST',body:{email:String(email).trim().toLowerCase(),token:normalizzaCodice(codice),type:registrazione?'email':'recovery'}});
    if(!auth?.access_token||!auth?.user?.id)throw Error('Sessione di verifica non valida.');
    const token=auth.access_token;
    const endpoint='/rest/v1/bilanci?user_id=eq.'+encodeURIComponent(auth.user.id)+'&select=profilo,username,giorno_inizio';
    let rows=await richiesta(endpoint,{token});
    if(Array.isArray(rows)&&rows.length===0){
      await richiesta('/rest/v1/rpc/crea_profilo_personale',{method:'POST',token,body:{}});
      rows=await richiesta(endpoint,{token});
    }
    const profilo=Array.isArray(rows)&&rows.length===1?profiloServer(rows[0],auth.user.id):null;
    if(!profilo)throw Error('Profilo non disponibile. Contatta l’amministratore.');
    const username=rows[0].username;
    const scegliPeriodo=!username&&profilo.id===auth.user.id;
    let chiusa=false;
    async function termina(){if(chiusa)return;chiusa=true;try{await richiesta('/auth/v1/logout?scope=local',{method:'POST',token});}catch{}}
    return {profilo,username,scegliPeriodo,annulla:termina,async imposta(nome,password,giorno=profilo.giornoInizio){
      if(chiusa)throw Error('Verifica terminata. Richiedi un nuovo codice.');
      verificaNuovaPassword(password);
      const u=username||normalizzaUsername(nome);
      // Riserva l'alias prima del cambio password; l'RPC non può cambiare altri profili.
      if(!username){
        if(!Number.isInteger(giorno)||giorno<1||giorno>28)throw Error('Scegli un giorno da 1 a 28.');
        await richiesta('/rest/v1/rpc/configura_profilo_personale',{method:'POST',token,body:{nuovo:u,giorno}});
      }
      await richiesta('/auth/v1/user',{method:'PUT',token,body:{password}});
      await termina();return u;
    }};
  }
  return {accedi,configurato,inviaCodice,verificaCodice};
}
