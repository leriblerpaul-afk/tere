-- =====================================================================
-- Tere : tables, règles et stockage, dans le projet Supabase de Tandem
-- À coller tel quel dans Supabase > SQL Editor > New query > Run.
--
-- - Peut être relancé autant de fois que nécessaire, sans perte.
-- - N'ajoute que des objets « tere » : rien de Tandem n'est modifié ni supprimé.
-- - Réutilise my_couple_id(), is_couple_member() et set_updated_at() de Tandem.
-- =====================================================================

-- 0. Vérification : le schéma de Tandem doit déjà être là.
do $$
begin
  if to_regprocedure('public.my_couple_id()') is null
     or to_regprocedure('public.is_couple_member(uuid)') is null
     or to_regprocedure('public.set_updated_at()') is null then
    raise exception 'Schéma de Tandem introuvable : ouvre le projet Supabase de Tandem, pas un nouveau projet.';
  end if;
end;
$$;

-- ---------------------------------------------------------------------
-- 1. Fonctions de contrôle
-- ---------------------------------------------------------------------

-- Date ou date et heure locales, telles qu'imprimées sur un billet.
create or replace function public.tere_is_local(value text)
returns boolean language sql immutable as $$
  select value is null or value ~ '^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])(T([01]\d|2[0-3]):[0-5]\d)?$';
$$;

-- Total des parts d'une dépense, en centimes d'euro.
create or replace function public.tere_shares_total(shares jsonb)
returns bigint language sql immutable as $$
  select coalesce(sum((s ->> 'cents')::bigint), 0)::bigint from jsonb_array_elements(shares) s;
$$;

-- ---------------------------------------------------------------------
-- 2. Tables. Colonnes communes de Tandem : id créé sur le téléphone, couple_id,
--    updated_at (heure du serveur, pour la synchro), deleted_at (suppression douce).
--    Pas de clé étrangère entre tables Tere : une ligne arrivée avant sa voisine n'est jamais refusée.
-- ---------------------------------------------------------------------

create table if not exists public.tere_trips (
  id                 uuid primary key,
  couple_id          uuid not null references public.couples (id) on delete cascade,
  title              text not null check (char_length(title) between 1 and 80),
  leave_on           date,
  start_on           date not null,
  end_on             date not null,
  home_on            date,
  budget_cents       bigint check (budget_cents >= 0),
  budget_by_category jsonb,
  usd_rate_micro     integer check (usd_rate_micro > 0),
  guards_off         jsonb,
  check (end_on >= start_on)
);

create table if not exists public.tere_stages (
  id          uuid primary key,
  couple_id   uuid not null references public.couples (id) on delete cascade,
  trip_id     uuid not null,
  ref         text,
  import_base jsonb,
  island      text not null check (char_length(island) between 1 and 60),
  name        text not null check (char_length(name) between 1 and 80),
  place       text,
  lat         double precision check (lat between -90 and 90),
  lng         double precision check (lng between -180 and 180),
  arrive_on   date not null,
  depart_on   date not null,
  notes       text,
  check (depart_on >= arrive_on)
);

create table if not exists public.tere_items (
  id             uuid primary key,
  couple_id      uuid not null references public.couples (id) on delete cascade,
  trip_id        uuid not null,
  stage_id       uuid,
  ref            text,
  import_base    jsonb,
  type           text not null check (type in ('hebergement', 'transport', 'activite', 'repas', 'note')),
  title          text not null check (char_length(title) between 1 and 200),
  starts_at      text check (public.tere_is_local(starts_at)),
  ends_at        text check (public.tere_is_local(ends_at)),
  tz             text,
  end_tz         text,
  status         text not null default 'idee' check (status in ('idee', 'choisi', 'reserve', 'paye')),
  place          text,
  lat            double precision check (lat between -90 and 90),
  lng            double precision check (lng between -180 and 180),
  phone          text,
  url            text,
  notes          text,
  price_minor    bigint check (price_minor >= 0),
  price_currency text check (price_currency in ('XPF', 'EUR', 'USD')),
  price_basis    text check (price_basis in ('total', 'par_personne', 'par_nuit')),
  cancel_before  text check (public.tere_is_local(cancel_before)),
  booking_ref    text,
  why            text,
  loved          jsonb,
  criticized     jsonb,
  reviews        jsonb,
  sources        jsonb,
  checked_on     date,
  details        jsonb
);

