-- AGRO'CONNECT — socle : types, référentiels, profils, fonctions d'autorisation
create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- Schéma non exposé par l'API : fonctions d'aide aux politiques RLS et aux triggers
create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated, service_role;

create type public.account_type as enum (
  'agriculteur','eleveur','agriculteur_eleveur','acheteur',
  'vendeur_materiel','fournisseur','technicien');
create type public.app_role as enum ('member','moderator','admin');
create type public.contact_visibility as enum ('members','mutual','private');

-- Texte normalisé (minuscules, sans accents) pour une recherche tolérante
create function private.norm(t text) returns text
language sql immutable parallel safe set search_path = '' as
$$ select lower(extensions.unaccent('extensions.unaccent'::regdictionary, coalesce(t, ''))) $$;

create table public.regions (
  id smallint generated always as identity primary key,
  country_code char(2) not null default 'SN',
  name text not null,
  unique (country_code, name)
);
create table public.departments (
  id smallint generated always as identity primary key,
  region_id smallint not null references public.regions(id),
  name text not null,
  unique (region_id, name),
  unique (id, region_id)
);

create table public.categories (
  id smallint generated always as identity primary key,
  scope text not null check (scope in ('social','market')),
  slug text not null check (slug ~ '^[a-z0-9-]{2,50}$'),
  name_fr text not null check (char_length(name_fr) between 2 and 60),
  name_wo text check (char_length(name_wo) <= 60),
  position smallint not null default 0,
  is_active boolean not null default true,
  unique (scope, slug)
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  first_name text not null check (char_length(trim(first_name)) between 1 and 60),
  last_name text not null check (char_length(trim(last_name)) between 1 and 60),
  account_type public.account_type not null default 'acheteur',
  region_id smallint references public.regions(id),
  department_id smallint,
  commune text check (char_length(commune) <= 80),
  activity text check (char_length(activity) <= 120),
  bio text check (char_length(bio) <= 1500),
  products text[] not null default '{}' check (cardinality(products) <= 20),
  avatar_path text,
  show_online boolean not null default true,
  role public.app_role not null default 'member',
  verified_at timestamptz,
  suspended_at timestamptz,
  suspension_reason text,
  followers_count int not null default 0,
  following_count int not null default 0,
  posts_count int not null default 0,
  created_at timestamptz not null default now(),
  search_text text generated always as (
    private.norm(first_name || ' ' || last_name || ' ' || coalesce(activity,'') || ' ' || coalesce(commune,''))) stored,
  foreign key (department_id, region_id) references public.departments(id, region_id),
  check (avatar_path is null or avatar_path like id::text || '/%')
);
create index profiles_search_idx on public.profiles using gin (search_text extensions.gin_trgm_ops);
create index profiles_region_idx on public.profiles (region_id);

-- Coordonnées isolées : leur lecture dépend du réglage de confidentialité
create table public.profile_contacts (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  phone text check (phone ~ '^\+[0-9]{8,15}$'),
  whatsapp text check (whatsapp ~ '^\+[0-9]{8,15}$'),
  contact_email text check (char_length(contact_email) <= 160 and contact_email like '%_@_%'),
  visibility public.contact_visibility not null default 'private'
);

create table public.follows (
  follower_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  followed_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (follower_id, followed_id),
  check (follower_id <> followed_id)
);
create index follows_followed_idx on public.follows (followed_id);
create index follows_recent_idx on public.follows (follower_id, created_at);

create table public.blocks (
  blocker_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  blocked_id uuid not null references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (blocker_id, blocked_id),
  check (blocker_id <> blocked_id)
);
create index blocks_blocked_idx on public.blocks (blocked_id);

-- ───────────── Fonctions d'autorisation ─────────────
create function private.is_staff() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles
    where id = (select auth.uid()) and role in ('moderator','admin') and suspended_at is null) $$;

create function private.is_admin() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles
    where id = (select auth.uid()) and role = 'admin' and suspended_at is null) $$;

create function private.is_active() returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles
    where id = (select auth.uid()) and suspended_at is null) $$;

create function private.is_blocked(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocks
    where (blocker_id = (select auth.uid()) and blocked_id = other)
       or (blocker_id = other and blocked_id = (select auth.uid()))) $$;

create function private.has_blocked(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.blocks where blocker_id = (select auth.uid()) and blocked_id = other) $$;

