import {CATEGORIE,GIORNI_BACKUP} from './config.js';
import {dataISO,leggiData,chiavePeriodo,spostaPeriodo,intervallo,etichettaPeriodo,formatoData,centesimi,euro,opzioniPeriodo,collegaPeriodo} from './periodi.js';
import {riepilogo,periodiStorico,impostaVersione,contoRisparmi,saldiConti} from './modello.js';

// Avvio consentito solo dopo autenticazione e associazione server del profilo.
export async function avviaApp(p, storage) {
let g=p.giornoInizio;
const $=s=>document.querySelector(s);
// Tutti i testi inseriti dall'utente vengono escapati prima di usare innerHTML.
const e=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const icona=c=>CATEGORIE.find(x=>x[0]===c)?.[1]||'📦';
const id=()=>crypto.randomUUID?.()||`${Date.now()}-${Math.random().toString(36).slice(2)}`;
const copia=d=>JSON.parse(JSON.stringify(d));
let dati, k=chiavePeriodo(dataISO(),g), vista='periodo', busy=false, handler;
const corrente=()=>chiavePeriodo(dataISO(),g);
function sincronizzaPeriodo(){if(g!==p.giornoInizio){g=p.giornoInizio;k=corrente();}}
const root=$('#app');
document.title=`Gestione spese personali – ${p.nome}`;
// Una pagina ripristinata dalla back-forward cache deve richiedere nuovamente la password.
window.addEventListener('pageshow',ev=>{if(ev.persisted){root.replaceChildren();location.reload();}});
root.innerHTML=`
<header class="top"><div class="brand"><div class="logo">€</div><div><span class="eyebrow">BILANCIO DI ${e(p.nome)}</span><h1>Gestione spese personali</h1></div></div><div class="top-actions"><button type="button" class="theme-toggle" id="tema" aria-label="Cambia tema"></button><button type="button" class="small" data-act="refresh">Aggiorna dati</button><button type="button" class="small" data-act="logout">Esci</button></div></header>
<nav class="tabs" aria-label="Sezioni"><button data-act="periodo" class="active">Periodo</button><button data-act="risparmi">Risparmi</button><button data-act="storico">Storico</button><button data-act="backup">Backup</button></nav>
<div id="avviso"></div><main id="contenuto"></main>
<dialog id="editor"><form id="modulo"><div class="dialog-head"><h2 id="dialog-title"></h2><button type="button" class="icon-btn" data-act="chiudi" aria-label="Chiudi">✕</button></div><div id="campi"></div><p id="errore-form" class="error" role="alert"></p><div class="dialog-actions"><button type="button" class="secondary" data-act="chiudi">Annulla</button><button type="submit" class="primary">Salva</button></div></form></dialog>
<input type="file" id="file-backup" accept=".json,application/json" hidden><div id="toast" role="status" aria-live="polite"></div>`;
// Il sole indica il tema chiaro attivo, la luna quello scuro. Il primo
// avvio segue il sistema; una scelta manuale prevale e resta per profilo.
const pulsanteTema=$('#tema'), preferenzaSistema=window.matchMedia('(prefers-color-scheme: dark)');
let temaScelto=storage.leggiTema();
const sole='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42"/></svg>';
const luna='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="M20.9 13.35A9 9 0 0 1 10.65 3.1a9 9 0 1 0 10.25 10.25Z"/></svg>';
function applicaTema(){
  const tema=temaScelto||(preferenzaSistema.matches?'scuro':'chiaro'), scuro=tema==='scuro';
  document.documentElement.dataset.tema=tema;
  pulsanteTema.innerHTML=scuro?luna:sole;
  pulsanteTema.setAttribute('aria-label',`Tema ${tema} attivo. Passa al tema ${scuro?'chiaro':'scuro'}`);
  pulsanteTema.title=scuro?'Passa al tema chiaro':'Passa al tema scuro';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content',scuro?'#121c22':'#176c60');
}
applicaTema();
pulsanteTema.addEventListener('click',()=>{
  temaScelto=document.documentElement.dataset.tema==='scuro'?'chiaro':'scuro';
  applicaTema();
  if(!storage.salvaTema(temaScelto))toast('Tema cambiato, ma non è stato possibile memorizzare la preferenza.');
});
const cambioSistema=()=>{if(!temaScelto)applicaTema();};
if(preferenzaSistema.addEventListener)preferenzaSistema.addEventListener('change',cambioSistema);
else preferenzaSistema.addListener?.(cambioSistema);
const dialog=$('#editor');
function toast(msg){$('#toast').textContent=msg;clearTimeout(toast.timer);toast.timer=setTimeout(()=>$('#toast').textContent='',4500);}
function errore(err){toast(err.message||String(err));}
async function modifica(fn){
  if(busy)throw Error('Salvataggio già in corso.');busy=true;
  try{const d=copia(dati);fn(d);dati=await storage.salva(d);render();}finally{busy=false;}
}
const button=(act,txt,cls='secondary',extra='')=>`<button type="button" class="${cls}" data-act="${act}" ${extra}>${txt}</button>`;
const empty=txt=>`<p class="empty">${txt}</p>`;
function reminder(){
  const da=dati.ultimoBackup||dati.creatoIl;
  const giorni=Math.floor((leggiData(dataISO())-leggiData(da))/86400000+0.1);
  $('#avviso').innerHTML=giorni>=GIORNI_BACKUP?`<aside class="notice">💾 ${dati.ultimoBackup?'Sono trascorsi almeno 14 giorni dall’ultimo backup.':'Non hai ancora esportato un backup.'} ${button('export','Esporta JSON','small')}</aside>`:'';
}
function render(){
  reminder();document.querySelectorAll('.tabs button').forEach(b=>{b.classList.toggle('active',b.dataset.act===vista);b.setAttribute('aria-current',b.dataset.act===vista?'page':'false');});
  if(vista==='risparmi')return risparmi();if(vista==='storico')return storico();if(vista==='backup')return backup();
  const r=riepilogo(dati,k,g), prev=k===corrente(), conti=saldiConti(dati,g);
  const righe=(tipo)=>r.movimenti.filter(m=>m.tipo===tipo).map(m=>`<article class="item"><span class="item-icon">${tipo==='uscita'?icona(m.categoria):tipo==='entrata'?'💶':'🐷'}</span><div class="item-text"><strong>${e(m.categoria|| (tipo==='entrata'?'Entrata':'Risparmio'))}</strong><small>${formatoData(m.data)}${m.nota?' · '+e(m.nota):''}</small></div><strong class="amount">${euro(m.importo)}</strong><div class="item-actions">${button('edit-m','✎','icon-btn',`data-id="${e(m.id)}" aria-label="Modifica movimento"`)}${button('del-m','✕','icon-btn danger',`data-id="${e(m.id)}" aria-label="Elimina movimento"`)}</div></article>`).join('');
  const fisse=r.fisse.map(f=>`<article class="item fixed"><span class="item-icon">${icona(f.categoria)}</span><div class="item-text"><strong>${e(f.nome)}</strong><small>Scadenza ${formatoData(f.data)}</small></div><strong class="amount">${euro(f.importo)}</strong><div class="item-actions">${button('edit-f','✎','icon-btn',`data-id="${e(f.id)}" aria-label="Modifica ricorrenza"`)}${button('del-f','✕','icon-btn danger',`data-id="${e(f.id)}" aria-label="Interrompi ricorrenza"`)}</div><button class="pay ${f.pagata?'paid':''}" data-act="toggle-f" data-id="${e(f.id)}" aria-pressed="${f.pagata}">${f.pagata?'✓ Pagata':'○ Da pagare'}</button></article>`).join('');
  const cat=Object.entries(r.categorie).sort((a,b)=>b[1]-a[1]).map(([c,n])=>`<div class="cat"><div><span>${icona(c)} ${e(c)}</span><strong>${euro(n)}</strong></div><div class="bar"><i style="width:${r.uscite?100*n/r.uscite:0}%"></i></div></div>`).join('');
  $('#contenuto').innerHTML=`<section class="accounts" aria-label="Saldi dei conti attuali">
  <div class="account"><span>💳 Conto principale</span><strong class="${conti.principale<0?'negative':''}">${euro(conti.principale)}</strong>${button('edit-principale','Saldo iniziale','small')}</div>
  <div class="account savings"><span>🐷 Conto risparmi</span><strong>${euro(conti.risparmi)}</strong>${button('risparmi','Apri conto','small')}</div>
  </section><p class="footnote account-note">Saldi dei conti al ${formatoData(dataISO())}, indipendenti dal periodo selezionato.</p>
  <section class="period-nav"><button class="icon-btn arrow" data-act="prev" aria-label="Periodo precedente">‹</button><div><span class="eyebrow">${prev?'PERIODO ATTUALE':'PERIODO SELEZIONATO'}</span><h2>${etichettaPeriodo(k,g)}</h2>${!prev?button('oggi','Torna al periodo attuale','link-btn'):''}</div><button class="icon-btn arrow" data-act="next" aria-label="Periodo successivo">›</button></section>
  <div class="period-settings">${button('cambia-periodo','📅 Modifica periodo di monitoraggio','secondary')}</div>
  <section class="balance"><div class="balance-label">Saldo netto del periodo</div><div class="balance-value ${r.saldo<0?'negative':''}">${euro(r.saldo)}</div><div class="forecast">Dopo le spese fisse ancora da pagare <strong>${euro(r.previsto)}</strong></div></section>
  <section class="stats"><div class="stat"><span>Entrate</span><strong class="positive">${euro(r.entrate)}</strong></div><div class="stat"><span>Uscite pagate</span><strong>${euro(r.uscite)}</strong></div><div class="stat savings"><span>🐷 Risparmi del periodo</span><strong>${euro(r.risparmi)}</strong></div><div class="stat"><span>Fisse da pagare</span><strong>${euro(r.daPagare)}</strong></div></section>
  <div class="quick">${button('add-uscita','＋ Spesa','primary')}${button('add-entrata','＋ Entrata','secondary')}${button('add-risparmio','＋ Risparmio','secondary saving-btn')}</div>
  <section class="panel"><div class="section-head"><div><h2>Spese fisse</h2><p>Ricorrenze mensili</p></div>${button('add-f','＋ Aggiungi','small')}</div>${fisse||empty('Nessuna spesa fissa. Aggiungi affitto, bollette o altre ricorrenze.')}</section>
  <section class="panel"><div class="section-head"><h2>Spese variabili</h2>${button('add-uscita','＋ Aggiungi','small')}</div>${righe('uscita')||empty('Nessuna spesa variabile.')}</section>
  <section class="panel"><div class="section-head"><h2>Entrate</h2>${button('add-entrata','＋ Aggiungi','small')}</div>${righe('entrata')||empty('Nessuna entrata registrata.')}</section>
  <section class="panel savings-panel"><div class="section-head"><h2>🐷 Risparmi del periodo</h2>${button('add-risparmio','＋ Aggiungi','small')}</div>${righe('risparmio')||empty('Nessun accantonamento registrato.')}</section>
  <section class="panel"><div class="section-head"><h2>Uscite per categoria</h2></div>${cat||empty('Le spese pagate compariranno qui.')}</section>
  <p class="footnote">Il saldo netto del periodo misura la variazione del conto principale nel periodo selezionato. I saldi dei conti in alto includono anche i periodi precedenti. I trasferimenti ai risparmi non sono spese.</p>`;
}
function risparmi(){
  const f=contoRisparmi(dati);
  const righe=f.movimenti.map(m=>`<article class="item"><span class="item-icon">🐷</span><div class="item-text"><strong>${e(m.categoria)}</strong><small>${formatoData(m.data)}${m.nota?' · '+e(m.nota):''}</small></div><strong class="amount positive">+${euro(m.importo)}</strong><div class="item-actions">${button('edit-m','✎','icon-btn',`data-id="${e(m.id)}" aria-label="Modifica trasferimento"`)}${button('del-m','✕','icon-btn danger',`data-id="${e(m.id)}" aria-label="Elimina trasferimento"`)}</div></article>`).join('');
  $('#contenuto').innerHTML=`<h2 class="page-title">Conto risparmi</h2><section class="balance"><div class="balance-label">🐷 Saldo conto risparmi</div><div class="balance-value">${euro(f.totale)}</div><div class="forecast">Saldo iniziale <strong>${euro(f.iniziali)}</strong></div><div class="forecast">Trasferimenti dal conto <strong>${euro(f.accantonati)}</strong></div></section><section class="panel"><div class="section-head"><div><h2>Risparmi iniziali</h2><p>Soldi già messi da parte prima di usare l’app.</p></div>${button('edit-iniziali','Imposta','small')}</div><strong class="fund-amount">${euro(f.iniziali)}</strong><p class="footnote">Non modificano il saldo del conto principale. Non includere qui i trasferimenti già registrati nell’app.</p></section><section class="panel"><div class="section-head"><div><h2>Trasferimenti dal conto</h2><p>Tutti i periodi, dal più recente.</p></div>${button('add-risparmio','＋ Trasferisci','small')}</div>${righe||empty('Nessun trasferimento registrato.')}</section><p class="footnote">Ogni trasferimento riduce il conto principale e aumenta il conto risparmi. I movimenti futuri sono elencati ma non inclusi nei saldi fino alla loro data. Modifica o elimina un trasferimento per correggere entrambi i conti.</p>`;
}
function editorPeriodo(){
  apri('Modifica periodo di monitoraggio',campo('Giorno di inizio','giorno','<select name="giorno" id="nuovo-inizio" required>'+opzioniPeriodo(g)+'</select>')+campo('Giorno di fine','fine','<select id="nuova-fine">'+opzioniPeriodo(g,true)+'</select>')+'<p class="footnote" id="anteprima-cambio"></p><p class="footnote">Il nuovo periodo si applica anche allo storico. I movimenti mantengono le date e i due saldi non cambiano. Se non è possibile riallineare le ricorrenze senza alterarle, il cambio viene annullato.</p>',async fd=>{
    const nuovo=Number(fd.get('giorno'));if(nuovo===g)return true;
    if(!confirm('Applicare il nuovo periodo anche allo storico?'))return false;
    busy=true;
    try{dati=await storage.cambiaPeriodo(dati,nuovo);sincronizzaPeriodo();k=corrente();render();return true;}finally{busy=false;}
  });
  collegaPeriodo($('#nuovo-inizio'),$('#nuova-fine'),$('#anteprima-cambio'));
}
function editorPrincipale(){
  apri('Saldo iniziale conto principale',campo('Importo (€)','importo',input('importo',(dati.principaleIniziale/100).toFixed(2),'inputmode="decimal" required'))+'<p class="footnote">Inserisci il saldo che avevi prima di tutti i movimenti già registrati nell’app. Non inserire il saldo attuale se hai già registrato entrate e spese. Può essere negativo o zero.</p>',async fd=>{
    const raw=String(fd.get('importo')).trim();
    const abs=raw.startsWith('-')?raw.slice(1):raw;
    const n=/^0+(?:[.,]0{1,2})?$/.test(abs)?0:centesimi(abs);
    await modifica(d=>{d.principaleIniziale=raw.startsWith('-')?-n:n;});return true;
  });
}
function editorIniziali(){
  apri('Imposta i risparmi iniziali',campo('Importo già accantonato (€)','importo',input('importo',(dati.risparmiIniziali/100).toFixed(2),'inputmode="decimal" required'))+'<p class="footnote">Inserisci solo i soldi già accantonati prima di usare l’app. Questa modifica non tocca il saldo dei periodi. Usa 0 per azzerare il saldo iniziale.</p>',async fd=>{
    const raw=String(fd.get('importo')).trim();
    const n=/^0+(?:[.,]0{1,2})?$/.test(raw)?0:centesimi(raw);
    await modifica(d=>{d.risparmiIniziali=n;});return true;
  });
}
function storico(){
  const periodi=periodiStorico(dati,g), rows=periodi.map(key=>({key,...riepilogo(dati,key,g)}));
  const tot=rows.reduce((s,r)=>{for(const t of ['entrate','uscite','risparmi','saldo'])s[t]+=r[t];return s;},{entrate:0,uscite:0,risparmi:0,saldo:0});
  let anno='';const elenco=rows.map(r=>{const a=r.key.slice(0,4);let h='';if(a!==anno){anno=a;h=`<h3 class="year">${a}</h3>`;}return h+`<button class="history-row" data-act="open-period" data-key="${r.key}"><div><strong>${etichettaPeriodo(r.key,g)}</strong><small>Entrate ${euro(r.entrate)} · Uscite ${euro(r.uscite)}</small><small>Risparmi ${euro(r.risparmi)} · Fisse da pagare ${euro(r.daPagare)}</small></div><div class="history-amount"><strong class="${r.saldo<0?'negative':'positive'}">${euro(r.saldo)}</strong><span>›</span></div></button>`;}).join('');
  $('#contenuto').innerHTML=`<h2 class="page-title">Storico di tutti i periodi</h2><div class="stats"><div class="stat"><span>Entrate totali</span><strong>${euro(tot.entrate)}</strong></div><div class="stat"><span>Uscite pagate</span><strong>${euro(tot.uscite)}</strong></div><div class="stat savings"><span>Accantonamenti totali</span><strong>${euro(tot.risparmi)}</strong></div><div class="stat"><span>Saldo netto dei periodi</span><strong>${euro(tot.saldo)}</strong></div></div><section class="panel">${elenco}</section><p class="footnote">I periodi sono raggruppati per anno di inizio, inclusi quelli senza movimenti tra il primo e l'ultimo periodo registrato.</p>`;
}
function backup(){ $('#contenuto').innerHTML=`<h2 class="page-title">Backup e dati</h2><section class="panel"><h2>💾 Esporta backup</h2><p>Salva una copia JSON completa di ${e(p.nome)}. Ultima esportazione registrata: <strong>${dati.ultimoBackup?formatoData(dati.ultimoBackup):'mai'}</strong>.</p>${button('export','Scarica backup JSON','primary')}<p class="footnote">Promemoria automatico ogni ${GIORNI_BACKUP} giorni. Conserva il file in un luogo sicuro.</p></section><section class="panel"><h2>Importa backup</h2><p>Ripristina tutti i dati di questo profilo. L’importazione sostituisce i dati presenti, non li unisce. I backup di un altro profilo vengono rifiutati.</p>${button('import','Seleziona file JSON','secondary')}</section><section class="panel"><h2>Privacy e dispositivo</h2><p>I dati sono salvati nel database Supabase, non su GitHub. Il tuo profilo è protetto da autenticazione e autorizzazioni lato server. I backup JSON contengono dati in chiaro.</p><p>Per accedere e salvare serve Internet. Usa Aggiorna dati per leggere le modifiche degli altri dispositivi.</p></section><section class="panel"><h2>🔐 Account personale</h2><p>Modifica la password dedicata a Gestione spese personali. Non utilizzare quella del database.</p>${button('cambia-password','Cambia password','secondary')}</section>`; }
function campo(label,name,html){return `<label class="field"><span>${label}</span>${html}</label>`;}
function input(name,value='',attr=''){return `<input name="${name}" value="${e(value)}" ${attr}>`;}
function selectCat(value){return `<select name="categoria" required>${CATEGORIE.map(([c,i])=>`<option value="${e(c)}" ${c===value?'selected':''}>${i} ${e(c)}</option>`).join('')}</select>`;}
function apri(titolo,campi,fn){$('#dialog-title').textContent=titolo;$('#campi').innerHTML=campi;$('#errore-form').textContent='';handler=fn;dialog.showModal();}
function editorM(tipo,m){
  const {inizio,fine}=intervallo(k,g), oggi=dataISO(), def=vista==='risparmi'?oggi:oggi>=inizio&&oggi<=fine?oggi:inizio;
  const tit={uscita:'spesa variabile',entrata:'entrata',risparmio:'trasferimento ai risparmi'}[tipo];
  const cat=tipo==='uscita'?selectCat(m?.categoria||'Spesa'):input('categoria',m?.categoria||(tipo==='entrata'?'Stipendio':'Risparmi'),'maxlength="80" required');
  apri(tipo==='risparmio'?(m?'Modifica trasferimento':'Trasferisci ai risparmi'):`${m?'Modifica':'Nuova'} ${tit}`,(tipo==='risparmio'?'<p class="footnote">L’importo sarà sottratto dal conto principale e accreditato sul conto risparmi alla data indicata.</p>':'')+campo('Importo (€)','importo',input('importo',m?(m.importo/100).toFixed(2):'','inputmode="decimal" placeholder="0,00" required'))+campo(tipo==='uscita'?'Categoria':'Descrizione','categoria',cat)+campo('Data','data',input('data',m?.data||def,`type="date" min="1900-01-01" max="9998-12-31" required`))+campo('Nota (facoltativa)','nota',`<textarea name="nota" rows="3" maxlength="500">${e(m?.nota||'')}</textarea>`),async f=>{
    const nuovo={id:m?.id||id(),tipo,importo:centesimi(f.get('importo')),categoria:String(f.get('categoria')).trim(),data:String(f.get('data')),nota:String(f.get('nota')).trim()};leggiData(nuovo.data);if(!nuovo.categoria)throw Error('Inserisci una descrizione.');
    const dest=chiavePeriodo(nuovo.data,g);if(vista!=='risparmi'&&dest!==k&&!confirm('La data appartiene a un altro periodo. Salvare comunque?'))return false;
    await modifica(d=>{d.movimenti=d.movimenti.filter(x=>x.id!==nuovo.id).concat(nuovo);});if(vista!=='risparmi')k=dest;render();return true;
  });
}
function editorF(f){apri(f?'Modifica spesa fissa':'Nuova spesa fissa',campo('Nome','nome',input('nome',f?.nome||'','maxlength="80" placeholder="Es. Affitto" required'))+campo('Categoria','categoria',selectCat(f?.categoria||'Affitto'))+campo('Importo mensile (€)','importo',input('importo',f?(f.importo/100).toFixed(2):'','inputmode="decimal" required'))+campo('Giorno del mese civile (1–31)','giorno',input('giorno',f?.giorno||g,'type="number" min="1" max="31" required'))+`<p class="footnote">Valida dal ${formatoData(k)} fino a un’eventuale revisione successiva. Nei mesi più corti la scadenza slitta all’ultimo giorno.</p>`,async fd=>{
  const v={dal:k,attiva:true,nome:String(fd.get('nome')).trim(),categoria:String(fd.get('categoria')),importo:centesimi(fd.get('importo')),giorno:Number(fd.get('giorno'))};if(!v.nome)throw Error('Inserisci un nome.');
  await modifica(d=>{let voce=d.fisse.find(x=>x.id===f?.id);if(!voce){voce={id:id(),versioni:[]};d.fisse.push(voce);}impostaVersione(voce,v);});return true;
});}
async function esporta(){if(busy)return;busy=true;try{const {json,dati:nuovi}=await storage.esporta(dati);const url=URL.createObjectURL(new Blob([json],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=`spese-${p.id}-${dataISO()}.json`;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);dati=await storage.salva(nuovi);render();toast('Esportazione avviata. Verifica che il file sia stato salvato.');}finally{busy=false;}}
root.addEventListener('click',async ev=>{
  const b=ev.target.closest('[data-act]');if(!b||busy)return;const act=b.dataset.act, ident=b.dataset.id;
  if(act==='logout'){busy=true;try{await storage.logout?.();}catch{}finally{root.replaceChildren();location.reload();}return;}
  if(act==='refresh'){busy=true;try{dati=await storage.carica();sincronizzaPeriodo();render();toast('Dati aggiornati dal server.');}catch(err){errore(err);}finally{busy=false;}return;}
  if(!dati){if(act==='import')$('#file-backup').click();return;}
  try{
    if(['periodo','risparmi','storico','backup'].includes(act)){vista=act;render();return;}
    if(act==='prev'||act==='next'){k=spostaPeriodo(k,act==='prev'?-1:1,g);render();return;}
    if(act==='oggi'){k=corrente();render();return;}
    if(act==='open-period'){k=b.dataset.key;vista='periodo';render();return;}
    if(act==='chiudi'){dialog.close();return;}
    if(['add-uscita','add-entrata','add-risparmio'].includes(act)){editorM(act.slice(4));return;}
    if(act==='cambia-password'){
      apri('Cambia password',campo('Password attuale','attuale','<input name="attuale" type="password" autocomplete="current-password" required>')+campo('Nuova password','nuova','<input name="nuova" type="password" autocomplete="new-password" minlength="10" required>')+campo('Conferma nuova password','conferma','<input name="conferma" type="password" autocomplete="new-password" minlength="10" required>')+'<p class="footnote">Almeno 10 caratteri; consigliati 14 o più. Non riutilizzare password di altri servizi.</p>',async f=>{
        const attuale=String(f.get('attuale')),nuova=String(f.get('nuova'));
        if(nuova!==String(f.get('conferma')))throw Error('Le nuove password non coincidono.');
        busy=true;
        try{await storage.cambiaPassword(attuale,nuova);try{await storage.logout();}catch{}root.replaceChildren();alert('Password modificata. Accedi con la nuova password.');location.reload();return false;}finally{busy=false;}
      });return;
    }
    if(act==='cambia-periodo'){editorPeriodo();return;}
    if(act==='edit-principale'){editorPrincipale();return;}
    if(act==='edit-iniziali'){editorIniziali();return;}
    if(act==='add-f'){editorF();return;}
    const m=dati.movimenti.find(x=>x.id===ident), f=riepilogo(dati,k,g).fisse.find(x=>x.id===ident);
    if(act==='edit-m'&&m)editorM(m.tipo,m);
    if(act==='del-m'&&m&&confirm('Eliminare definitivamente questo movimento?'))await modifica(d=>{d.movimenti=d.movimenti.filter(x=>x.id!==ident);});
    if(act==='edit-f'&&f)editorF(f);
    if(act==='del-f'&&f&&confirm('Interrompere questa ricorrenza dal periodo selezionato? I periodi precedenti restano invariati. Eventuali revisioni future già registrate rimangono valide.'))await modifica(d=>{const voce=d.fisse.find(x=>x.id===ident);impostaVersione(voce,{dal:k,attiva:false,nome:f.nome,categoria:f.categoria,importo:f.importo,giorno:f.giorno});});
    if(act==='toggle-f'&&f)await modifica(d=>{d.pagamenti[k]??={};d.pagamenti[k][ident]=!f.pagata;});
    if(act==='export')await esporta();if(act==='import')$('#file-backup').click();
  }catch(err){errore(err);}
});
$('#modulo').addEventListener('submit',async ev=>{ev.preventDefault();if(busy)return;try{$('#errore-form').textContent='';if(await handler(new FormData(ev.target))!==false){dialog.close();toast('Salvato');}}catch(err){$('#errore-form').textContent=err.message;}});
$('#file-backup').addEventListener('change',async ev=>{const file=ev.target.files[0];ev.target.value='';if(!file||busy)return;busy=true;try{const nuovo=await storage.leggiBackup(await file.text());if(!confirm(`Sostituire tutti i dati di ${p.nome} con questo backup? (${nuovo.movimenti.length} movimenti, ${nuovo.fisse.length} ricorrenze).`))return;dati=await storage.importa(nuovo);k=corrente();render();toast('Backup importato.');}catch(err){errore(err);}finally{busy=false;}});
// In caso di dati illeggibili, non sovrascrivere nulla.
// Aggiornamento automatico al ritorno in primo piano, senza interrompere un editor aperto.
document.addEventListener('visibilitychange',async()=>{if(document.visibilityState!=='visible'||busy||dialog.open||!dati)return;busy=true;try{dati=await storage.carica();sincronizzaPeriodo();render();}catch(err){errore(err);}finally{busy=false;}});
try{dati=await storage.carica();sincronizzaPeriodo();render();}catch(err){$('#contenuto').innerHTML=`<section class="panel"><h2>Impossibile leggere i dati</h2><p>${e(err.message)}. I dati esistenti non sono stati sovrascritti.</p><p>Verifica la connessione e premi Aggiorna dati.</p>${button('import','Ripristina da backup','secondary')}</section>`;}

}