-- La dépense et ses parts tiennent dans une seule ligne : l'autre téléphone reçoit tout ou rien.
create table if not exists public.tere_expenses (
  id           uuid primary key,
  couple_id    uuid not null references public.couples (id) on delete cascade,
  trip_id      uuid not null,
  kind         text not null default 'depense' check (kind in ('depense', 'remboursement')),
  title        text not null check (char_length(title) between 1 and 200),
  category     text not null default 'autre',
  spent_on     date not null,
  amount_minor bigint not null check (amount_minor > 0),
  currency     text not null check (currency in ('XPF', 'EUR', 'USD')),
  rate_micro   integer not null check (rate_micro > 0),
  eur_cents    bigint not null check (eur_cents >= 0),
  paid_by      uuid not null,
  split_mode   text not null default 'moitie' check (split_mode in ('moitie', 'parts', 'montants', 'seul')),
  shares       jsonb not null check (jsonb_typeof(shares) = 'array'),
  item_id      uuid,
  stage_id     uuid,
  notes        text,
  constraint tere_expenses_parts_exactes check (public.tere_shares_total(shares) = eur_cents)
);

create table if not exists public.tere_tasks (
  id          uuid primary key,
  couple_id   uuid not null references public.couples (id) on delete cascade,
  trip_id     uuid not null,
  ref         text,
  import_base jsonb,
  list        text not null default 'avant' check (list in ('avant', 'valise', 'depart', 'retour')),
  theme       text not null,
  title       text not null check (char_length(title) between 1 and 200),
  notes       text,
  days_before integer check (days_before between -60 and 1000),
  assignee    text not null default 'both',
  done_at     timestamptz,
  done_by     uuid,
  url         text,
  sources     jsonb,
  checked_on  date,
  sort_order  integer not null default 0
);

create table if not exists public.tere_likes (
  id        uuid primary key,
  couple_id uuid not null references public.couples (id) on delete cascade,
  item_id   uuid not null,
  user_id   uuid not null
);

create table if not exists public.tere_journal (
  id        uuid primary key,
  couple_id uuid not null references public.couples (id) on delete cascade,
  trip_id   uuid not null,
  day       date not null,
  user_id   uuid not null,
  text      text not null default '' check (char_length(text) <= 5000)
);

-- Journées montrées aux proches. Sans ligne ici, une journée reste entre vous deux.
create table if not exists public.tere_published (
  id        uuid primary key,
  couple_id uuid not null references public.couples (id) on delete cascade,
  trip_id   uuid not null,
  day       date not null
);

create table if not exists public.tere_files (
  id           uuid primary key,
  couple_id    uuid not null references public.couples (id) on delete cascade,
  trip_id      uuid not null,
  owner_kind   text not null check (owner_kind in ('trip', 'stage', 'item', 'day', 'expense')),
  owner_id     text not null,
  kind         text not null check (kind in ('photo', 'document')),
  name         text not null default '',
  mime         text not null,
  storage_path text not null, -- « <couple_id>/<id>.<ext> » dans le bucket tere
  size_bytes   integer not null default 0 check (size_bytes >= 0),
  width        integer,
  height       integer,
  sort_order   integer not null default 0,
  credit       jsonb
);

-- ---------------------------------------------------------------------
-- 3. Colonnes communes, index de synchro, updated_at, RLS et temps réel
-- ---------------------------------------------------------------------

