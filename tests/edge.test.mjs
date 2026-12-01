import assert from 'node:assert/strict';
let handler;const env={SUPABASE_URL:'https://test.supabase.co',SUPABASE_SECRET_KEYS:JSON.stringify({default:'sb_secret_mock'}),SUPABASE_PUBLISHABLE_KEYS:JSON.stringify({default:'sb_publishable_mock'})};
globalThis.Deno={env:{get:k=>env[k]},serve:f=>{handler=f}};
let upstream=0;
globalThis.fetch=async(url,opt)=>{
  const body=JSON.parse(opt.body);upstream++;
  if(url.endsWith('/rpc/email_login')){
    assert.equal(opt.headers.apikey,'sb_secret_mock');assert(!opt.headers.Authorization);
    return Response.json(body.nome==='andrea'?'a@test.example':null);
  }
  assert.equal(opt.headers.apikey,'sb_publishable_mock');
  if(body.password==='rate-limit')return Response.json({}, {status:429});
  if(body.email==='a@test.example'&&body.password==='valid-password')return Response.json({access_token:'jwt-test',refresh_token:'refresh-test',user:{id:'id-a',email:body.email},expires_in:3600});
  return Response.json({}, {status:400});
};
await import('../supabase/functions/login-username/index.ts');
const req=(data,method='POST')=>new Request('https://test.supabase.co/functions/v1/login-username',{method,...(method==='POST'?{body:JSON.stringify(data)}:{})});
let res=await handler(req({},'OPTIONS'));assert.equal(res.status,204);assert.equal(res.headers.get('Access-Control-Allow-Origin'),'https://agranfo.github.io');
res=await handler(req({username:'andrea',password:'valid-password'}));assert.equal(res.status,200);assert.deepEqual(await res.json(),{access_token:'jwt-test',refresh_token:'refresh-test',expires_in:3600,user:{id:'id-a'}});
res=await handler(req({username:'andrea',password:'wrong'}));assert.equal(res.status,400);const wrong=await res.json();
res=await handler(req({username:'missing',password:'wrong'}));assert.equal(res.status,400);assert.deepEqual(await res.json(),wrong);
res=await handler(req({username:'andrea',password:'rate-limit'}));assert.equal(res.status,429);
let before=upstream;res=await handler(req({username:'__proto__',password:'wrong'}));assert.equal(res.status,400);assert.equal(upstream,before);
console.log('OK: Edge Function simulata, chiavi server, CORS, errori uniformi, rate limit, nessuna email/chiave restituita.');
