// Unico punto di accesso persistente. Le funzioni sono asincrone per facilitare
// un futuro backend HTTP. Il resto dell'app non usa mai localStorage.
import { dataISO, leggiData, chiavePeriodo } from './periodi.js';
import { CATEGORIE } from './config.js';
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
export function creaStorage(profilo, provider=globalThis.localStorage) {
  async function carica(){const raw=provider.getItem(profilo.chiaveStorage);if(raw===null){const d=vuoto(profilo);await salva(d);return d;}return valida(JSON.parse(raw),profilo);}
  async function salva(d){const pulito=valida(d,profilo);provider.setItem(profilo.chiaveStorage,JSON.stringify(pulito));return pulito;}
  async function elenca(){return (await carica()).movimenti;}
  async function esporta(d){const copia=valida(d,profilo);copia.ultimoBackup=dataISO();return {json:JSON.stringify(copia,null,2),dati:copia};}
  async function leggiBackup(json){return valida(JSON.parse(json),profilo);}
  async function importa(d){const copia=valida(d,profilo);copia.ultimoBackup=dataISO();return salva(copia);}
  // Preferenza grafica locale, separata dai dati finanziari e dai backup.
  const chiaveTema=profilo.chiaveStorage+':tema';
  function leggiTema(){try{const t=provider.getItem(chiaveTema);return ['chiaro','scuro'].includes(t)?t:null;}catch{return null;}}
  function salvaTema(t){if(!['chiaro','scuro'].includes(t))return false;try{provider.setItem(chiaveTema,t);return true;}catch{return false;}}
  return {carica,salva,elenca,esporta,leggiBackup,importa,leggiTema,salvaTema};
}
