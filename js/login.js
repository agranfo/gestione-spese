import {creaBackend} from './backend.js';
import {avviaApp} from './app.js';
import {opzioniPeriodo,collegaPeriodo} from './periodi.js';
const backend=creaBackend(), root=document.querySelector('#app');
const $=s=>root.querySelector(s);
let fase='login', email='', sessione=null, busy=false, prossimoInvio=0, registrazione=false;
const field=(label,html)=>`<label class="field"><span>${label}</span>${html}</label>`;
const password=(id,auto)=>`<input id="${id}" type="password" autocomplete="${auto}" required maxlength="72" placeholder="Password">`;
function mostra(){
  const login=fase==='login', verifica=fase==='codice', scegli=fase==='password';
  let fields=login?field('Username','<input id="username" autocomplete="username" autocapitalize="none" spellcheck="false" required maxlength="40">')+field('Password',password('password','current-password')):verifica?'<p>Incolla il codice ricevuto nella tua casella email (controlla anche lo spam).</p>'+field('Codice di verifica','<input id="codice" inputmode="numeric" autocomplete="one-time-code" required placeholder="000000" maxlength="20">') : scegli?'<p>Email verificata. Imposta la password dedicata a Gestione spese personali.</p>'+field('Username','<input id="username" autocomplete="username" autocapitalize="none" spellcheck="false" required minlength="3" maxlength="40">')+field('Nuova password',password('password','new-password'))+field('Conferma password',password('conferma','new-password'))+'<p class="footnote">Almeno 10 caratteri, massimo 72 byte UTF-8. Non riutilizzare password di altri servizi.</p>':field('Indirizzo email','<input id="email" type="email" autocomplete="email" required maxlength="254">');
  if(fase==='email'&&registrazione)fields+='<p class="footnote">Il bilancio viene conservato su Supabase; l’amministratore del servizio ha accesso tecnico al database. Usa una password dedicata. Per richieste sui tuoi dati, contatta chi gestisce il servizio.</p>';
  if(scegli&&sessione.scegliPeriodo)fields+='<h3>Personalizza il periodo di monitoraggio</h3>'+field('Giorno di inizio','<select id="giorno" required><option value="" selected disabled>Scegli il giorno</option>'+opzioniPeriodo(0)+'</select>')+field('Giorno di fine','<select id="fine"><option value="" selected disabled>Scegli il giorno</option>'+opzioniPeriodo(0,true)+'</select>')+'<p class="footnote" id="anteprima-periodo"></p><p class="footnote">Le date sono collegate. Potrai cambiarle dalla dashboard.</p>';
  root.innerHTML=`<main class="login-shell"><div class="logo">€</div><h1>Gestione spese personali</h1><p>Il tuo bilancio, su tutti i dispositivi.</p><section class="panel login-panel"><h2>${login?'Accedi al tuo conto':verifica?'Verifica email':scegli?'Configura il tuo account':(registrazione?'Registrati':'Recupero password')}</h2><form id="auth-form">${fields}${login||scegli?'<label class="show-password"><input id="mostra" type="checkbox"> Mostra password</label>':''}<p class="error" id="auth-error" role="alert" aria-live="polite"></p><button class="primary login-submit" type="submit" id="auth-submit">${login?'Accedi':verifica?'Verifica codice':scegli?'Salva password':'Invia codice via email'}</button></form>${verifica?'<button type="button" class="link-btn login-switch" id="reinvia">Invia di nuovo il codice</button>':''}<button type="button" class="link-btn login-switch" id="cambia">${login?'Password dimenticata / Primo accesso esistente':'Torna al login'}</button>${login?'<button type="button" class="link-btn login-switch" id="registrati">Non hai un account? Registrati</button>':''}</section><p class="footnote">🔒 Account personali. Internet necessario per accesso e salvataggio.</p></main>`;
  if(scegli&&sessione.scegliPeriodo)collegaPeriodo($('#giorno'),$('#fine'),$('#anteprima-periodo'));
  if(scegli&&sessione.username){$('#username').value=sessione.username;$('#username').readOnly=true;}
  if(fase==='email')$('#email').value=email;
  if(!backend.configurato()){$('#auth-error').textContent='Backend non configurato.';$('#auth-submit').disabled=true;}
  $('#mostra')?.addEventListener('change',ev=>{for(const i of root.querySelectorAll('#password,#conferma'))i.type=ev.target.checked?'text':'password';});
  $('#cambia').onclick=async()=>{if(busy)return;if(sessione){await sessione.annulla();sessione=null;}registrazione=false;fase=login?'email':'login';mostra();};
  $('#registrati')?.addEventListener('click',()=>{if(busy)return;registrazione=true;fase='email';mostra();});
  $('#reinvia')?.addEventListener('click',async()=>{if(busy)return;if(Date.now()<prossimoInvio){$('#auth-error').textContent='Attendi '+Math.ceil((prossimoInvio-Date.now())/1000)+' secondi.';return;}busy=true;try{await backend.inviaCodice(email,registrazione);prossimoInvio=Date.now()+60000;$('#auth-error').textContent='Se la richiesta è valida, riceverai un nuovo codice.';}catch(e){$('#auth-error').textContent=e.message;}finally{busy=false;}});
  $('#auth-form').onsubmit=async ev=>{
    ev.preventDefault();if(busy)return;busy=true;const submit=$('#auth-submit'), errore=$('#auth-error');submit.disabled=true;errore.textContent='';
    try{
      if(login){const s=await backend.accedi($('#username').value,$('#password').value);$('#auth-form').reset();await avviaApp(s.profilo,s.storage);return;}
      if(fase==='email'){email=$('#email').value.trim();if(Date.now()<prossimoInvio)throw Error('Attendi prima di richiedere un altro codice.');await backend.inviaCodice(email,registrazione);prossimoInvio=Date.now()+60000;fase='codice';mostra();return;}
      if(verifica){sessione=await backend.verificaCodice(email,$('#codice').value,registrazione);fase='password';mostra();return;}
      if($('#password').value!==$('#conferma').value)throw Error('Le password non coincidono.');
      const nome=await sessione.imposta($('#username').value,$('#password').value,$('#giorno')?Number($('#giorno').value):sessione.profilo.giornoInizio);sessione=null;fase='login';mostra();$('#username').value=nome;$('#auth-error').textContent='Password impostata. Accedi con le nuove credenziali.';
    }catch(err){if(errore.isConnected)errore.textContent=err.message;else{root.textContent='Impossibile avviare il profilo. '+err.message;const b=document.createElement('button');b.textContent='Torna al login';b.onclick=()=>location.reload();root.append(b);}}
    finally{busy=false;submit.disabled=false;}
  };
}
mostra();
