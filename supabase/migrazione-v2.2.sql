-- Eseguire una sola volta nel SQL Editor. Non inserire email o password reali nel repository.
begin;
alter table public.bilanci add column if not exists username text;
create unique index if not exists bilanci_username_unique on public.bilanci(username) where username is not null;
alter table public.bilanci drop constraint if exists bilanci_username_formato;
alter table public.bilanci add constraint bilanci_username_formato check(username is null or username ~ '^[a-z0-9][a-z0-9._-]{2,39}$');
-- Solo il titolare autenticato può impostare il proprio alias, una sola volta.
create or replace function public.imposta_username(nuovo text) returns text
language plpgsql security definer set search_path = '' as $$
declare u text := lower(btrim(nuovo)); attuale text;
begin
  if auth.uid() is null or u is null or u !~ '^[a-z0-9][a-z0-9._-]{2,39}$' then raise exception 'username_non_valido'; end if;
  select b.username into strict attuale from public.bilanci b where b.user_id=auth.uid() for update;
  if attuale is not null then
    if attuale=u then return u; end if;
    raise exception 'username_gia_impostato';
  end if;
  update public.bilanci set username=u where user_id=auth.uid();
  return u;
exception when unique_violation then raise exception 'username_taken';
end $$;
revoke all on function public.imposta_username(text) from public, anon, authenticated;
grant execute on function public.imposta_username(text) to authenticated;
-- Risoluzione username -> email privata: esclusivamente per la Edge Function.
create or replace function public.email_login(nome text) returns text
language sql stable security definer set search_path = '' as $$
  select u.email::text from public.bilanci b join auth.users u on u.id=b.user_id
  where b.username=lower(btrim(nome)) and u.email_confirmed_at is not null;
$$;
revoke all on function public.email_login(text) from public, anon, authenticated;
grant execute on function public.email_login(text) to service_role;
commit;