-- Contenu d'un auteur visible : auteur non suspendu, aucun blocage entre les deux
create function private.can_view_author(author uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select not exists (select 1 from public.profiles where id = author and suspended_at is not null)
     and not private.is_blocked(author) $$;

create function private.is_mutual(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.follows where follower_id = (select auth.uid()) and followed_id = other)
     and exists (select 1 from public.follows where follower_id = other and followed_id = (select auth.uid())) $$;

-- ───────────── Anti-spam : trigger générique (colonne auteur, maximum, fenêtre) ─────────────
create function private.rate_limit() returns trigger
language plpgsql security definer set search_path = '' as $$
declare n int; uid uuid := auth.uid();
begin
  if uid is null then return new; end if;
  -- verrou par auteur et par table : des requêtes simultanées ne contournent pas la limite
  perform pg_advisory_xact_lock(hashtextextended(tg_table_name || uid::text, 0));
  execute format('select count(*) from %I.%I where %I = $1 and created_at > now() - $2::interval',
    tg_table_schema, tg_table_name, tg_argv[0]) into n using uid, tg_argv[2];
  if n >= tg_argv[1]::int then
    raise exception 'RATE_LIMIT' using errcode = 'P0001',
      hint = 'Trop d''actions en peu de temps. Patientez avant de réessayer.';
  end if;
  return new;
end $$;

create trigger follows_rate before insert on public.follows
  for each row execute function private.rate_limit('follower_id','100','1 hour');

-- ───────────── Création automatique du profil à l'inscription ─────────────
-- Le rôle n'est jamais lu depuis les métadonnées : elles sont contrôlées par l'utilisateur.
create function private.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare m jsonb := coalesce(new.raw_user_meta_data, '{}');
begin
  insert into public.profiles (id, first_name, last_name, account_type, region_id, department_id, commune)
  values (new.id,
    coalesce(nullif(trim(m->>'first_name'), ''), 'Membre'),
    coalesce(nullif(trim(m->>'last_name'), ''), 'Agro''Connect'),
    coalesce(nullif(m->>'account_type',''), 'acheteur')::public.account_type,
    nullif(m->>'region_id','')::smallint,
    nullif(m->>'department_id','')::smallint,
    nullif(trim(m->>'commune'), ''));
  insert into public.profile_contacts (user_id, phone) values (new.id, nullif(m->>'phone',''));
  return new;
end $$;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function private.handle_new_user();

create function private.follows_count() returns trigger
language plpgsql security definer set search_path = '' as $$
declare d int := case tg_op when 'INSERT' then 1 else -1 end; r public.follows := coalesce(new, old);
begin
  update public.profiles set followers_count = greatest(followers_count + d, 0) where id = r.followed_id;
  update public.profiles set following_count = greatest(following_count + d, 0) where id = r.follower_id;
  return null;
end $$;
create trigger follows_count after insert or delete on public.follows
  for each row execute function private.follows_count();

create function private.on_block() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  delete from public.follows
   where (follower_id = new.blocker_id and followed_id = new.blocked_id)
      or (follower_id = new.blocked_id and followed_id = new.blocker_id);
  return null;
end $$;
create trigger on_block after insert on public.blocks
  for each row execute function private.on_block();

-- ───────────── RLS ─────────────
alter table public.regions enable row level security;
alter table public.departments enable row level security;
alter table public.categories enable row level security;
alter table public.profiles enable row level security;
alter table public.profile_contacts enable row level security;
alter table public.follows enable row level security;
alter table public.blocks enable row level security;

create policy "lecture publique" on public.regions for select using (true);
create policy "lecture publique" on public.departments for select using (true);
create policy "lecture publique" on public.categories for select using (true);
create policy "admin ajoute" on public.categories for insert to authenticated with check ((select private.is_admin()));
create policy "admin modifie" on public.categories for update to authenticated
  using ((select private.is_admin())) with check ((select private.is_admin()));

create policy "profils visibles" on public.profiles for select using (
  id = (select auth.uid()) or (select private.is_staff())
  or (suspended_at is null and not private.is_blocked(id))
  -- la personne qui a bloqué doit pouvoir retrouver le profil pour le débloquer
  or private.has_blocked(id));
create policy "modifier son profil" on public.profiles for update to authenticated
  using (id = (select auth.uid()) and (select private.is_active())) with check (id = (select auth.uid()));

create policy "modifier ses coordonnées" on public.profile_contacts for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
-- la politique de lecture est créée avec la marketplace (elle dépend des annonces)

create policy "abonnements visibles" on public.follows for select to authenticated using (true);
create policy "suivre" on public.follows for insert to authenticated with check (
  follower_id = (select auth.uid()) and (select private.is_active()) and private.can_view_author(followed_id));
create policy "ne plus suivre" on public.follows for delete to authenticated using (follower_id = (select auth.uid()));

create policy "ses blocages" on public.blocks for select to authenticated using (blocker_id = (select auth.uid()));
create policy "bloquer" on public.blocks for insert to authenticated with check (blocker_id = (select auth.uid()));
create policy "débloquer" on public.blocks for delete to authenticated using (blocker_id = (select auth.uid()));
