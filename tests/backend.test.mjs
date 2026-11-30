import assert from 'node:assert/strict';
import {creaBackend} from '../js/backend.js';
const ids={a:'00000000-0000-4000-8000-000000000001',g:'00000000-0000-4000-8000-000000000002'};
const rows={a:{profilo:'andrea',dati:null,revisione:0},g:{profilo:'giulia',dati:null,revisione:0}};
const reply=(d,status=200)=>new Response(d===null?null:JSON.stringify(d),{status});
async function fetcher(url,opt){
  const u=new URL(url), body=opt.body?JSON.parse(opt.body):null;
  if(u.pathname==='/auth/v1/token'){
    const who=u.searchParams.get('grant_type')==='refresh_token'?body.refresh_token:body.email==='a@example.com'?'a':'g';
    if(!rows[who]||(!body.refresh_token&&body.password!=='test-password'))return reply({},400);
    return reply({access_token:who,refresh_token:who,user:{id:ids[who]},expires_in:3600});
  }
  if(u.pathname==='/auth/v1/logout')return reply(null,204);
  const who=opt.headers.Authorization?.slice(7),r=rows[who];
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
await assert.rejects(()=>b.accedi('a@example.com','wrong'));
const A=await b.accedi('a@example.com','test-password');assert.equal(A.profilo.id,'andrea');
let d=await A.storage.carica();d.principaleIniziale=200000;await A.storage.salva(d);
const A2=await b.accedi('a@example.com','test-password');const d2=await A2.storage.carica();assert.equal(d2.principaleIniziale,200000);
const G=await b.accedi('g@example.com','test-password');assert.equal((await G.storage.carica()).principaleIniziale,0);
d.risparmiIniziali=30000;await A.storage.salva(d);d2.risparmiIniziali=40000;await assert.rejects(()=>A2.storage.salva(d2),/altro dispositivo/);
assert.equal((await A2.storage.carica()).risparmiIniziali,30000);
await assert.rejects(()=>G.storage.leggiBackup(JSON.stringify(d)));
await A.storage.logout();await assert.rejects(()=>A.storage.carica(),/Sessione chiusa/);
console.log('OK: REST simulata, accesso, rifiuto password, saldi condivisi, conflitto, logout, backup separati. RLS reale da verificare su Supabase.');
