// Incrementare VERSIONE a ogni pubblicazione che modifica i file dell'app.
const VERSIONE='v2.1.0';
const PREFIX='spese-coppia:'+self.registration.scope+':';
const CACHE=PREFIX+VERSIONE;
const FILES=['./','./index.html','./manifest.webmanifest','./js/login.js','./js/backend.js','./js/supabase-config.js','./andrea/','./andrea/index.html','./giulia/','./giulia/index.html','./andrea/manifest.webmanifest','./giulia/manifest.webmanifest','./css/style.css','./js/app.js','./js/config.js','./js/periodi.js','./js/modello.js','./js/storage.js','./js/pwa.js','./icons/icon-192.png','./icons/icon-512.png','./icons/maskable-512.png'];
const urls=FILES.map(f=>new URL(f,self.registration.scope).href);
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(c=>c.addAll(urls.map(url=>new Request(url,{cache:'reload'}))))));
// Il nuovo worker prende il controllo dopo la chiusura delle schede precedenti,
// per evitare di mischiare file di versioni differenti durante l'uso.
self.addEventListener('activate',event=>event.waitUntil((async()=>{for(const key of await caches.keys())if(key.startsWith(PREFIX)&&key!==CACHE)await caches.delete(key);await self.clients.claim();})()));
self.addEventListener('fetch',event=>{
  const req=event.request,u=new URL(req.url);if(req.method!=='GET'||u.origin!==self.location.origin||!u.href.startsWith(self.registration.scope))return;
  const normalized=new URL(u.href);normalized.search='';normalized.hash='';
  if(!urls.includes(normalized.href))return;
  // App shell coerente e disponibile offline; il worker aggiorna l'intera cache.
  event.respondWith((async()=>{const cache=await caches.open(CACHE);return (await cache.match(normalized.href))||fetch(req);})());
});

// Attivazione solo su conferma dell'utente; non tocca localStorage.
self.addEventListener('message',e=>{if(e.data==='AGGIORNA')self.skipWaiting();});
