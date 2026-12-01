// Unico punto di accesso persistente. Le funzioni sono asincrone per facilitare
// un futuro backend HTTP. Il resto dell'app non usa mai localStorage.
import { dataISO, leggiData, chiavePeriodo } from './periodi.js';
import { CATEGORIE, PROFILI } from './config.js';
export const VERSIONE_SCHEMA=3;
const clone=x=>JSON.parse(JSON.stringify(x));
const obj=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const assert=(ok,msg)=>{if(!ok)throw Error(`Dati non validi: ${msg}`);};
const testo=(s,max)=>typeof s==='string'&&s.length<=max;
const idValido=s=>typeof s==='string'&&/^[a-zA-Z0-9_-]{1,100}$/.test(s)&&!['__proto__','constructor','prototype'].includes(s);
const importo=n=>Number.isSafeInteger(n)&&n>0&&n<=999999999;
const categoria=s=>CATEGORIE.some(c=>c[0]===s);
const data=s=>{leggiData(s);return true;};
const periodo=(s,p)=>data(s)&&chiavePeriodo(s,p.giornoInizio)===s;
export function vuoto(p) {return {versione:VERSIONE_SCHEMA,profilo:p.id,creatoIl:dataISO(),ultimoBackup:null,principaleIniziale:0,risparmiIniziali:0,movimenti:[],fisse:[],pagamenti:{}};}
export function valida(d,p) {
  // Migrazione v1/v2: nessun movimento viene duplicato o cancellato.
  if(obj(d)&&d.versione===1)d={...d,versione:2,risparmiIniziali:0};
  if(obj(d)&&d.versione===2)d={...d,versione:VERSIONE_SCHEMA,principaleIniziale:0};
  assert(obj(d)&&d.versione===VERSIONE_SCHEMA,'versione dello schema non supportata');
  assert(Number.isSafeInteger(d.principaleIniziale)&&Math.abs(d.principaleIniziale)<=999999999,'saldo iniziale conto principale');
  assert(d.risparmiIniziali===0||importo(d.risparmiIniziali),'saldo iniziale risparmi');
  assert(d.profilo===p.id,'il backup appartiene a un altro profilo');
  assert(d.giornoInizioBackup===undefined||d.giornoInizioBackup===p.giornoInizio,'il backup usa un periodo diverso: ripristina prima il giorno di inizio originale');
  assert(data(d.creatoIl)&&(d.ultimoBackup===null||data(d.ultimoBackup)),'date di sistema');
  assert(Array.isArray(d.movimenti)&&Array.isArray(d.fisse)&&obj(d.pagamenti),'struttura');
  const ids=new Set();
  for(const m of d.movimenti){
    assert(obj(m)&&idValido(m.id)&&!ids.has(m.id),'ID movimento');ids.add(m.id);
    assert(['entrata','uscita','risparmio'].includes(m.tipo)&&importo(m.importo)&&data(m.data)&&testo(m.nota,500),'movimento');
    assert(m.tipo==='uscita'?categoria(m.categoria):testo(m.categoria,80),'categoria movimento');
  }
  const fids=new Set();
  for(const f of d.fisse){
    assert(obj(f)&&idValido(f.id)&&!fids.has(f.id)&&!ids.has(f.id),'ID ricorrenza');fids.add(f.id);
    assert(Array.isArray(f.versioni)&&f.versioni.length>0,'versioni ricorrenza');const ks=new Set();
    for(const v of f.versioni){
      assert(obj(v)&&periodo(v.dal,p)&&!ks.has(v.dal)&&typeof v.attiva==='boolean','periodo ricorrenza');ks.add(v.dal);
      assert(testo(v.nome,80)&&v.nome.trim().length>0&&categoria(v.categoria)&&importo(v.importo)&&Number.isInteger(v.giorno)&&v.giorno>=1&&v.giorno<=31,'ricorrenza');
    }
  }
  for(const [k,ps] of Object.entries(d.pagamenti)){
    assert(periodo(k,p)&&obj(ps),'periodo pagamento');
    for(const [id,pagato] of Object.entries(ps)) assert(fids.has(id)&&typeof pagato==='boolean','stato pagamento');
  }
  return clone(d);
}
export function creaStorage(profilo, provider=globalThis.localStorage, preferenze=provider) {
  async function carica(){const raw=await provider.getItem(profilo.chiaveStorage);if(raw===null){const d=vuoto(profilo);await salva(d);return d;}return valida(JSON.parse(raw),profilo);}
  async function salva(d){const pulito=valida(d,profilo);await provider.setItem(profilo.chiaveStorage,JSON.stringify(pulito));return pulito;}
  async function elenca(){return (await carica()).movimenti;}
  async function esporta(d){const copia=valida(d,profilo);copia.ultimoBackup=dataISO();copia.giornoInizioBackup=profilo.giornoInizio;return {json:JSON.stringify(copia,null,2),dati:copia};}
  async function leggiBackup(json){return valida(JSON.parse(json),profilo);}
  async function importa(d){const copia=valida(d,profilo);copia.ultimoBackup=dataISO();return salva(copia);}
  // Preferenza grafica locale, separata dai dati finanziari e dai backup.
  const chiaveTema=profilo.chiaveStorage+':tema';
  function leggiTema(){try{const t=preferenze.getItem(chiaveTema);return ['chiaro','scuro'].includes(t)?t:null;}catch{return null;}}
  function salvaTema(t){if(!['chiaro','scuro'].includes(t))return false;try{preferenze.setItem(chiaveTema,t);return true;}catch{return false;}}
  return {carica,salva,elenca,esporta,leggiBackup,importa,leggiTema,salvaTema};
}

