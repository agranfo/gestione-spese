import assert from 'node:assert/strict';
import {vuoto,valida} from '../js/storage.js';
import {PROFILI,profiloServer} from '../js/config.js';
import {chiavePeriodo,scadenza,spostaPeriodo,intervallo} from '../js/periodi.js';
import {ricalcolaPeriodo,fissePeriodo,saldiConti,riepilogo} from '../js/modello.js';
const p=PROFILI.andrea;
const v={dal:'2026-02-10',nome:'Affitto',attiva:true,categoria:'Affitto',giorno:5,importo:40000};
const d=vuoto(p);d.principaleIniziale=100000;d.risparmiIniziali=30000;
d.movimenti=[{id:'m1',tipo:'entrata',categoria:'Stipendio',importo:200000,data:'2026-02-10',nota:''}];
d.fisse=[{id:'f',versioni:[v,{...v,dal:'2026-04-10',importo:45000}]}];
d.pagamenti={'2026-02-10':{f:true},'2026-03-10':{f:false}};
d.giornoInizioBackup=10;
const snapshot=JSON.stringify(d),n=ricalcolaPeriodo(d,10,20,'2026-06-15');
assert.equal(JSON.stringify(d),snapshot);assert.deepEqual(n.movimenti,d.movimenti);
assert.equal(n.giornoInizioBackup,20);assert.equal(n.fisse[0].versioni[0].dal,'2026-02-20');
assert.equal(n.pagamenti['2026-02-20'].f,true);assert.equal(n.pagamenti['2026-03-20'].f,false);
assert.deepEqual(saldiConti(d,10,'2026-06-15'),saldiConti(n,20,'2026-06-15'));
assert.equal(riepilogo(n,'2026-01-20',20).entrate,200000);valida(n,{...p,giornoInizio:20});
assert.throws(()=>valida(d,{...p,giornoInizio:20}),/periodo diverso/);
assert.equal(profiloServer({profilo:'andrea',giorno_inizio:20},'a').giornoInizio,20);
assert.equal(PROFILI.andrea.giornoInizio,10);
assert.equal(intervallo('2028-02-01',1).fine,'2028-02-29');
assert.throws(()=>ricalcolaPeriodo(d,10,29),/giorno/);
// Per scadenza fissa il giorno civile resta invariato per ogni coppia di periodi.
let count=0;
for(let old=1;old<=28;old++)for(let next=1;next<=28;next++)for(let due=1;due<=31;due++){
  const profile={...p,giornoInizio:old},x=vuoto(profile);
  const key=chiavePeriodo('2028-02-20',old);
  x.fisse=[{id:'f',versioni:[{...v,dal:key,giorno:due}]}];
  const y=ricalcolaPeriodo(x,old,next,'2028-04-15');
  for(let i=0;i<3;i++){
    const k=spostaPeriodo(key,i,old),date=scadenza(k,old,due),nk=chiavePeriodo(date,next);
    assert.equal(fissePeriodo(y,nk,next)[0].data,date);
  }
  count++;
}
const bad=vuoto(p);bad.fisse=[{id:'f',versioni:[{...v,giorno:25},{...v,dal:'2026-03-10',giorno:15}]}];
// 25 febbraio e 15 marzo cadono entrambi nello stesso periodo 20 febbraio–19 marzo.
assert.throws(()=>ricalcolaPeriodo(bad,10,20,'2026-06-15'),/Nessun dato modificato/);
const future=vuoto(p);future.fisse=[{id:'f',versioni:[{...v,giorno:25}]}];future.pagamenti={'2026-02-10':{f:true}};
assert.throws(()=>ricalcolaPeriodo(future,10,20,'2026-02-15'),/Nessun dato modificato/);
console.log(`OK: ${count} combinazioni di cambio periodo, scadenze, anno bisestile, saldi, backup e blocco conflitti.`);
