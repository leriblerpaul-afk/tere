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
                           'tere_likes', 'tere_journal', 'tere_files']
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
values ('tere', 'tere', false, 5242880, array['image/jpeg', 'image/webp', 'application/pdf'])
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

-- Demande à l'API de relire la liste des tables.
notify pgrst, 'reload schema';

select 'Tere est prête : ' || count(*) || ' tables installées.' as resultat
from information_schema.tables where table_schema = 'public' and table_name like 'tere\_%';
