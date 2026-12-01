-- Richiede migrazione v2.3 già applicata. Non modifica righe esistenti.
begin;
-- Impedisce anche a client precedenti di riscrivere chiavi di un calendario diverso.
create or replace function public.verifica_periodo_bilancio() returns trigger
language plpgsql set search_path='' as $$
begin
  if new.dati is null then return new; end if;
  if new.dati ? 'giornoInizioBackup' and
     (new.dati->>'giornoInizioBackup') is distinct from new.giorno_inizio::text then
    raise exception 'periodo_non_coerente';
  end if;
  if exists(select 1 from jsonb_object_keys(new.dati->'pagamenti') as p(k)
      where right(p.k,2) <> lpad(new.giorno_inizio::text,2,'0'))
    or exists(select 1 from jsonb_array_elements(new.dati->'fisse') as f(v)
      cross join lateral jsonb_array_elements(f.v->'versioni') as x(v)
      where right(x.v->>'dal',2) is distinct from lpad(new.giorno_inizio::text,2,'0')) then
    raise exception 'periodo_non_coerente';
  end if;
  return new;
end $$;
drop trigger if exists bilanci_periodo_coerente on public.bilanci;
create trigger bilanci_periodo_coerente before insert or update of dati,giorno_inizio on public.bilanci
for each row execute function public.verifica_periodo_bilancio();
-- Aggiornamento atomico del solo bilancio del titolare, con controllo revisione.
create or replace function public.cambia_periodo_personale(giorno integer,giorno_atteso integer,revisione_attesa integer,dati_nuovi jsonb) returns integer
language plpgsql security definer set search_path='' as $$
declare uid uuid := auth.uid(); nuova_rev integer;
begin
  if uid is null or giorno is null or giorno not between 1 and 28 or dati_nuovi is null then
    raise exception 'richiesta_non_valida';
  end if;
  update public.bilanci b set giorno_inizio=giorno,dati=dati_nuovi,revisione=b.revisione+1
    where b.user_id=uid and b.giorno_inizio=giorno_atteso and b.revisione=revisione_attesa
    returning b.revisione into nuova_rev;
  return nuova_rev;
end $$;
revoke all on function public.cambia_periodo_personale(integer,integer,integer,jsonb) from public,anon,authenticated;
grant execute on function public.cambia_periodo_personale(integer,integer,integer,jsonb) to authenticated;
commit;
