-- Eseguire come amministratore nel SQL Editor di un nuovo progetto.
begin;
create table public.bilanci (
  user_id uuid primary key references auth.users(id) on delete restrict,
  profilo text not null unique check (profilo in ('andrea','giulia')),
  dati jsonb,
  revisione integer not null default 0 check (revisione >= 0),
  check (dati is null or (jsonb_typeof(dati) = 'object' and
     (dati->>'profilo') is not distinct from profilo and
     (dati->>'versione') is not distinct from '3'))
);
alter table public.bilanci enable row level security;
revoke all on public.bilanci from public, anon, authenticated;
grant select on public.bilanci to authenticated;
grant update (dati, revisione) on public.bilanci to authenticated;
create policy bilanci_select_propri on public.bilanci for select to authenticated
  using ((select auth.uid()) = user_id);
create policy bilanci_update_propri on public.bilanci for update to authenticated
  using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
-- Il profilo viene assegnato dall'amministratore, mai dal browser.
commit;
