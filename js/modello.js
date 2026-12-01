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
// Il trasferimento è un solo movimento: addebito sul principale e accredito sui risparmi.
// I saldi dei conti non dipendono dal periodo visualizzato.
export function contoRisparmi(dati,oggi=dataISO()) {
  const iniziali=dati.risparmiIniziali??0;
  const movimenti=dati.movimenti.filter(m=>m.tipo==='risparmio').sort((a,b)=>b.data.localeCompare(a.data));
  const accantonati=movimenti.filter(m=>m.data<=oggi).reduce((s,m)=>s+m.importo,0);
  return {iniziali,accantonati,totale:iniziali+accantonati,movimenti};
}
export function saldiConti(dati,giorno,oggi=dataISO()) {
  const iniziale=dati.principaleIniziale??0;
  let principale=iniziale;
  for(const m of dati.movimenti) {
    if(m.data>oggi)continue;
    principale+=m.tipo==='entrata'?m.importo:-m.importo;
  }
  // Una ricorrenza marcata pagata nel periodo attuale o precedente è già addebitata,
  // anche se la scadenza nominale è futura (non registriamo la data effettiva del pagamento).
  const corrente=chiavePeriodo(oggi,giorno);
  for(const k of Object.keys(dati.pagamenti)) {
    if(k>corrente)continue;
    for(const f of fissePeriodo(dati,k,giorno))if(f.pagata)principale-=f.importo;
  }
  return {principale,risparmi:contoRisparmi(dati,oggi).totale};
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

// Riassegna le ricorrenze al nuovo calendario usando le loro scadenze civili.
// Se una revisione storica cambierebbe le occorrenze o il saldo, non si scrive nulla.
export function ricalcolaPeriodo(dati,vecchio,nuovo,oggi=dataISO()) {
  if(![vecchio,nuovo].every(g=>Number.isInteger(g)&&g>=1&&g<=28))throw Error('Scegli un giorno da 1 a 28.');
  const d=JSON.parse(JSON.stringify(dati));
  if(vecchio===nuovo)return d;
  const incompatibile=()=>{throw Error('Cambio periodo non applicabile senza alterare alcune scadenze o pagamenti storici. Nessun dato modificato.');};
  for(const f of d.fisse){
    const orig=[...f.versioni].sort((a,b)=>a.dal.localeCompare(b.dal));
    const dest=orig.map(v=>({...v,dal:chiavePeriodo(scadenza(v.dal,vecchio,v.giorno),nuovo)}));
    for(let i=1;i<orig.length;i++){
      if(dest[i].dal<=dest[i-1].dal)incompatibile();
      // Per un segmento attivo, l'ultima scadenza prima della prossima revisione
      // deve rimanere l'ultima anche dopo il cambio. Con giorni di inizio <=28
      // lo spostamento del mese è costante per tutta ciascuna versione.
      if(orig[i-1].attiva){
        const ultima=scadenza(spostaPeriodo(orig[i].dal,-1,vecchio),vecchio,orig[i-1].giorno);
        if(chiavePeriodo(ultima,nuovo)!==spostaPeriodo(dest[i].dal,-1,nuovo))incompatibile();
      }
    }
    f.versioni=dest;
  }
  d.pagamenti={};
  for(const [k,ps] of Object.entries(dati.pagamenti))for(const [id,pagato] of Object.entries(ps)){
    const f=dati.fisse.find(x=>x.id===id),v=f&&versioneVoce(f,k);
    if(!v){if(pagato)incompatibile();continue;}
    const data=scadenza(k,vecchio,v.giorno),dest=chiavePeriodo(data,nuovo);
    const nuovoF=d.fisse.find(x=>x.id===id),nv=versioneVoce(nuovoF,dest);
    if(!nv||nv.attiva!==v.attiva||nv.importo!==v.importo||nv.giorno!==v.giorno)incompatibile();
    d.pagamenti[dest]??={};
    if(Object.hasOwn(d.pagamenti[dest],id))incompatibile();
    d.pagamenti[dest][id]=pagato;
    if(pagato&&v.attiva&&(k<=chiavePeriodo(oggi,vecchio))!==(dest<=chiavePeriodo(oggi,nuovo)))incompatibile();
  }
  const a=saldiConti(dati,vecchio,oggi),b=saldiConti(d,nuovo,oggi);
  if(a.principale!==b.principale||a.risparmi!==b.risparmi)incompatibile();
  if(Object.hasOwn(d,'giornoInizioBackup'))d.giornoInizioBackup=nuovo;
  return d;
}