// Account locali: un profilo è una cassaforte cifrata, non un account remoto.
// La chiave deriva dalla password e resta solo in memoria nella pagina sbloccata.
const BUSTA='spese-coppia-cifrato-v1', ITERAZIONI=600000;
const enc=new TextEncoder(), dec=new TextDecoder();
const b64=bytes=>{let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s);};
const un64=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
const casuale=n=>globalThis.crypto.getRandomValues(new Uint8Array(n));
const usernameValido=u=>typeof u==='string'&&/^[a-z0-9._-]{3,40}$/.test(u);
const normalizza=u=>String(u).trim().toLowerCase();
const profili=Object.values(PROFILI);
function leggiBusta(raw){if(raw===null)return null;const d=JSON.parse(raw);return d?.tipo===BUSTA?d:null;}
function verificaBusta(b,p){
  if(!b||b.profilo!==p.id||!usernameValido(b.username)||b.iterazioni!==ITERAZIONI||un64(b.sale).length!==16||un64(b.iv).length!==12||un64(b.cifrato).length<16)throw Error('Archivio cifrato non valido.');
  return b;
}
function aad(b){return enc.encode(JSON.stringify([BUSTA,b.profilo,b.username,b.sale,b.iterazioni]));}
async function deriva(password,sale){
  if(!globalThis.crypto?.subtle)throw Error('La cifratura richiede HTTPS o localhost.');
  const base=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveKey']);
  return crypto.subtle.deriveKey({name:'PBKDF2',salt:un64(sale),iterations:ITERAZIONI,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt']);
}
async function sigilla(d,b,key){
  const iv=casuale(12);
  const cifrato=await crypto.subtle.encrypt({name:'AES-GCM',iv,additionalData:aad(b)},key,enc.encode(JSON.stringify(d)));
  return JSON.stringify({...b,iv:b64(iv),cifrato:b64(new Uint8Array(cifrato))});
}
async function apriBusta(raw,p,key){
  const b=verificaBusta(leggiBusta(raw),p);
  const bytes=await crypto.subtle.decrypt({name:'AES-GCM',iv:un64(b.iv),additionalData:aad(b)},key,un64(b.cifrato));
  return valida(JSON.parse(dec.decode(bytes)),p);
}
// Web Locks serializza le scritture fra schede nei browser compatibili.
// Il confronto con la versione letta impedisce comunque di sovrascrivere una modifica nota.
async function esclusivo(fn){return globalThis.navigator?.locks?.request? navigator.locks.request('spese-coppia:scritture',fn):fn();}
export function statoAccount(provider=globalThis.localStorage){
  return profili.map(p=>({id:p.id,nome:p.nome,registrato:!!leggiBusta(provider.getItem(p.chiaveStorage))}));
}
function sessione(p,provider,key,raw){
  let atteso=raw;
  // Adattatore cifrato: riutilizza la stessa validazione, backup e API dell'app.
  const cifrato={
    async getItem(k){
      if(k!==p.chiaveStorage)throw Error('Accesso non consentito');
      const corrente=provider.getItem(k);
      if(corrente!==atteso)throw Error('Dati modificati in un’altra scheda. Esci e accedi di nuovo.');
      return JSON.stringify(await apriBusta(corrente,p,key));
    },
    async setItem(k,valore){
      if(k!==p.chiaveStorage)throw Error('Accesso non consentito');
      const nuovo=await sigilla(valida(JSON.parse(valore),p),verificaBusta(leggiBusta(atteso),p),key);
      await esclusivo(()=>{
        if(provider.getItem(k)!==atteso)throw Error('Dati modificati in un’altra scheda. Esci e accedi di nuovo.');
        provider.setItem(k,nuovo);atteso=nuovo;
      });
    }
  };
  return {profilo:p,storage:creaStorage(p,cifrato,provider)};
}
export async function registraAccount(id,username,password,provider=globalThis.localStorage){
  const p=profili.find(p=>p.id===id);username=normalizza(username);
  if(!p||!usernameValido(username))throw Error('Username: da 3 a 40 caratteri, lettere, numeri, punto, trattino o underscore.');
  if(typeof password!=='string'||password.length<12||password.length>256)throw Error('Scegli una password di almeno 12 caratteri (massimo 256).');
  const raw=provider.getItem(p.chiaveStorage);
  if(leggiBusta(raw))throw Error('Questo profilo è già registrato. Accedi con le credenziali esistenti.');
  // Conserva tutti i dati preesistenti. Una sola scrittura sostituisce il JSON in chiaro
  // con la busta cifrata; se la scrittura fallisce, il JSON originale resta intatto.
  const d=raw===null?vuoto(p):valida(JSON.parse(raw),p);
  const b={tipo:BUSTA,profilo:p.id,username,sale:b64(casuale(16)),iterazioni:ITERAZIONI};
  const key=await deriva(password,b.sale), nuovo=await sigilla(d,b,key);
  await esclusivo(()=>{
    if(provider.getItem(p.chiaveStorage)!==raw)throw Error('Profilo modificato nel frattempo. Riprova.');
    if(profili.some(x=>leggiBusta(provider.getItem(x.chiaveStorage))?.username===username))throw Error('Username già utilizzato in questo browser.');
    provider.setItem(p.chiaveStorage,nuovo);
  });
  return sessione(p,provider,key,nuovo);
}
export async function accediAccount(username,password,provider=globalThis.localStorage){
  username=normalizza(username);
  if(!usernameValido(username)||typeof password!=='string'||password.length>256)throw Error('Username o password non validi.');
  for(const p of profili){
    const raw=provider.getItem(p.chiaveStorage), b=leggiBusta(raw);
    if(b?.username!==username)continue;
    try{
      verificaBusta(b,p);const key=await deriva(password,b.sale);
      await apriBusta(raw,p,key);
      return sessione(p,provider,key,raw);
    }catch{throw Error('Username o password non validi, oppure archivio danneggiato.');}
  }
  throw Error('Username o password non validi. Se sei su un nuovo dispositivo, registra il profilo e importa il backup.');
}
