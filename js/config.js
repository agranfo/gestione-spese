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
