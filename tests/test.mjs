import assert from 'node:assert/strict';
import {PROFILI} from '../js/config.js';
import {chiavePeriodo,intervallo,scadenza,centesimi,spostaPeriodo} from '../js/periodi.js';
import {riepilogo,impostaVersione,periodiStorico,contoRisparmi,saldiConti} from '../js/modello.js';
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
const sa=creaStorage(a,provider),sg=creaStorage(g,provider);await sa.salva(d);assert.equal((await sg.carica()).movimenti.length,0);assert.equal((await sa.elenca()).length,3);const b=await sa.esporta(d);assert.equal((await sa.leggiBackup(b.json)).movimenti.length,3);await assert.rejects(()=>sg.leggiBackup(b.json));await assert.rejects(()=>sa.leggiBackup('{"versione":4}'));await sa.importa(await sa.leggiBackup(b.json));assert.equal((await sa.carica()).movimenti.length,3);console.log('OK: periodi, scadenze (4.464 casi), somme, revisioni, isolamento e backup.');

// Conto risparmi, correzioni, isolamento e migrazione dalla versione 1.
const old={...d,versione:1};delete old.risparmiIniziali;
map.set(a.chiaveStorage,JSON.stringify(old));
const migrated=await sa.carica();assert.equal(migrated.versione,3);assert.equal(migrated.risparmiIniziali,0);assert.equal(contoRisparmi(migrated).totale,30000);
assert.equal((await sa.leggiBackup(JSON.stringify(old))).versione,3);
migrated.risparmiIniziali=500000;
assert.equal(riepilogo(migrated,'2026-02-10',10).saldo,70000);
migrated.movimenti.push({id:'m4',tipo:'risparmio',importo:40000,categoria:'Risparmi',data:'2026-03-10',nota:''});
assert.equal(contoRisparmi(migrated).totale,570000);assert.equal(riepilogo(migrated,'2026-03-10',10).saldo,-40000);
migrated.movimenti.at(-1).importo=20000;assert.equal(contoRisparmi(migrated).totale,550000);
migrated.movimenti.pop();assert.equal(contoRisparmi(migrated).totale,530000);
await sa.salva(migrated);assert.equal(contoRisparmi(await sa.carica()).totale,530000);assert.equal(contoRisparmi(await sg.carica()).totale,0);
const backup2=await sa.esporta(migrated);assert.equal(contoRisparmi(await sa.leggiBackup(backup2.json)).totale,530000);
await assert.rejects(()=>sa.salva({...migrated,risparmiIniziali:-1}));
console.log('OK: conto risparmi, saldo iniziale, correzioni, migrazione v1, backup v3 e isolamento.');

// Saldi indipendenti e conservati tra periodi; nessun doppio conteggio.
const c=vuoto(a);c.principaleIniziale=100000;c.risparmiIniziali=500000;
c.movimenti=[...d.movimenti];c.fisse=d.fisse;c.pagamenti=d.pagamenti;
assert.deepEqual(saldiConti(c,10,'2026-03-10'),{principale:170000,risparmi:530000});
assert.deepEqual(saldiConti(c,10,'2026-02-11'),{principale:180000,risparmi:530000});
assert.deepEqual(saldiConti(c,10,'2026-04-10'),{principale:170000,risparmi:530000});
c.movimenti.push({id:'m5',tipo:'risparmio',importo:20000,categoria:'Risparmi',data:'2026-04-12',nota:''});
assert.deepEqual(saldiConti(c,10,'2026-04-11'),{principale:170000,risparmi:530000});
assert.deepEqual(saldiConti(c,10,'2026-04-12'),{principale:150000,risparmi:550000});
c.movimenti.pop();assert.deepEqual(saldiConti(c,10,'2026-04-12'),{principale:170000,risparmi:530000});
const v2={...c,versione:2};delete v2.principaleIniziale;
const from2=await sa.leggiBackup(JSON.stringify(v2));assert.equal(from2.principaleIniziale,0);assert.equal(from2.risparmiIniziali,500000);assert.equal(from2.movimenti.length,c.movimenti.length);
await sa.salva(c);assert.deepEqual(saldiConti(await sa.carica(),10,'2026-04-12'),{principale:170000,risparmi:530000});
assert.deepEqual(saldiConti(await sg.carica(),1,'2026-04-12'),{principale:0,risparmi:0});
console.log('OK: conti separati, riporto tra periodi, movimenti futuri, migrazione v2 e backup.');

// Preferenze visive indipendenti dai dati finanziari e dall'altro profilo.
assert.equal(sa.leggiTema(),null);assert.equal(sg.leggiTema(),null);
const primaTema=map.get(a.chiaveStorage);
assert.equal(sa.salvaTema('scuro'),true);assert.equal(sa.leggiTema(),'scuro');assert.equal(sg.leggiTema(),null);
assert.equal(sg.salvaTema('chiaro'),true);assert.equal(sa.leggiTema(),'scuro');assert.equal(sg.leggiTema(),'chiaro');
assert.equal(sa.salvaTema('non-valido'),false);assert.equal(sa.leggiTema(),'scuro');assert.equal(map.get(a.chiaveStorage),primaTema);
assert.equal(creaStorage(a,provider).leggiTema(),'scuro');
console.log('OK: tema persistente, isolamento profili e dati finanziari invariati.');
