// URL calcolato relativamente al modulo, anche sotto /nome-repository/.
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register(new URL('../sw.js',import.meta.url),{scope:new URL('../',import.meta.url).href})
    .catch(err=>console.warn('Modalità offline non disponibile:',err));
}
