// Unica configurazione che distingue i due profili.
export const PROFILI = Object.freeze({
  andrea: { id: 'andrea', nome: 'Andrea', giornoInizio: 10, chiaveStorage: 'spese-coppia:andrea:v1' },
  giulia: { id: 'giulia', nome: 'Giulia', giornoInizio: 1, chiaveStorage: 'spese-coppia:giulia:v1' }
});
export const CATEGORIE = [
  ['Affitto','🏠'], ['Bollette','💡'], ['Spesa','🛒'], ['Auto','🚗'],
  ['Trasporti','🚆'], ['Salute','🩺'], ['Sport','🏋️'], ['Ristoranti','🍽️'],
  ['Svago','🎬'], ['Abbonamenti','📱'], ['Casa','🛋️'], ['Shopping','🛍️'], ['Altro','📦']
];
export const GIORNI_BACKUP = 14;

// I due ID storici restano immutati per preservare tutti i backup.
// I nuovi profili sono identificati dall'UUID assegnato da Supabase Auth.
export function profiloServer(r, uid) {
  const legacy=Object.hasOwn(PROFILI,r?.profilo)?PROFILI[r.profilo]:null;
  if(legacy){
    const giorno=r.giorno_inizio??legacy.giornoInizio;
    return Number.isInteger(giorno)&&giorno>=1&&giorno<=28?{...legacy,giornoInizio:giorno}:null;
  }
  if(typeof uid!=='string'||! /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(uid)||r?.profilo!==uid||!Number.isInteger(r.giorno_inizio)||r.giorno_inizio<1||r.giorno_inizio>28)return null;
  return {id:uid,nome:r.username||'Nuovo utente',giornoInizio:r.giorno_inizio,chiaveStorage:`spese-coppia:${uid}:v1`};
}
