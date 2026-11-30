-- Eseguire nel SQL Editor dopo la creazione e conferma dei due nuovi account.
-- Non inserire password qui. Conserva integralmente dati e revisione.
begin;
lock table public.bilanci in share row exclusive mode;
do $$
declare
  a uuid; g uuid;
  vecchio_a uuid; vecchio_g uuid;
begin
  select id into strict a from auth.users
    where lower(email)='agranfo@spese-coppia.example.com' and email_confirmed_at is not null;
  select id into strict g from auth.users
    where lower(email)='giulia@spese-coppia.example.com' and email_confirmed_at is not null;
  if a=g then raise exception 'Gli account devono essere distinti'; end if;
  select user_id into strict vecchio_a from public.bilanci where profilo='andrea';
  select user_id into strict vecchio_g from public.bilanci where profilo='giulia';
  if a=vecchio_g or g=vecchio_a then raise exception 'Associazione incrociata: migrazione annullata'; end if;
  update public.bilanci set user_id=a where profilo='andrea' and user_id<>a;
  update public.bilanci set user_id=g where profilo='giulia' and user_id<>g;
end $$;
commit;
-- Verifica amministrativa senza mostrare il contenuto dei bilanci.
select b.profilo, u.email as account_app, b.revisione, b.dati is not null as dati_presenti
from public.bilanci b join auth.users u on u.id=b.user_id order by b.profilo;
