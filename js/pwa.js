// Aggiornamenti coerenti della PWA, anche sotto /nome-repository/.
if ('serviceWorker' in navigator) {
  const sw=navigator.serviceWorker;
  let controllo=!!sw.controller, ricaricando=false;
  sw.addEventListener('controllerchange',()=>{
    if(controllo&&!ricaricando){ricaricando=true;location.reload();}controllo=true;
  });
  function proponi(reg){
    if(!reg.waiting||!sw.controller||document.querySelector('.update-banner'))return;
    const box=document.createElement('aside');box.className='update-banner';box.textContent='Nuova versione disponibile.';
    const b=document.createElement('button');b.type='button';b.className='primary';b.textContent='Aggiorna';
    b.onclick=()=>{if(confirm('Ricaricare l’app? Le modifiche non ancora salvate verranno perse.'))reg.waiting?.postMessage('AGGIORNA');};box.append(b);document.body.append(box);
  }
  sw.register(new URL('../sw.js',import.meta.url),{scope:new URL('../',import.meta.url).href,updateViaCache:'none'}).then(reg=>{
    proponi(reg);reg.addEventListener('updatefound',()=>{const w=reg.installing;w?.addEventListener('statechange',()=>{if(w.state==='installed')proponi(reg);});});
    reg.update().catch(()=>{});
  }).catch(err=>console.warn('Modalità offline non disponibile:',err));
}