do $$
declare t text;
begin
  foreach t in array array['tere_trips', 'tere_stages', 'tere_items', 'tere_expenses', 'tere_tasks',
                           'tere_likes', 'tere_journal', 'tere_published', 'tere_files']
  loop
    execute format('alter table public.%I
      add column if not exists created_by uuid references auth.users (id) on delete set null default auth.uid(),
      add column if not exists created_at timestamptz not null default now(),
      add column if not exists updated_at timestamptz not null default now(),
      add column if not exists deleted_at timestamptz', t);
    execute format('create index if not exists %I on public.%I (couple_id, updated_at)', t || '_sync_idx', t);

    execute format('drop trigger if exists set_updated_at on public.%I', t);
    execute format('create trigger set_updated_at before insert or update on public.%I
                    for each row execute function public.set_updated_at()', t);

    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "tere : membres" on public.%I', t);
    execute format('create policy "tere : membres" on public.%I for all to authenticated
                    using (public.is_couple_member(couple_id))
                    with check (public.is_couple_member(couple_id))', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);

    if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
       and not exists (select 1 from pg_publication_tables
                       where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = t) then
      execute format('alter publication supabase_realtime add table public.%I', t);
    end if;
  end loop;
end;
$$;

-- ---------------------------------------------------------------------
-- 4. Stockage : bucket privé « tere », séparé des photos de Tandem
-- ---------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('tere', 'tere', false, 5242880, array['image/jpeg', 'image/webp', 'application/pdf', 'audio/mp4', 'audio/webm'])
on conflict (id) do update
  set public = false, file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "tere : lecture" on storage.objects;
create policy "tere : lecture" on storage.objects
  for select to authenticated
  using (bucket_id = 'tere' and (storage.foldername(name))[1] = public.my_couple_id()::text);

drop policy if exists "tere : ajout" on storage.objects;
create policy "tere : ajout" on storage.objects
  for insert to authenticated
  with check (bucket_id = 'tere' and (storage.foldername(name))[1] = public.my_couple_id()::text);

drop policy if exists "tere : modification" on storage.objects;
create policy "tere : modification" on storage.objects
  for update to authenticated
  using (bucket_id = 'tere' and (storage.foldername(name))[1] = public.my_couple_id()::text)
  with check (bucket_id = 'tere' and (storage.foldername(name))[1] = public.my_couple_id()::text);

drop policy if exists "tere : suppression" on storage.objects;
create policy "tere : suppression" on storage.objects
  for delete to authenticated
  using (bucket_id = 'tere' and (storage.foldername(name))[1] = public.my_couple_id()::text);

-- Espace utilisé : par Tere, et par toutes les apps du projet (le 1 Go gratuit est commun).
create or replace function public.tere_storage_usage()
returns table (tere_bytes bigint, project_bytes bigint, file_count bigint)
language sql stable security definer
set search_path = public, storage
as $$
  select
    coalesce(sum((o.metadata ->> 'size')::bigint) filter (
      where o.bucket_id = 'tere' and (storage.foldername(o.name))[1] = public.my_couple_id()::text), 0)::bigint,
    coalesce(sum((o.metadata ->> 'size')::bigint), 0)::bigint,
    count(*) filter (where o.bucket_id = 'tere' and (storage.foldername(o.name))[1] = public.my_couple_id()::text)
  from storage.objects o
  where public.my_couple_id() is not null;
$$;
revoke all on function public.tere_storage_usage() from public, anon;
grant execute on function public.tere_storage_usage() to authenticated;

-- ---------------------------------------------------------------------
-- 5. Les proches : un lien secret, sans compte. Ils ne lisent aucune table, seulement ce que
--    renvoient les fonctions ci-dessous : journées publiées (photos, vocaux, mots) et, si vous le
--    voulez, l'itinéraire prévu. Adresses, téléphones, prix, réservations, notes, idées et documents
--    n'en sortent jamais.
-- ---------------------------------------------------------------------

create table if not exists public.tere_follow_links (
  couple_id  uuid primary key references public.couples (id) on delete cascade,
  token      text not null unique check (char_length(token) >= 32),
  created_at timestamptz not null default now()
);

-- L'itinéraire prévu se montre d'office ; un interrupteur le cache.
alter table public.tere_follow_links add column if not exists programme boolean not null default true;

create table if not exists public.tere_followers (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null references public.couples (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 40),
  secret_hash text not null unique,
  blocked     boolean not null default false,
  created_at  timestamptz not null default now()
);
create index if not exists tere_followers_couple_idx on public.tere_followers (couple_id);

create table if not exists public.tere_follow_likes (
  follower_id uuid not null references public.tere_followers (id) on delete cascade,
  couple_id   uuid not null references public.couples (id) on delete cascade,
  day         date not null,
  created_at  timestamptz not null default now(),
  primary key (follower_id, day)
);
create index if not exists tere_follow_likes_couple_idx on public.tere_follow_likes (couple_id, day);

create table if not exists public.tere_follow_comments (
  id          uuid primary key default gen_random_uuid(),
  couple_id   uuid not null references public.couples (id) on delete cascade,
  day         date not null,
  follower_id uuid references public.tere_followers (id) on delete cascade,
  user_id     uuid references auth.users (id) on delete cascade,
  text        text not null check (char_length(btrim(text)) between 1 and 1000),
  created_at  timestamptz not null default now(),
  check ((follower_id is null) <> (user_id is null))
);
create index if not exists tere_follow_comments_couple_idx on public.tere_follow_comments (couple_id, day, created_at);

-- Adresses signées des photos et vocaux publiés : vos téléphones les préparent, `tere_follow_feed` les donne.
create table if not exists public.tere_follow_urls (
  id         uuid primary key, -- celui de tere_files
  couple_id  uuid not null references public.couples (id) on delete cascade,
  url        text not null check (url like '/object/sign/tere/%'),
  expires_at timestamptz not null default now()
);
create index if not exists tere_follow_urls_couple_idx on public.tere_follow_urls (couple_id);
-- L'heure du serveur, pas celle du téléphone. 90 jours : comme dans src/data/adressesProches.ts.
create or replace function public.tere_follow_url_date()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.expires_at := now() + interval '90 days';
  return new;
end;
$$;
drop trigger if exists tere_follow_url_date on public.tere_follow_urls;
create trigger tere_follow_url_date before insert or update on public.tere_follow_urls
  for each row execute function public.tere_follow_url_date();

do $$
declare t text;
begin
  foreach t in array array['tere_follow_links', 'tere_followers', 'tere_follow_likes', 'tere_follow_comments', 'tere_follow_urls']
  loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists "tere : membres" on public.%I', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('create policy "tere : membres" on public.%I for all to authenticated
                    using (public.is_couple_member(couple_id))
                    with check (public.is_couple_member(couple_id))', t);
    execute format('grant select, delete on public.%I to authenticated', t);
  end loop;
end;
$$;
grant update (blocked) on public.tere_followers to authenticated;
grant update (programme) on public.tere_follow_links to authenticated;
grant insert, update on public.tere_follow_urls to authenticated;
-- Vos réponses : seulement en votre nom.
grant insert (couple_id, day, user_id, text) on public.tere_follow_comments to authenticated;
drop policy if exists "tere : en son nom" on public.tere_follow_comments;
create policy "tere : en son nom" on public.tere_follow_comments as restrictive
  for insert to authenticated with check (user_id = auth.uid());

-- Crée le lien, ou le remplace : l'ancien cesse aussitôt de marcher.
create or replace function public.tere_follow_renew()
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_couple uuid := public.my_couple_id();
  v_token text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if v_couple is null then raise exception 'Aucun espace à deux'; end if;
  insert into public.tere_follow_links as l (couple_id, token) values (v_couple, v_token)
  on conflict (couple_id) do update set token = excluded.token, created_at = now();
  return v_token;
end;
$$;
revoke all on function public.tere_follow_renew() from public, anon;
grant execute on function public.tere_follow_renew() to authenticated;

-- Espace visé par un lien ; null si le lien n'existe pas ou plus. Interne.
create or replace function public.tere_follow_couple(p_token text)
returns uuid language sql stable security definer set search_path = '' as $$
  select couple_id from public.tere_follow_links where token = p_token;
$$;
revoke all on function public.tere_follow_couple(text) from public, anon, authenticated;

create or replace function public.tere_follow_hash(p_secret text)
returns text language sql immutable set search_path = '' as $$
  select encode(sha256(convert_to(p_secret, 'UTF8')), 'hex');
$$;
revoke all on function public.tere_follow_hash(text) from public, anon, authenticated;

-- Proche reconnu et autorisé à écrire, sur une journée publiée. Interne.
create or replace function public.tere_follow_who(p_token text, p_secret text, p_day date)
returns public.tere_followers language plpgsql stable security definer set search_path = '' as $$
declare f public.tere_followers;
begin
  select * into f from public.tere_followers
  where couple_id = public.tere_follow_couple(p_token) and secret_hash = public.tere_follow_hash(p_secret);
  if f.id is null then raise exception 'lien ou prénom inconnu'; end if;
  if f.blocked then raise exception 'commentaires fermés'; end if;
  if not exists (select 1 from public.tere_published where couple_id = f.couple_id and day = p_day and deleted_at is null) then
    raise exception 'journée non publiée';
  end if;
  return f;
end;
$$;
revoke all on function public.tere_follow_who(text, text, date) from public, anon, authenticated;

-- Tout ce qu'un proche peut voir, et rien d'autre.
create or replace function public.tere_follow_feed(p_token text, p_secret text default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_couple uuid := public.tere_follow_couple(p_token);
  v_me public.tere_followers;
  v_trip uuid;
  v_today date := (now() at time zone 'Pacific/Tahiti')::date;
begin
  if v_couple is null then return null; end if;
  select id into v_trip from public.tere_trips where couple_id = v_couple and deleted_at is null order by created_at limit 1;
  if p_secret is not null then
    select * into v_me from public.tere_followers where couple_id = v_couple and secret_hash = public.tere_follow_hash(p_secret);
  end if;
  return jsonb_build_object(
    'names', coalesce((select jsonb_agg(split_part(btrim(display_name), ' ', 1) order by display_name) from public.profiles where couple_id = v_couple and btrim(display_name) <> ''), '[]'::jsonb),
    'me', case when v_me.id is null then null else jsonb_build_object('name', v_me.name, 'blocked', v_me.blocked) end,
    'stages', coalesce((
      select jsonb_agg(jsonb_build_object('id', s.id, 'island', s.island, 'name', s.name, 'from', s.arrive_on, 'to', case when s.depart_on <= v_today then s.depart_on end) order by s.arrive_on, s.depart_on)
      from public.tere_stages s where s.couple_id = v_couple and s.trip_id = v_trip and s.deleted_at is null and s.arrive_on <= v_today), '[]'::jsonb),
    -- L'itinéraire prévu, champ par champ : ce qu'on fait, où et quand. Rien d'autre de la fiche.
    'program', case when (select programme from public.tere_follow_links where couple_id = v_couple) then jsonb_build_object(
      'stages', coalesce((
        select jsonb_agg(jsonb_build_object('id', s.id, 'island', s.island, 'name', s.name, 'from', s.arrive_on, 'to', s.depart_on) order by s.arrive_on, s.depart_on)
        from public.tere_stages s where s.couple_id = v_couple and s.trip_id = v_trip and s.deleted_at is null), '[]'::jsonb),
      'items', coalesce((
        select jsonb_agg(jsonb_build_object('id', i.id, 'stage', i.stage_id, 'type', i.type, 'title', i.title, 'start', i.starts_at, 'end', i.ends_at, 'mode', i.details ->> 'mode') order by i.starts_at, i.title)
        from public.tere_items i
        where i.couple_id = v_couple and i.trip_id = v_trip and i.deleted_at is null and i.starts_at is not null and i.status <> 'idee' and i.type <> 'note'), '[]'::jsonb)
    ) end,
    'days', coalesce((
      select jsonb_agg(jsonb_build_object(
        'day', d.day,
        'words', coalesce((
          select jsonb_agg(jsonb_build_object('name', split_part(btrim(p.display_name), ' ', 1), 'text', j.text) order by p.display_name)
          from public.tere_journal j join public.profiles p on p.id = j.user_id
          where j.couple_id = v_couple and j.trip_id = v_trip and j.day = d.day and j.deleted_at is null and btrim(j.text) <> ''), '[]'::jsonb),
        'photos', coalesce((
          select jsonb_agg(jsonb_build_object('id', f.id, 'path', f.storage_path, 'w', f.width, 'h', f.height, 'credit', f.credit,
            'url', (select u.url from public.tere_follow_urls u where u.id = f.id and u.couple_id = v_couple and u.expires_at > now())) order by f.sort_order, f.id)
          from public.tere_files f
          where f.couple_id = v_couple and f.trip_id = v_trip and f.owner_kind = 'day' and f.owner_id = d.day::text and f.kind = 'photo' and f.deleted_at is null), '[]'::jsonb),
        'audio', coalesce((
          select jsonb_agg(jsonb_build_object('id', f.id, 'path', f.storage_path, 'name', f.name,
            'url', (select u.url from public.tere_follow_urls u where u.id = f.id and u.couple_id = v_couple and u.expires_at > now())) order by f.sort_order, f.id)
          from public.tere_files f
          where f.couple_id = v_couple and f.trip_id = v_trip and f.owner_kind = 'day' and f.owner_id = d.day::text and f.kind = 'document' and f.mime like 'audio/%' and f.deleted_at is null), '[]'::jsonb),
        'likes', (select count(*) from public.tere_follow_likes l join public.tere_followers w on w.id = l.follower_id where l.couple_id = v_couple and l.day = d.day and not w.blocked),
        'liked', exists (select 1 from public.tere_follow_likes l where l.follower_id = v_me.id and l.day = d.day),
        'comments', coalesce((
          select jsonb_agg(jsonb_build_object('id', c.id, 'name', coalesce(w.name, split_part(btrim(p.display_name), ' ', 1)), 'text', c.text, 'at', c.created_at, 'owner', c.user_id is not null, 'mine', coalesce(c.follower_id = v_me.id, false)) order by c.created_at)
          from public.tere_follow_comments c
          left join public.tere_followers w on w.id = c.follower_id
          left join public.profiles p on p.id = c.user_id
          where c.couple_id = v_couple and c.day = d.day and not coalesce(w.blocked, false)), '[]'::jsonb)
      ) order by d.day desc)
      from (select distinct day from public.tere_published where couple_id = v_couple and trip_id = v_trip and deleted_at is null) d), '[]'::jsonb)
  );
end;
$$;

-- Un prénom suffit. Renvoie le secret qui reconnaîtra ce téléphone.
create or replace function public.tere_follow_join(p_token text, p_name text)
returns text language plpgsql security definer set search_path = '' as $$
declare
  v_couple uuid := public.tere_follow_couple(p_token);
  v_secret text := replace(gen_random_uuid()::text || gen_random_uuid()::text, '-', '');
begin
  if v_couple is null then raise exception 'lien inconnu'; end if;
  if (select count(*) from public.tere_followers where couple_id = v_couple) >= 100 then raise exception 'trop de proches'; end if;
  insert into public.tere_followers (couple_id, name, secret_hash) values (v_couple, left(btrim(p_name), 40), public.tere_follow_hash(v_secret));
  return v_secret;
end;
$$;

create or replace function public.tere_follow_like(p_token text, p_secret text, p_day date, p_on boolean)
returns void language plpgsql security definer set search_path = '' as $$
declare f public.tere_followers := public.tere_follow_who(p_token, p_secret, p_day);
begin
  if p_on then
    insert into public.tere_follow_likes (follower_id, couple_id, day) values (f.id, f.couple_id, p_day) on conflict do nothing;
  else
    delete from public.tere_follow_likes where follower_id = f.id and day = p_day;
  end if;
end;
$$;

create or replace function public.tere_follow_comment(p_token text, p_secret text, p_day date, p_text text)
returns void language plpgsql security definer set search_path = '' as $$
declare f public.tere_followers := public.tere_follow_who(p_token, p_secret, p_day);
begin
  if (select count(*) from public.tere_follow_comments where follower_id = f.id and created_at > now() - interval '1 hour') >= 30 then
    raise exception 'trop de commentaires, réessaie plus tard';
  end if;
  insert into public.tere_follow_comments (couple_id, day, follower_id, text) values (f.couple_id, p_day, f.id, btrim(p_text));
end;
$$;

-- Un proche peut retirer ses propres commentaires.
create or replace function public.tere_follow_uncomment(p_token text, p_secret text, p_id uuid)
returns void language sql security definer set search_path = '' as $$
  delete from public.tere_follow_comments c using public.tere_followers w
  where c.id = p_id and w.id = c.follower_id and w.couple_id = public.tere_follow_couple(p_token) and w.secret_hash = public.tere_follow_hash(p_secret);
$$;

do $$
declare fn text;
begin
  foreach fn in array array['tere_follow_feed(text, text)', 'tere_follow_join(text, text)', 'tere_follow_like(text, text, date, boolean)',
                            'tere_follow_comment(text, text, date, text)', 'tere_follow_uncomment(text, text, uuid)']
  loop
    execute format('revoke all on function public.%s from public', fn);
    execute format('grant execute on function public.%s to anon, authenticated', fn);
  end loop;
end;
$$;

-- Ancienne méthode, refusée par le stockage : un visiteur sans compte n'a plus aucun accès direct aux fichiers.
drop policy if exists "tere : photos des proches" on storage.objects;
drop function if exists public.tere_follow_photo(text);

-- Demande à l'API de relire la liste des tables.
notify pgrst, 'reload schema';

select 'Tere est prête : ' || count(*) || ' tables installées.' as resultat
from information_schema.tables where table_schema = 'public' and table_name like 'tere\_%';
