import {creaBackend} from './backend.js';
import {avviaApp} from './app.js';
const backend=creaBackend(), root=document.querySelector('#app');
root.innerHTML=`<main class="login-shell"><div class="logo">€</div><h1>Spese di coppia</h1><p>Il tuo bilancio, su tutti i dispositivi.</p><section class="panel login-panel"><h2>Accedi al tuo conto</h2><form id="auth-form"><label class="field"><span>Username</span><input id="username" type="text" autocomplete="username" required maxlength="40" autocapitalize="none" spellcheck="false" placeholder="Il tuo username"></label><label class="field"><span>Password</span><input id="password" type="password" autocomplete="current-password" required placeholder="La tua password"></label><label class="show-password"><input id="mostra" type="checkbox"> Mostra password</label><p class="error" id="auth-error" role="alert" aria-live="polite"></p><button class="primary login-submit" type="submit" id="auth-submit">Accedi</button></form></section><p class="footnote">🔒 Account personali. Usa le credenziali di Spese di coppia, non quelle del database. Internet necessario per accesso e salvataggio.</p></main>`;
const $=s=>document.querySelector(s);
if(!backend.configurato()){$('#auth-error').textContent='Backend non configurato: completa js/supabase-config.js.';$('#auth-submit').disabled=true;}
$('#mostra').addEventListener('change',ev=>{$('#password').type=ev.target.checked?'text':'password';});
let busy=false;
$('#auth-form').addEventListener('submit',async ev=>{
  ev.preventDefault();if(busy)return;busy=true;const submit=$('#auth-submit'), errore=$('#auth-error');submit.disabled=true;submit.textContent='Verifica in corso…';errore.textContent='';
  try{const sessione=await backend.accedi($('#username').value.trim(),$('#password').value);$('#auth-form').reset();await avviaApp(sessione.profilo,sessione.storage);}
  catch(err){if(errore.isConnected)errore.textContent=err.message;else{root.textContent='Impossibile avviare il profilo. '+err.message;const b=document.createElement('button');b.textContent='Torna al login';b.onclick=()=>location.reload();root.append(b);}}
  finally{busy=false;submit.disabled=false;submit.textContent='Accedi';}
});
