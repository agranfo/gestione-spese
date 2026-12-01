import assert from 'node:assert/strict';
import {creaBackend,normalizzaUsername,normalizzaCodice,verificaNuovaPassword} from '../js/backend.js';
const ids={a:'00000000-0000-4000-8000-000000000001',g:'00000000-0000-4000-8000-000000000002'};
const rows={a:{profilo:'andrea',username:null,dati:null,revisione:0},g:{profilo:'giulia',username:null,dati:null,revisione:0}};
const passwords={a:'test-password',g:'test-password-2'};
const emails={'a@test.example':'a','g@test.example':'g'};
const requested=new Set();
const reply=(d,status=200)=>new Response(d===null?null:JSON.stringify(d),{status});
async function fetcher(url,opt){
  const u=new URL(url), body=opt.body?JSON.parse(opt.body):null;
  if(u.pathname==='/auth/v1/recover'){if(emails[body.email])requested.add(body.email);return reply({});}
  if(u.pathname==='/auth/v1/verify'){
    const who=emails[body.email];if(body.type!=='recovery'||body.token!=='123456'||!requested.has(body.email))return reply({error_code:'otp_expired'},403);
    requested.delete(body.email);return reply({access_token:'otp-'+who,refresh_token:who,user:{id:ids[who]},expires_in:3600});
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
  if(u.pathname==='/rest/v1/rpc/imposta_username'){if(!r)return reply({},403);if(Object.values(rows).some(x=>x!==r&&x.username===body.nuovo))return reply({message:'username_taken'},400);if(r.username&&r.username!==body.nuovo)return reply({message:'username_gia_impostato'},400);r.username=body.nuovo;return reply(r.username);}
  if(u.pathname==='/auth/v1/user'){
    assert.equal(opt.method,'PUT');
    if(!r||(!bearer.startsWith('otp-')&&body.current_password!==passwords[who]))return reply({error_code:'invalid_credentials'},400);
    passwords[who]=body.password;return reply({id:ids[who]});
  }
  if(!r||u.searchParams.get('user_id')!=='eq.'+ids[who])return reply([]);
  if(opt.method==='PATCH'){
    if(u.searchParams.get('revisione')!=='eq.'+r.revisione)return reply([]);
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
console.log('OK: REST simulata, OTP, recupero, alias, login, rifiuto password, cambio password, saldi condivisi, conflitti, logout, backup separati. RLS reale da verificare su Supabase.');
