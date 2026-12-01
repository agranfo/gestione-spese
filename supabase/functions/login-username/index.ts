// Funzione pubblica solo per il login. Le autorizzazioni sui bilanci restano RLS.
// Non registrare mai body, password, email o token nei log.
const origin='https://agranfo.github.io';
const cors={'Access-Control-Allow-Origin':origin,'Access-Control-Allow-Headers':'apikey, authorization, content-type, x-client-info','Access-Control-Allow-Methods':'POST, OPTIONS','Vary':'Origin','Cache-Control':'no-store'};
const risp=(data:unknown,status=200)=>new Response(JSON.stringify(data),{status,headers:{...cors,'Content-Type':'application/json'}});
const invalid=()=>risp({error_code:'invalid_credentials'},400);
Deno.serve(async(req:Request)=>{
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers:cors});
  if(req.method!=='POST')return risp({error_code:'method_not_allowed'},405);
  try{
    const base=Deno.env.get('SUPABASE_URL');
    // Chiavi moderne dal runtime, con fallback per progetti legacy.
    const admin=JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS')||'{}').default||Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const anon=JSON.parse(Deno.env.get('SUPABASE_PUBLISHABLE_KEYS')||'{}').default||Deno.env.get('SUPABASE_ANON_KEY');
    if(!base||!admin||!anon)return risp({error_code:'backend_not_configured'},503);
    const raw=await req.text();if(raw.length>2048)return invalid();
    const {username,password}=JSON.parse(raw);
    if(typeof username!=='string'||typeof password!=='string'||!password||password.length>256||!/^[a-z0-9][a-z0-9._-]{2,39}$/.test(username))return invalid();
    const lookup=await fetch(base+'/rest/v1/rpc/email_login',{method:'POST',headers:{apikey:admin,...(admin.startsWith('sb_secret_')?{}:{Authorization:'Bearer '+admin}),'Content-Type':'application/json'},body:JSON.stringify({nome:username})});
    if(!lookup.ok)return risp({error_code:'backend_not_configured'},503);
    const email=await lookup.json();
    // Anche per alias inesistente si passa da Auth, per mantenere limiti e risposta uniforme.
    const auth=await fetch(base+'/auth/v1/token?grant_type=password',{method:'POST',headers:{apikey:anon,'Content-Type':'application/json'},body:JSON.stringify({email:typeof email==='string'&&email?email:'invalid-login@spese-coppia.example.com',password})});
    if(auth.status===429)return risp({error_code:'over_request_rate_limit'},429);
    if(auth.status>=500)return risp({error_code:'backend_unavailable'},503);
    if(!auth.ok||typeof email!=='string'||!email)return invalid();
    const result=await auth.json();
    if(!result.access_token||!result.refresh_token||!result.user?.id)return invalid();
    return risp({access_token:result.access_token,refresh_token:result.refresh_token,expires_in:result.expires_in,user:{id:result.user.id}});
  }catch{return risp({error_code:'backend_unavailable'},503);}
});
