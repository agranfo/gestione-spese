-- Aggiornamento dalla v2.2. Eseguire come postgres nel SQL Editor.
-- Non cancella né trasferisce i bilanci esistenti.
begin;
lock table public.bilanci in share row exclusive mode;
alter table public.bilanci add column if not exists giorno_inizio integer not null default 1;
update public.bilanci set giorno_inizio=10 where profilo='andrea' and giorno_inizio<>10;
alter table public.bilanci drop constraint if exists bilanci_giorno_inizio_check;
alter table public.bilanci add constraint bilanci_giorno_inizio_check check(giorno_inizio between 1 and 28);
alter table public.bilanci drop constraint if exists bilanci_profilo_check;
alter table public.bilanci add constraint bilanci_profilo_check check(profilo in ('andrea','giulia') or profilo=user_id::text);
-- Nessun INSERT diretto dal browser; il profilo nuovo deriva esclusivamente dal JWT.
alter table public.bilanci enable row level security;
revoke all on public.bilanci from public, anon, authenticated;
revoke update(dati,revisione) on public.bilanci from public, anon, authenticated;
grant select on public.bilanci to authenticated;
grant update(dati,revisione) on public.bilanci to authenticated;
drop policy if exists bilanci_select_propri on public.bilanci;
drop policy if exists bilanci_update_propri on public.bilanci;
create policy bilanci_select_propri on public.bilanci for select to authenticated using ((select auth.uid())=user_id);
create policy bilanci_update_propri on public.bilanci for update to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);
-- Anche in presenza di altre policy permissive, limita le righe al titolare.
drop policy if exists bilanci_solo_titolare on public.bilanci;
create policy bilanci_solo_titolare on public.bilanci as restrictive for all to authenticated using ((select auth.uid())=user_id) with check ((select auth.uid())=user_id);

create or replace function public.crea_profilo_personale() returns void
language plpgsql security definer set search_path='' as $$
declare uid uuid := auth.uid();
begin
  if uid is null or not exists(select 1 from auth.users u where u.id=uid and u.email_confirmed_at is not null and u.email is not null) then
    raise exception 'email_non_verificata';
  end if;
  -- Se l'utente possiede già un bilancio, non modificarlo.
  insert into public.bilanci(user_id,profilo,giorno_inizio) values(uid,uid::text,1)
    on conflict(user_id) do nothing;
end $$;
revoke all on function public.crea_profilo_personale() from public,anon,authenticated;
grant execute on function public.crea_profilo_personale() to authenticated;

create or replace function public.configura_profilo_personale(nuovo text, giorno integer) returns text
language plpgsql security definer set search_path='' as $$
declare uid uuid := auth.uid(); u text := lower(btrim(nuovo)); attuale text; p text;
begin
  if uid is null or not exists(select 1 from auth.users x where x.id=uid and x.email_confirmed_at is not null and x.email is not null) then raise exception 'email_non_verificata'; end if;
  if u is null or u !~ '^[a-z0-9][a-z0-9._-]{2,39}$' then raise exception 'username_non_valido'; end if;
  if giorno is null or giorno not between 1 and 28 then raise exception 'giorno_non_valido'; end if;
  select b.username,b.profilo into strict attuale,p from public.bilanci b where b.user_id=uid for update;
  if attuale is not null then
    if attuale=u then return u; end if;
    raise exception 'username_gia_impostato';
  end if;
  update public.bilanci set username=u, giorno_inizio=case when p in ('andrea','giulia') or dati is not null then giorno_inizio else giorno end where user_id=uid;
  return u;
exception when unique_violation then raise exception 'username_taken';
end $$;
revoke all on function public.configura_profilo_personale(text,integer) from public,anon,authenticated;
grant execute on function public.configura_profilo_personale(text,integer) to authenticated;
commit;
-- Verifica amministrativa senza mostrare movimenti, email o password.
select profilo, username, giorno_inizio, revisione from public.bilanci order by profilo;
