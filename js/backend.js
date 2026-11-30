// Adattatore REST: token solo in memoria, niente SDK o segreti amministrativi.
import { SUPABASE_URL, SUPABASE_KEY } from './supabase-config.js';
import { PROFILI } from './config.js';
import { creaStorage, valida } from './storage.js';

export function creaBackend({url=SUPABASE_URL,key=SUPABASE_KEY,fetcher=globalThis.fetch,preferenze=globalThis.localStorage}={}) {
  const base=url.replace(/\/$/,'');
  function configurato(){return /^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(base)&&/^sb_publishable_[A-Za-z0-9_-]+$/.test(key);}
  async function richiesta(path,{method='GET',body,token,headers={}}={}) {
    if(!configurato())throw Error('Backend non configurato. Completa js/supabase-config.js.');
    let r;
    try{r=await fetcher(base+path,{method,headers:{apikey:key,...(token?{Authorization:`Bearer ${token}`} : {}),...(body===undefined?{}:{'Content-Type':'application/json'}),...headers},...(body===undefined?{}:{body:JSON.stringify(body)}),cache:'no-store',signal:AbortSignal.timeout(20000)});}
    catch{throw Error('Connessione al backend non disponibile. Riprova quando sei online.');}
    const raw=await r.text();let data=null;try{data=raw?JSON.parse(raw):null;}catch{throw Error('Risposta del backend non valida.');}
    if(!r.ok){const e=Error(r.status===401?'Sessione scaduta o credenziali errate. Accedi nuovamente.':r.status===403?'Accesso non autorizzato.':`Richiesta al backend non riuscita (${r.status}).`);e.status=r.status;throw e;}
    return data;
  }
  async function accedi(email,password){
    const auth=await richiesta('/auth/v1/token?grant_type=password',{method:'POST',body:{email,password}});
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
    async function leggi(){const rows=await richiesta(endpoint+'&select=profilo,dati,revisione',{token:await token()});if(!Array.isArray(rows)||rows.length!==1)throw Error('Account non associato a un profilo. Contatta l’amministratore.');return rows[0];}
    const prima=await leggi(), p=PROFILI[prima.profilo];
    if(!p)throw Error('Profilo non valido.');
    let revisione=prima.revisione, iniziale=prima;
    const provider={
      async getItem(k){if(k!==p.chiaveStorage)throw Error('Accesso non consentito.');const r=iniziale??await leggi();iniziale=null;if(r.profilo!==p.id)throw Error('Profilo non valido.');revisione=r.revisione;return r.dati===null?null:JSON.stringify(valida(r.dati,p));},
      async setItem(k,v){if(k!==p.chiaveStorage)throw Error('Accesso non consentito.');const d=valida(JSON.parse(v),p);const next=revisione+1;
        const rows=await richiesta(endpoint+'&revisione=eq.'+revisione+'&select=revisione',{method:'PATCH',token:await token(),body:{dati:d,revisione:next},headers:{Prefer:'return=representation'}});
        if(!Array.isArray(rows)||rows.length!==1||rows[0].revisione!==next)throw Error('I dati sono cambiati su un altro dispositivo. Aggiorna i dati e ripeti la modifica.');
        revisione=next;
      }
    };
    const storage=creaStorage(p,provider,preferenze);
    storage.logout=async()=>{try{await richiesta('/auth/v1/logout?scope=local',{method:'POST',token:await token()});}finally{chiusa=true;session=null;}};
    return {profilo:p,storage};
  }
  return {accedi,configurato};
}
