import { chiavePeriodo, scadenza, spostaPeriodo, dataISO } from './periodi.js';
// Versioni delle ricorrenze: la modifica ha effetto dal periodo selezionato,
// senza riscrivere i periodi precedenti. Una versione inattiva interrompe la ricorrenza.
export function versioneVoce(voce,k) {
  return voce.versioni.filter(v=>v.dal<=k).sort((a,b)=>b.dal.localeCompare(a.dal))[0];
}
export function fissePeriodo(dati,k,giorno) {
  return dati.fisse.flatMap(f=>{
    const v=versioneVoce(f,k); if(!v?.attiva) return [];
    return [{...v,id:f.id,data:scadenza(k,giorno,v.giorno),pagata:!!dati.pagamenti[k]?.[f.id]}];
  }).sort((a,b)=>a.data.localeCompare(b.data));
}
export function riepilogo(dati,k,giorno) {
  const movimenti=dati.movimenti.filter(m=>chiavePeriodo(m.data,giorno)===k).sort((a,b)=>b.data.localeCompare(a.data));
  const fisse=fissePeriodo(dati,k,giorno);
  const somma=a=>a.reduce((s,x)=>s+x.importo,0);
  const entrate=somma(movimenti.filter(m=>m.tipo==='entrata'));
  const risparmi=somma(movimenti.filter(m=>m.tipo==='risparmio'));
  const variabili=movimenti.filter(m=>m.tipo==='uscita');
  const pagate=fisse.filter(f=>f.pagata), pendenti=fisse.filter(f=>!f.pagata);
  const uscite=somma(variabili)+somma(pagate), daPagare=somma(pendenti), saldo=entrate-uscite-risparmi;
  const categorie={};
  for(const x of [...variabili,...pagate]) categorie[x.categoria]=(categorie[x.categoria]||0)+x.importo;
  return {movimenti,fisse,entrate,risparmi,uscite,daPagare,saldo,previsto:saldo-daPagare,categorie};
}
export function impostaVersione(voce,v) {
  voce.versioni=voce.versioni.filter(x=>x.dal!==v.dal).concat(v).sort((a,b)=>a.dal.localeCompare(b.dal));
}
export function periodiStorico(dati,giorno,oggi=dataISO()) {
  const corrente=chiavePeriodo(oggi,giorno);
  const keys=[corrente,...dati.movimenti.map(m=>chiavePeriodo(m.data,giorno)),...dati.fisse.flatMap(f=>f.versioni.map(v=>v.dal)),...Object.keys(dati.pagamenti)].sort();
  const out=[]; for(let k=keys[0];k<=keys.at(-1);k=spostaPeriodo(k,1,giorno)) out.push(k);
  return out.reverse();
}
