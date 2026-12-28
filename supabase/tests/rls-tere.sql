-- Alice et Bob partagent un espace, Ève a le sien. Chaque contrôle lève une erreur s'il échoue.
\set ON_ERROR_STOP 1
insert into auth.users (id, raw_user_meta_data) values
  ('00000000-0000-0000-0000-00000000000a', '{"given_name":"Alice"}'),
  ('00000000-0000-0000-0000-00000000000b', '{"given_name":"Bob"}'),
  ('00000000-0000-0000-0000-00000000000e', '{"given_name":"Eve"}');

create function pg_temp.attendu(quoi text, obtenu anyelement, voulu anyelement) returns void language plpgsql as $$
begin
  if obtenu is distinct from voulu then raise exception 'ÉCHEC % : attendu %, obtenu %', quoi, voulu, obtenu; end if;
  raise notice 'ok %', quoi;
end $$;
create function pg_temp.refuse(quoi text, requete text) returns void language plpgsql as $$
begin
  begin
    execute requete;
  exception when others then
    raise notice 'ok % (refusé : %)', quoi, sqlerrm;
    return;
  end;
  raise exception 'ÉCHEC % : la requête aurait dû être refusée', quoi;
end $$;
grant execute on all functions in schema pg_temp to authenticated, anon;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
select invite_code, id as espace from public.create_couple('Alice et Bob') \gset
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
select name from public.join_couple(:'invite_code');
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';
select id as espace_eve from public.create_couple('Eve') \gset

-- Alice remplit chaque table
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into public.tere_trips (id, couple_id, title, start_on, end_on) values ('10000000-0000-0000-0000-000000000001', :'espace', 'Essai', '2028-05-03', '2028-05-20');
insert into public.tere_stages (id, couple_id, trip_id, island, name, lat, lng, arrive_on, depart_on)
  values ('20000000-0000-0000-0000-000000000001', :'espace', '10000000-0000-0000-0000-000000000001', 'moorea', 'Moʻorea', -17.53, -149.83, '2028-05-04', '2028-05-08');
insert into public.tere_items (id, couple_id, trip_id, type, title, starts_at, details)
  values ('30000000-0000-0000-0000-000000000001', :'espace', '10000000-0000-0000-0000-000000000001', 'activite', 'Kayak', '2028-05-05T08:00', '{"duree":"3 h"}');
insert into public.tere_expenses (id, couple_id, trip_id, title, spent_on, amount_minor, currency, rate_micro, eur_cents, paid_by, shares)
  values ('40000000-0000-0000-0000-000000000001', :'espace', '10000000-0000-0000-0000-000000000001', 'Kayak', '2028-05-05', 12001, 'XPF', 8380, 10057, '00000000-0000-0000-0000-00000000000a',
          '[{"user":"00000000-0000-0000-0000-00000000000a","cents":5029},{"user":"00000000-0000-0000-0000-00000000000b","cents":5028}]');
insert into public.tere_tasks (id, couple_id, trip_id, theme, title) values ('50000000-0000-0000-0000-000000000001', :'espace', '10000000-0000-0000-0000-000000000001', 'papiers', 'Passeports');
insert into public.tere_likes (id, couple_id, item_id, user_id) values ('60000000-0000-0000-0000-000000000001', :'espace', '30000000-0000-0000-0000-000000000001', '00000000-0000-0000-0000-00000000000a');
insert into public.tere_journal (id, couple_id, trip_id, day, user_id, text) values ('70000000-0000-0000-0000-000000000001', :'espace', '10000000-0000-0000-0000-000000000001', '2028-05-05', '00000000-0000-0000-0000-00000000000a', 'Beau');
insert into public.tere_files (id, couple_id, trip_id, owner_kind, owner_id, kind, mime, storage_path)
  values ('80000000-0000-0000-0000-000000000001', :'espace', '10000000-0000-0000-0000-000000000001', 'item', '30000000-0000-0000-0000-000000000001', 'document', 'application/pdf', :'espace' || '/a.pdf');
insert into storage.objects (bucket_id, name, metadata) values ('tere', :'espace' || '/a.pdf', '{"size": 120000}');

select pg_temp.refuse('parts qui ne font pas le total', $$update public.tere_expenses set eur_cents = 10058$$);
select pg_temp.refuse('heure mal écrite', $$update public.tere_items set starts_at = '2028-05-05 08:00+02'$$);
select pg_temp.refuse('départ avant arrivée', $$update public.tere_stages set depart_on = '2028-05-01'$$);

-- Bob voit tout, et peut modifier
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
create temp view compte as
  select (select count(*) from public.tere_trips) + (select count(*) from public.tere_stages) + (select count(*) from public.tere_items)
       + (select count(*) from public.tere_expenses) + (select count(*) from public.tere_tasks) + (select count(*) from public.tere_likes)
       + (select count(*) from public.tere_journal) + (select count(*) from public.tere_files) as n;
alter view compte set (security_invoker = true);
grant select on compte to public;
select pg_temp.attendu('Bob voit les 8 lignes', (select n from compte), 8::bigint);
select pg_temp.attendu('Bob voit le fichier', (select count(*) from storage.objects), 1::bigint);
select pg_temp.attendu('espace utilisé', (select tere_bytes from public.tere_storage_usage()), 120000::bigint);
update public.tere_items set title = 'Kayak à deux';
select pg_temp.attendu('Bob modifie', (select title from public.tere_items), 'Kayak à deux'::text);

-- Ève ne lit rien, ne modifie rien, n'écrit pas chez les autres
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';
select pg_temp.attendu('Ève ne voit aucune ligne', (select n from compte), 0::bigint);
select pg_temp.attendu('Ève ne voit aucun fichier', (select count(*) from storage.objects), 0::bigint);
select pg_temp.attendu('Ève ne compte rien', (select tere_bytes from public.tere_storage_usage()), 0::bigint);
update public.tere_items set title = 'piraté';
delete from public.tere_expenses;
select pg_temp.refuse('Ève écrit chez les autres', format($$insert into public.tere_tasks (id, couple_id, trip_id, theme, title) values (gen_random_uuid(), %L, gen_random_uuid(), 'x', 'intrusion')$$, :'espace'));
select pg_temp.refuse('Ève dépose un fichier chez les autres', format($$insert into storage.objects (bucket_id, name) values ('tere', %L)$$, :'espace' || '/x.pdf'));
select pg_temp.refuse('Ève déplace sa ligne chez les autres', format($$with t as (insert into public.tere_tasks (id, couple_id, trip_id, theme, title) values ('90000000-0000-0000-0000-000000000001', %L, gen_random_uuid(), 'x', 'à moi') returning id) select * from t; update public.tere_tasks set couple_id = %L$$, :'espace_eve', :'espace'));

-- Sans connexion : rien
reset role;
set role anon;
select pg_temp.refuse('anonyme', $$select * from public.tere_items$$);
reset role;
select pg_temp.attendu('rien de modifié par Ève', (select title from public.tere_items), 'Kayak à deux'::text);
select pg_temp.attendu('dépense toujours là', (select count(*) from public.tere_expenses), 1::bigint);
select pg_temp.attendu('RLS partout', (select count(*) from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname like 'tere\_%' and c.relkind = 'r' and not c.relrowsecurity), 0::bigint);
select pg_temp.attendu('temps réel', (select count(*) from pg_publication_tables where pubname = 'supabase_realtime' and tablename like 'tere\_%'), 8::bigint);
\echo 'Toutes les vérifications de Tere sont passées.'
