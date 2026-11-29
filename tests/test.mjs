import assert from 'node:assert/strict';
import {PROFILI} from '../js/config.js';
import {chiavePeriodo,intervallo,scadenza,centesimi,spostaPeriodo} from '../js/periodi.js';
import {riepilogo,impostaVersione,periodiStorico} from '../js/modello.js';
import {creaStorage,vuoto} from '../js/storage.js';
const a=PROFILI.andrea,g=PROFILI.giulia;
assert.equal(chiavePeriodo('2026-01-09',10),'2025-12-10');
assert.equal(chiavePeriodo('2026-01-10',10),'2026-01-10');
assert.equal(intervallo('2026-12-10',10).fine,'2027-01-09');
assert.equal(intervallo('2024-02-01',1).fine,'2024-02-29');
assert.equal(intervallo('2026-02-01',1).fine,'2026-02-28');
assert.equal(scadenza('2024-02-10',10,31),'2024-02-29');
assert.equal(scadenza('2026-02-10',10,31),'2026-02-28');
assert.equal(scadenza('2026-12-10',10,5),'2027-01-05');
assert.equal(scadenza('2026-02-01',1,31),'2026-02-28');
assert.equal(spostaPeriodo('2026-01-10',-1,10),'2025-12-10');
assert.equal(centesimi('19,99'),1999);assert.throws(()=>centesimi('1,001'));
// Controllo sistematico: ciascuna scadenza 1–31 cade una sola volta nel periodo.
for(let y=2023;y<=2028;y++)for(let m=1;m<=12;m++)for(const p of [a,g]){
  const k=`${y}-${String(m).padStart(2,'0')}-${String(p.giornoInizio).padStart(2,'0')}`;
  for(let n=1;n<=31;n++)assert.equal(chiavePeriodo(scadenza(k,p.giornoInizio,n),p.giornoInizio),k);
}
const d=vuoto(a);d.movimenti=[{id:'m1',tipo:'entrata',importo:200000,categoria:'Stipendio',data:'2026-02-10',nota:''},{id:'m2',tipo:'uscita',importo:10000,categoria:'Spesa',data:'2026-03-09',nota:''},{id:'m3',tipo:'risparmio',importo:30000,categoria:'Risparmi',data:'2026-02-11',nota:''}];
d.fisse=[{id:'f1',versioni:[{dal:'2026-02-10',attiva:true,nome:'Affitto',categoria:'Affitto',giorno:5,importo:90000}]}];
let r=riepilogo(d,'2026-02-10',10);assert.equal(r.saldo,160000);assert.equal(r.previsto,70000);d.pagamenti['2026-02-10']={f1:true};r=riepilogo(d,'2026-02-10',10);assert.equal(r.saldo,70000);assert.equal(r.uscite,100000);assert.equal(r.categorie.Affitto,90000);
impostaVersione(d.fisse[0],{...d.fisse[0].versioni[0],dal:'2026-03-10',importo:95000});assert.equal(riepilogo(d,'2026-02-10',10).uscite,100000);assert.equal(riepilogo(d,'2026-03-10',10).daPagare,95000);
impostaVersione(d.fisse[0],{...d.fisse[0].versioni[1],dal:'2026-04-10',attiva:false});assert.equal(riepilogo(d,'2026-04-10',10).daPagare,0);assert.equal(periodiStorico(d,10,'2026-04-10').length,3);
const map=new Map(),provider={getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)};
const sa=creaStorage(a,provider),sg=creaStorage(g,provider);await sa.salva(d);assert.equal((await sg.carica()).movimenti.length,0);assert.equal((await sa.elenca()).length,3);const b=await sa.esporta(d);assert.equal((await sa.leggiBackup(b.json)).movimenti.length,3);await assert.rejects(()=>sg.leggiBackup(b.json));await assert.rejects(()=>sa.leggiBackup('{"versione":2}'));await sa.importa(await sa.leggiBackup(b.json));assert.equal((await sa.carica()).movimenti.length,3);console.log('OK: periodi, scadenze (4.464 casi), somme, revisioni, isolamento e backup.');
