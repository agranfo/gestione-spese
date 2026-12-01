-- COPIARE NEL SQL EDITOR e sostituire i segnaposto LÌ, non nel repository.
-- Prima creare/confermare in Authentication > Users eventuali utenti mancanti.
-- Non cancella né ricrea i bilanci. Non rieseguire la migrazione v2.1 dopo questa.
begin;
lock table public.bilanci in share row exclusive mode;
do $$
declare a uuid; g uuid; va uuid; vg uuid;
begin
  select id into strict a from auth.users where lower(email)=lower('EMAIL_REALE_ANDREA') and email_confirmed_at is not null;
  select id into strict g from auth.users where lower(email)=lower('EMAIL_REALE_GIULIA') and email_confirmed_at is not null;
  select user_id into strict va from public.bilanci where profilo='andrea';
  select user_id into strict vg from public.bilanci where profilo='giulia';
  if a=g or a=vg or g=va then raise exception 'Associazione incrociata o account identici: operazione annullata'; end if;
  update public.bilanci set user_id=a where profilo='andrea' and user_id<>a;
  update public.bilanci set user_id=g where profilo='giulia' and user_id<>g;
end $$;
commit;
select b.profilo,u.email,b.username,b.revisione,b.dati is not null as dati_presenti from public.bilanci b join auth.users u on u.id=b.user_id order by b.profilo;
