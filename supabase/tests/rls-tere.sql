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
select pg_temp.attendu('temps réel', (select count(*) from pg_publication_tables where pubname = 'supabase_realtime' and tablename like 'tere\_%'), 9::bigint);

-- ---------------------------------------------------------------------
-- Les proches : seulement ce qui est publié et déjà vécu.
-- ---------------------------------------------------------------------
insert into public.tere_stages (id, couple_id, trip_id, island, name, place, notes, arrive_on, depart_on)
  values ('20000000-0000-0000-0000-000000000002', :'espace', '10000000-0000-0000-0000-000000000001', 'tahiti', 'Étape passée', 'QUARTIER SECRET', 'NOTE SECRETE', current_date - 20, current_date - 15);
insert into public.tere_journal (id, couple_id, trip_id, day, user_id, text) values ('70000000-0000-0000-0000-000000000002', :'espace', '10000000-0000-0000-0000-000000000001', '2028-05-06', '00000000-0000-0000-0000-00000000000a', 'JOURNEE PRIVEE');
insert into public.tere_files (id, couple_id, trip_id, owner_kind, owner_id, kind, mime, storage_path) values
  ('80000000-0000-0000-0000-000000000002', :'espace', '10000000-0000-0000-0000-000000000001', 'day', '2028-05-05', 'photo', 'image/jpeg', :'espace' || '/publiee.jpg'),
  ('80000000-0000-0000-0000-000000000003', :'espace', '10000000-0000-0000-0000-000000000001', 'day', '2028-05-06', 'photo', 'image/jpeg', :'espace' || '/privee.jpg'),
  ('80000000-0000-0000-0000-000000000004', :'espace', '10000000-0000-0000-0000-000000000001', 'day', '2028-05-05', 'document', 'application/pdf', :'espace' || '/billet.pdf'),
  ('80000000-0000-0000-0000-000000000005', :'espace', '10000000-0000-0000-0000-000000000001', 'day', '2028-05-05', 'document', 'audio/mp4', :'espace' || '/vocal.m4a');
insert into public.tere_items (id, couple_id, trip_id, type, title, status, starts_at, place, phone, notes, booking_ref, price_minor, price_currency, price_basis, details) values
  ('30000000-0000-0000-0000-000000000009', :'espace', '10000000-0000-0000-0000-000000000001', 'activite', 'Sortie prévue', 'reserve', '2028-05-07T08:00', 'ADRESSE SECRETE', 'TEL SECRET', 'NOTE SECRETE', 'REF SECRETE', 987654, 'XPF', 'total', '{"contact": "MAIL SECRET"}'),
  ('30000000-0000-0000-0000-000000000010', :'espace', '10000000-0000-0000-0000-000000000001', 'activite', 'IDEE SECRETE', 'idee', '2028-05-07T08:00', null, null, null, null, null, null, null, null),
  ('30000000-0000-0000-0000-000000000011', :'espace', '10000000-0000-0000-0000-000000000001', 'note', 'NOTE SECRETE', 'choisi', '2028-05-07T08:00', null, null, null, null, null, null, null, null);
insert into storage.objects (bucket_id, name) select 'tere', :'espace' || n from unnest(array['/publiee.jpg', '/privee.jpg', '/billet.pdf', '/vocal.m4a']) n;

set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000a';
insert into public.tere_published (id, couple_id, trip_id, day) values ('a0000000-0000-0000-0000-000000000001', :'espace', '10000000-0000-0000-0000-000000000001', '2028-05-05');
insert into public.tere_follow_urls (id, couple_id, url) values
  ('80000000-0000-0000-0000-000000000002', :'espace', '/object/sign/tere/x?token=publiee'),
  ('80000000-0000-0000-0000-000000000003', :'espace', '/object/sign/tere/x?token=PRIVEE'),
  ('80000000-0000-0000-0000-000000000005', :'espace', '/object/sign/tere/x?token=PERIMEE-PRIVEE');
