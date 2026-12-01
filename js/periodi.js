// Date civili locali: non usare toISOString() per le date di calendario.
const pad = n => String(n).padStart(2, '0');
export function dataISO(d = new Date()) { return `${String(d.getFullYear()).padStart(4,'0')}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`; }
export function leggiData(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) throw Error('Data non valida');
  const [a,m,g] = s.split('-').map(Number);
  if (a < 1900 || a > 9998) throw Error('Anno fuori intervallo');
  const d = new Date(a,m-1,g,12);
  if (dataISO(d) !== s) throw Error('Data non valida');
  return d;
}
export function giorniMese(a,m) { return new Date(a,m+1,0,12).getDate(); }
function inizioMese(a,m,g) {
  const d = new Date(a,m,1,12);
  return new Date(d.getFullYear(), d.getMonth(), Math.min(g,giorniMese(d.getFullYear(),d.getMonth())),12);
}
export function chiavePeriodo(data,giorno) {
  const d = leggiData(data); let start = inizioMese(d.getFullYear(),d.getMonth(),giorno);
  if (d < start) start = inizioMese(d.getFullYear(),d.getMonth()-1,giorno);
  return dataISO(start);
}
export function spostaPeriodo(chiave,n,giorno) {
  const d = leggiData(chiave); return dataISO(inizioMese(d.getFullYear(),d.getMonth()+n,giorno));
}
export function intervallo(chiave,giorno) {
  const prossimo = spostaPeriodo(chiave,1,giorno), fine = leggiData(prossimo);
  fine.setDate(fine.getDate()-1);
  return { inizio:chiave, fine:dataISO(fine), prossimo };
}
// Trova il giorno di scadenza nel mese civile corretto, anche per periodi a cavallo di due mesi.
export function scadenza(chiave,giornoInizio,giornoScadenza) {
  const {inizio,fine} = intervallo(chiave,giornoInizio), d = leggiData(inizio);
  for (let i=0;i<2;i++) {
    const c = dataISO(inizioMese(d.getFullYear(),d.getMonth()+i,giornoScadenza));
    if (c >= inizio && c <= fine) return c;
  }
  throw Error('Scadenza fuori periodo');
}
export const formatoData = s => new Intl.DateTimeFormat('it-IT',{day:'2-digit',month:'2-digit',year:'numeric'}).format(leggiData(s));
export const etichettaPeriodo = (k,g) => {const p=intervallo(k,g);return `${formatoData(p.inizio)} – ${formatoData(p.fine)}`;};
// Cent di euro interi: niente errori di somma dovuti ai decimali binari.
export function centesimi(s) {
  const t=String(s).trim().replace(',','.');
  if (!/^\d+(?:\.\d{1,2})?$/.test(t)) throw Error('Inserisci un importo positivo con al massimo due decimali.');
  const [a,b='']=t.split('.'); const n=Number(a)*100+Number(b.padEnd(2,'0'));
  if (!Number.isSafeInteger(n)||n<=0||n>999999999) throw Error('Importo non valido (massimo 9.999.999,99 €).');
  return n;
}
export const euro = n => new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR'}).format(n/100);

// Selettori collegati: un periodo mensile termina il giorno prima del successivo.
export function opzioniPeriodo(selezionato, fine=false) {
  return Array.from({length:28},(_,i)=>`<option value="${i+1}"${i+1===selezionato?' selected':''}>${fine?(i===0?'Ultimo giorno del mese':`${i} del mese successivo`):`${i+1} del mese`}</option>`).join('');
}
export function collegaPeriodo(inizio,fine,preview){
  const mostra=()=>{fine.value=inizio.value;const g=Number(inizio.value);preview.textContent=g?etichettaPeriodo(chiavePeriodo(dataISO(),g),g):'Seleziona il giorno di inizio.';};
  inizio.addEventListener('change',mostra);
  fine.addEventListener('change',()=>{inizio.value=fine.value;mostra();});
  mostra();
}
