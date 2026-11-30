-- Usare gli alias email degli account applicativi creati in Authentication.
-- Eseguire solo dopo aver creato e confermato entrambe le utenze.
begin;
do $$
declare a uuid; g uuid;
begin
  select id into strict a from auth.users where lower(email) = lower('agranfo@spese-coppia.example.com');
  select id into strict g from auth.users where lower(email) = lower('giulia@spese-coppia.example.com');
  if a = g then raise exception 'Le due utenze devono essere distinte'; end if;
  insert into public.bilanci(user_id,profilo) values (a,'andrea'),(g,'giulia');
end $$;
commit;