select pg_temp.refuse('adresse vers un autre site', format($$insert into public.tere_follow_urls (id, couple_id, url, expires_at) values (gen_random_uuid(), %L, 'https://ailleurs.test/x', now())$$, :'espace'));
select public.tere_follow_renew() as ancien \gset
select public.tere_follow_renew() as lien \gset
select pg_temp.refuse('choisir soi-même le lien', $$insert into public.tere_follow_links (couple_id, token) values (gen_random_uuid(), repeat('a', 40))$$);

reset role;
set session_replication_role = replica;
update public.tere_follow_urls set expires_at = now() - interval '1 day' where url like '%PERIMEE%';
set session_replication_role = origin;
set role anon;
set request.jwt.claim.sub = '';
set storage.operation = 'storage.object.get_authenticated';
select pg_temp.attendu('ancien lien coupé', public.tere_follow_feed(:'ancien'), null::jsonb);
select pg_temp.attendu('lien inventé', public.tere_follow_feed('x'), null::jsonb);
select pg_temp.attendu('lien vide', public.tere_follow_feed(null), null::jsonb);
select public.tere_follow_feed(:'lien') as fil \gset
select pg_temp.attendu('une seule journée', jsonb_array_length((:'fil')::jsonb -> 'days'), 1);
select pg_temp.attendu('les mots du jour', (:'fil')::jsonb #>> '{days,0,words,0,text}', 'Beau');
select pg_temp.attendu('une seule photo', (:'fil')::jsonb #>> '{days,0,photos}' like '%publiee.jpg%' and jsonb_array_length((:'fil')::jsonb #> '{days,0,photos}') = 1, true);
select pg_temp.attendu('le vocal du jour', jsonb_array_length((:'fil')::jsonb #> '{days,0,audio}') = 1 and (:'fil')::jsonb #>> '{days,0,audio,0,path}' like '%vocal.m4a', true);
select pg_temp.attendu('étapes déjà atteintes à part', (:'fil')::jsonb -> 'stages' -> 0 ->> 'name' = 'Étape passée' and jsonb_array_length((:'fil')::jsonb -> 'stages') = 1, true);
select pg_temp.attendu('itinéraire prévu : le nom, pas la fiche', (:'fil')::jsonb #> '{program,items}', '[{"id": "30000000-0000-0000-0000-000000000009", "stage": null, "type": "activite", "title": "Sortie prévue", "start": "2028-05-07T08:00", "end": null, "mode": null}]'::jsonb);
select pg_temp.attendu('toutes les îles prévues', jsonb_array_length((:'fil')::jsonb #> '{program,stages}') >= 2, true);
select pg_temp.attendu('rien de privé', :'fil' ~ 'SECRET|PRIVEE|Kayak|Passeport|\.pdf|privee', false);
select pg_temp.attendu('adresse de la photo publiée', (:'fil')::jsonb #>> '{days,0,photos,0,url}', '/object/sign/tere/x?token=publiee'::text);
select pg_temp.attendu('adresse périmée cachée', (:'fil')::jsonb #>> '{days,0,audio,0,url}', null::text);
select pg_temp.refuse('anonyme lit les adresses', $$select * from public.tere_follow_urls$$);
select pg_temp.attendu('aucun fichier en direct', (select count(*) from storage.objects), 0::bigint);
select pg_temp.refuse('anonyme lit les liens', $$select * from public.tere_follow_links$$);
select pg_temp.refuse('anonyme lit les proches', $$select * from public.tere_followers$$);
select pg_temp.refuse('anonyme lit les journées publiées', $$select * from public.tere_published$$);
select pg_temp.refuse('anonyme lit les commentaires', $$select * from public.tere_follow_comments$$);
select pg_temp.refuse('anonyme crée un lien', $$select public.tere_follow_renew()$$);
select pg_temp.refuse('anonyme appelle une fonction interne', $$select public.tere_follow_couple('x')$$);
select pg_temp.refuse('prénom vide', format($$select public.tere_follow_join(%L, '  ')$$, :'lien'));
select public.tere_follow_join(:'lien', 'Claire') as secret \gset
select public.tere_follow_join(:'lien', 'Denis') as secret2 \gset
select public.tere_follow_like(:'lien', :'secret', '2028-05-05', true);
select public.tere_follow_like(:'lien', :'secret', '2028-05-05', true);
select public.tere_follow_comment(:'lien', :'secret', '2028-05-05', 'Quelle eau !');
select pg_temp.refuse('commenter une journée non publiée', format($$select public.tere_follow_comment(%L, %L, '2028-05-06', 'x')$$, :'lien', :'secret'));
select pg_temp.refuse('commenter sans prénom', format($$select public.tere_follow_comment(%L, 'faux', '2028-05-05', 'x')$$, :'lien'));
select public.tere_follow_feed(:'lien', :'secret') as fil \gset
select pg_temp.attendu('un seul j’aime, le sien', (:'fil')::jsonb #>> '{days,0,likes}' = '1' and ((:'fil')::jsonb #>> '{days,0,liked}')::boolean, true);
select pg_temp.attendu('son commentaire', ((:'fil')::jsonb #>> '{days,0,comments,0,mine}')::boolean, true);
select (:'fil')::jsonb #>> '{days,0,comments,0,id}' as com \gset
select public.tere_follow_uncomment(:'lien', :'secret2', :'com');
select pg_temp.attendu('Denis n’efface pas le commentaire de Claire', jsonb_array_length(public.tere_follow_feed(:'lien') #> '{days,0,comments}'), 1);

-- Ève, membre d'un autre espace, n'y touche pas.
reset role;
set role authenticated;
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000e';
select pg_temp.attendu('Ève ne voit ni lien ni proches', (select count(*) from public.tere_follow_links) + (select count(*) from public.tere_followers) + (select count(*) from public.tere_follow_comments) + (select count(*) from public.tere_follow_urls), 0::bigint);
delete from public.tere_follow_comments;
select pg_temp.refuse('Ève pose une adresse chez les autres', format($$insert into public.tere_follow_urls (id, couple_id, url, expires_at) values (gen_random_uuid(), %L, '/object/sign/tere/x', now())$$, :'espace'));
select pg_temp.refuse('Ève répond chez les autres', format($$insert into public.tere_follow_comments (couple_id, day, user_id, text) values (%L, '2028-05-05', auth.uid(), 'x')$$, :'espace'));

-- Bob cache l'itinéraire, puis le remontre.
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
update public.tere_follow_links set programme = false;
select pg_temp.attendu('itinéraire caché', public.tere_follow_feed(:'lien') -> 'program', 'null'::jsonb);
select pg_temp.refuse('choisir son lien par une mise à jour', $$update public.tere_follow_links set token = repeat('a', 40)$$);
update public.tere_follow_links set programme = true;

-- Bob répond, puis ferme les commentaires de Claire et coupe le lien.
set request.jwt.claim.sub = '00000000-0000-0000-0000-00000000000b';
insert into public.tere_follow_comments (couple_id, day, user_id, text) values (:'espace', '2028-05-05', auth.uid(), 'Merci !');
select pg_temp.refuse('Bob écrit au nom d’Alice', format($$insert into public.tere_follow_comments (couple_id, day, user_id, text) values (%L, '2028-05-05', '00000000-0000-0000-0000-00000000000a', 'x')$$, :'espace'));
select pg_temp.attendu('la réponse se voit', public.tere_follow_feed(:'lien') #>> '{days,0,comments,1,owner}', 'true');
update public.tere_followers set blocked = true where name = 'Claire';
select pg_temp.attendu('commentaires de Claire masqués', jsonb_array_length(public.tere_follow_feed(:'lien') #> '{days,0,comments}'), 1);
select pg_temp.refuse('Claire ne peut plus écrire', format($$select public.tere_follow_comment(%L, %L, '2028-05-05', 'x')$$, :'lien', :'secret'));
update public.tere_published set deleted_at = now();
select pg_temp.attendu('journée retirée', jsonb_array_length(public.tere_follow_feed(:'lien') -> 'days'), 0);
reset role;
set role anon;
reset role;
update public.tere_published set deleted_at = null;
set role authenticated;
delete from public.tere_follow_links;
reset role;
set role anon;
select pg_temp.attendu('lien coupé', public.tere_follow_feed(:'lien'), null::jsonb);
select pg_temp.attendu('fichiers coupés avec le lien', (select count(*) from storage.objects), 0::bigint);
reset role;
\echo 'Toutes les vérifications de Tere sont passées.'
