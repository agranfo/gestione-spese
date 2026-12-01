import assert from 'node:assert/strict';
import {creaBackend,normalizzaUsername,normalizzaCodice,verificaNuovaPassword} from '../js/backend.js';
const ids={a:'00000000-0000-4000-8000-000000000001',g:'00000000-0000-4000-8000-000000000002',n:'00000000-0000-4000-8000-000000000003',m:'00000000-0000-4000-8000-000000000004'};
const rows={a:{profilo:'andrea',username:null,dati:null,revisione:0,giorno_inizio:10},g:{profilo:'giulia',username:null,dati:null,revisione:0,giorno_inizio:1}};
const passwords={a:'test-password',g:'test-password-2'};
const emails={'a@test.example':'a','g@test.example':'g'};
const requested=new Map();
const verified=new Set();
const newEmailIds={'n@test.example':'n','m@test.example':'m'};
const reply=(d,status=200)=>new Response(d===null?null:JSON.stringify(d),{status});
async function fetcher(url,opt){
  const u=new URL(url), body=opt.body?JSON.parse(opt.body):null;
  if(u.pathname==='/auth/v1/recover'){if(emails[body.email])requested.set(body.email,'recovery');return reply({});}
  if(u.pathname==='/auth/v1/otp'){assert.equal(body.create_user,true);if(newEmailIds[body.email])emails[body.email]=newEmailIds[body.email];if(emails[body.email])requested.set(body.email,'email');return reply({});}
  if(u.pathname==='/auth/v1/verify'){
    const who=emails[body.email];if(body.type!==requested.get(body.email)||body.token!=='123456'||!requested.has(body.email))return reply({error_code:'otp_expired'},403);
    requested.delete(body.email);verified.add(who);return reply({access_token:'otp-'+who,refresh_token:who,user:{id:ids[who]},expires_in:3600});
  }
  if(u.pathname==='/functions/v1/login-username'){
    const who=Object.keys(rows).find(k=>rows[k].username===body.username);
    if(!who||body.password!==passwords[who])return reply({error_code:'invalid_credentials'},400);
    return reply({access_token:who,refresh_token:who,user:{id:ids[who]},expires_in:3600});
  }
  if(u.pathname==='/auth/v1/token'){
    const who=u.searchParams.get('grant_type')==='refresh_token'?body.refresh_token:body.email==='agranfo@spese-coppia.example.com'?'a':body.email==='giulia@spese-coppia.example.com'?'g':null;
    if(!rows[who]||(!body.refresh_token&&body.password!==passwords[who]))return reply({error_code:'invalid_credentials'},400);
    return reply({access_token:who,refresh_token:who,user:{id:ids[who]},expires_in:3600});
  }
  if(u.pathname==='/auth/v1/logout')return reply(null,204);
  const bearer=opt.headers.Authorization?.slice(7),who=bearer?.replace(/^otp-/,'') ,r=rows[who];
  if(u.pathname==='/rest/v1/rpc/crea_profilo_personale'){if(!verified.has(who))return reply({},403);rows[who]??={profilo:ids[who],username:null,dati:null,revisione:0,giorno_inizio:1};return reply(null);}
  if(u.pathname==='/rest/v1/rpc/configura_profilo_personale'){if(!r)return reply({},403);if(Object.values(rows).some(x=>x!==r&&x.username===body.nuovo))return reply({message:'username_taken'},400);if(r.username&&r.username!==body.nuovo)return reply({message:'username_gia_impostato'},400);if(!r.username&&r.profilo===ids[who]&&r.dati===null)r.giorno_inizio=body.giorno;r.username=body.nuovo;return reply(r.username);}
  if(u.pathname==='/rest/v1/rpc/cambia_periodo_personale'){if(!r||r.revisione!==body.revisione_attesa||r.giorno_inizio!==body.giorno_atteso)return reply(null);r.giorno_inizio=body.giorno;r.dati=body.dati_nuovi;r.revisione++;return reply(r.revisione);}
  if(u.pathname==='/auth/v1/user'){
    assert.equal(opt.method,'PUT');
    if(!r||(!bearer.startsWith('otp-')&&body.current_password!==passwords[who]))return reply({error_code:'invalid_credentials'},400);
    passwords[who]=body.password;return reply({id:ids[who]});
  }
  if(!r||u.searchParams.get('user_id')!=='eq.'+ids[who])return reply([]);
  if(opt.method==='PATCH'){
    if(u.searchParams.get('revisione')!=='eq.'+r.revisione||u.searchParams.get('giorno_inizio')!=='eq.'+r.giorno_inizio)return reply([]);
    Object.assign(r,body);return reply([{revisione:r.revisione}]);
  }
  return reply([r]);
}
const opts={url:'https://test.supabase.co',key:'sb_publishable_test',fetcher,preferenze:{getItem:()=>null,setItem:()=>{}}};
const b=creaBackend(opts);assert(b.configurato());
assert(!creaBackend({...opts,key:'sb_secret_test'}).configurato());
assert.equal(normalizzaUsername(' Agranfo '),'agranfo');assert.throws(()=>normalizzaUsername('__proto__'));assert.equal(normalizzaCodice('123 456'),'123456');assert.throws(()=>normalizzaCodice('12345'));
await b.inviaCodice('a@test.example');await assert.rejects(()=>b.verificaCodice('a@test.example','000000'),/Codice scaduto/);
const attA=await b.verificaCodice('a@test.example','123 456');assert.equal(attA.profilo.id,'andrea');assert.equal(attA.username,null);await attA.imposta('Agranfo','test-password');
await assert.rejects(()=>b.verificaCodice('a@test.example','123456'),/Codice scaduto/);
await b.inviaCodice('g@test.example');const attG=await b.verificaCodice('g@test.example','123456');await assert.rejects(()=>attG.imposta('Agranfo','test-password-2'),/Username già utilizzato/);await attG.imposta('Giulia','test-password-2');
await b.inviaCodice('g@test.example');const rec=await b.verificaCodice('g@test.example','123456');assert.equal(rec.username,'giulia');await rec.imposta('altro-nome','test-password-2');assert.equal(rows.g.username,'giulia');
assert.throws(()=>verificaNuovaPassword('123456789'));assert.throws(()=>verificaNuovaPassword('é'.repeat(37)));
await assert.rejects(()=>b.accedi('Agranfo','wrong'),/Username o password/);
const A=await b.accedi('Agranfo','test-password');assert.equal(A.profilo.id,'andrea');
let d=await A.storage.carica();d.principaleIniziale=200000;await A.storage.salva(d);
const A2=await b.accedi('agranfo','test-password');const d2=await A2.storage.carica();assert.equal(d2.principaleIniziale,200000);
const G=await b.accedi('Giulia','test-password-2');assert.equal(G.profilo.id,'giulia');assert.equal((await G.storage.carica()).principaleIniziale,0);
d.risparmiIniziali=30000;await A.storage.salva(d);d2.risparmiIniziali=40000;await assert.rejects(()=>A2.storage.salva(d2),/altro dispositivo/);
assert.equal((await A2.storage.carica()).risparmiIniziali,30000);
await assert.rejects(()=>G.storage.leggiBackup(JSON.stringify(d)));
await assert.rejects(()=>A.storage.cambiaPassword('wrong','nuova-password'),/Username o password/);
await assert.rejects(()=>A.storage.cambiaPassword('test-password','corta'));
await A.storage.cambiaPassword('test-password','nuova-password');
await A.storage.logout();await assert.rejects(()=>A.storage.carica(),/Sessione chiusa/);
await assert.rejects(()=>b.accedi('Agranfo','test-password'));
const A3=await b.accedi('Agranfo','nuova-password');assert.equal((await A3.storage.carica()).risparmiIniziali,30000);
assert.equal((await (await b.accedi('Giulia','test-password-2')).storage.carica()).principaleIniziale,0);
// Nuovi utenti: profilo univoco dopo OTP, giorno personalizzato, nessun accesso ai bilanci storici.
await b.inviaCodice('n@test.example',true);
await assert.rejects(()=>b.verificaCodice('n@test.example','000000',true));
assert.equal(rows.n,undefined);
const N=await b.verificaCodice('n@test.example','123456',true);
assert.equal(N.profilo.id,ids.n);assert(N.scegliPeriodo);
await assert.rejects(()=>N.imposta('Agranfo','nuova-pass-123',15),/Username già utilizzato/);
await assert.rejects(()=>N.imposta('nuovo','nuova-pass-123',31),/giorno/);
await N.imposta('nuovo','nuova-pass-123',15);
const NS=await b.accedi('nuovo','nuova-pass-123');assert.equal(NS.profilo.giornoInizio,15);assert.equal(NS.profilo.nome,'nuovo');
const nd=await NS.storage.carica();assert.equal(nd.principaleIniziale,0);assert.equal(nd.profilo,ids.n);
nd.principaleIniziale=77000;await NS.storage.salva(nd);
await b.inviaCodice('m@test.example',true);const M=await b.verificaCodice('m@test.example','123456',true);await M.imposta('altro','altra-pass-123',1);
const MS=await b.accedi('altro','altra-pass-123');assert.equal((await MS.storage.carica()).principaleIniziale,0);await assert.rejects(()=>MS.storage.leggiBackup(JSON.stringify(nd)));
assert.equal((await (await b.accedi('nuovo','nuova-pass-123')).storage.carica()).principaleIniziale,77000);
await b.inviaCodice('n@test.example');const NR=await b.verificaCodice('n@test.example','123456');assert(!NR.scegliPeriodo);await NR.imposta('altro','nuova-pass-456',1);assert.equal((await b.accedi('nuovo','nuova-pass-456')).profilo.giornoInizio,15);
assert.equal((await (await b.accedi('Agranfo','nuova-password')).storage.carica()).risparmiIniziali,30000);
console.log('OK: registrazione pubblica simulata, OTP, nuovi profili distinti, periodo, backup e recupero.');
console.log('OK: REST simulata, OTP, recupero, alias, login, rifiuto password, cambio password, saldi condivisi, conflitti, logout, backup separati. RLS reale da verificare su Supabase.');

const B1=await b.accedi('Agranfo','nuova-password'),B2=await b.accedi('Agranfo','nuova-password');
const bd1=await B1.storage.carica(),bd2=await B2.storage.carica();
const changed=await B1.storage.cambiaPeriodo(bd1,20);assert.equal(B1.profilo.giornoInizio,20);assert.equal(changed.risparmiIniziali,30000);
await assert.rejects(()=>B2.storage.cambiaPeriodo(bd2,5),/altro dispositivo/);
await assert.rejects(()=>B2.storage.salva(bd2),/altro dispositivo/);
assert.equal((await B2.storage.carica()).risparmiIniziali,30000);assert.equal(B2.profilo.giornoInizio,20);
assert.equal((await b.accedi('Agranfo','nuova-password')).profilo.giornoInizio,20);
assert.equal((await b.accedi('Giulia','test-password-2')).profilo.giornoInizio,1);
assert.equal((await b.accedi('nuovo','nuova-pass-456')).profilo.giornoInizio,15);
console.log('OK: cambio periodo lato backend simulato, conflitto tra dispositivi, aggiornamento profili e isolamento.');
