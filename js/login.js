import {statoAccount,registraAccount,accediAccount} from './storage.js';
import {avviaApp} from './app.js';
const root=document.querySelector('#app');
root.innerHTML=`<main class="login-shell"><div class="logo">€</div><h1>Spese di coppia</h1><p>Il tuo bilancio, al sicuro sul dispositivo.</p>
<section class="panel login-panel"><h2 id="login-title">Accedi al tuo conto</h2>
<form id="auth-form"><div id="scelta-profilo" hidden><label class="field"><span>Profilo da registrare</span><select id="profilo"></select></label></div>
<label class="field"><span>Username</span><input id="username" name="username" autocomplete="username" required minlength="3" maxlength="40" autocapitalize="none" spellcheck="false" placeholder="Il tuo username"></label>
<label class="field"><span>Password</span><input id="password" name="password" type="password" autocomplete="current-password" required maxlength="256" placeholder="La tua password"></label>
<div id="conferma-box" hidden><label class="field"><span>Conferma password</span><input id="conferma" type="password" autocomplete="new-password" maxlength="256"></label><p class="footnote">Almeno 12 caratteri. Non sarà possibile recuperare la password dimenticata senza un backup.</p></div>
<label class="show-password"><input id="mostra" type="checkbox"> Mostra password</label>
<p class="error" id="auth-error" role="alert" aria-live="polite"></p>
<button class="primary login-submit" type="submit" id="auth-submit">Accedi</button></form>
<button class="link-btn login-switch" type="button" id="auth-switch">Prima volta? Registrati</button></section>
<p class="footnote">🔒 Account locali, indipendenti per browser e dispositivo. Nessuna sincronizzazione online. Non usare la password di altri servizi.</p></main>`;
const $=s=>document.querySelector(s);
let registrazione=false, busy=false, disponibili=[];
function aggiorna(){
  disponibili=statoAccount().filter(p=>!p.registrato);
  const sel=$('#profilo');sel.replaceChildren(...disponibili.map(p=>{const o=document.createElement('option');o.value=p.id;o.textContent=p.nome;return o;}));
  if(!disponibili.length)registrazione=false;
  $('#scelta-profilo').hidden=!registrazione;$('#conferma-box').hidden=!registrazione;
  $('#conferma').required=registrazione;$('#password').minLength=registrazione?12:1;
  $('#password').autocomplete=registrazione?'new-password':'current-password';
  $('#login-title').textContent=registrazione?'Registra il tuo profilo':'Accedi al tuo conto';
  $('#auth-submit').textContent=registrazione?'Crea account':'Accedi';
  $('#auth-switch').hidden=!disponibili.length;
  $('#auth-switch').textContent=registrazione?'Hai già un account? Accedi':'Prima volta? Registrati';
}
aggiorna();
$('#auth-switch').addEventListener('click',()=>{if(busy)return;registrazione=!registrazione;$('#auth-error').textContent='';$('#password').value='';$('#conferma').value='';aggiorna();});
$('#mostra').addEventListener('change',ev=>{$('#password').type=$('#conferma').type=ev.target.checked?'text':'password';});
$('#auth-form').addEventListener('submit',async ev=>{
  ev.preventDefault();if(busy)return;busy=true;const submit=$('#auth-submit'), errore=$('#auth-error');submit.disabled=true;submit.textContent='Verifica in corso…';errore.textContent='';
  try{
    const username=$('#username').value,password=$('#password').value;
    let sessione;
    if(registrazione){
      if(password!==$('#conferma').value)throw Error('Le password non coincidono.');
      if(!confirm('Confermi di essere il titolare del profilo selezionato? I dati esistenti saranno cifrati con questa password.'))return;
      sessione=await registraAccount($('#profilo').value,username,password);
    }else sessione=await accediAccount(username,password);
    // Nessuna password o chiave viene scritta nel sessionStorage/localStorage.
    $('#auth-form').reset();await avviaApp(sessione.profilo,sessione.storage);
  }catch(err){
    if(errore.isConnected)errore.textContent=err.message;
    else{root.replaceChildren();const h=document.createElement('h1');h.textContent='Impossibile avviare il profilo';const msg=document.createElement('p');msg.textContent=err.message;const b=document.createElement('button');b.className='secondary';b.textContent='Torna al login';b.onclick=()=>location.reload();root.append(h,msg,b);}
  }
  finally{busy=false;submit.disabled=false;submit.textContent=registrazione?'Crea account':'Accedi';}
});
