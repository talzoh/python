-- AgroLink : installation complète, pour un projet Supabase NEUF. À exécuter une seule fois.
-- Fichier généré par scripts/installation-sql.mjs : ne pas modifier à la main.
begin;

-- ═════ 20260101000100_socle.sql ═════
-- AgroLink — socle : types, référentiels, profils, fonctions d'autorisation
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
    coalesce(nullif(trim(m->>'last_name'), ''), 'AgroLink'),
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

-- ═════ 20260101000200_reseau_social.sql ═════
-- Publications, tutoriels, médias, réactions, commentaires
create type public.post_kind as enum ('actualite','question','conseil','recolte','elevage','tutoriel');
create type public.media_kind as enum ('image','video');

create table public.posts (
  id uuid primary key default gen_random_uuid(),
  author_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  kind public.post_kind not null default 'actualite',
  category_id smallint references public.categories(id),
  body text not null default '' check (char_length(body) <= 5000),
  shared_post_id uuid references public.posts(id) on delete set null,
  is_share boolean not null default false,
  accepted_comment_id uuid,
  likes_count int not null default 0,
  comments_count int not null default 0,
  shares_count int not null default 0,
  hidden_at timestamptz,
  created_at timestamptz not null default now(),
  edited_at timestamptz,
  search_text text generated always as (private.norm(body)) stored
);
create index posts_recent_idx on public.posts (created_at desc, id desc);
create index posts_author_idx on public.posts (author_id, created_at desc);
create index posts_category_idx on public.posts (category_id, created_at desc);
create index posts_kind_idx on public.posts (kind, created_at desc);
create index posts_shared_idx on public.posts (shared_post_id);
create index posts_search_idx on public.posts using gin (search_text extensions.gin_trgm_ops);

-- Un tutoriel est une publication enrichie : il hérite des commentaires, j'aime, partages et signalements
create table public.tutorials (
  post_id uuid primary key references public.posts(id) on delete cascade,
  title text not null check (char_length(trim(title)) between 5 and 140),
  materials text[] not null default '{}' check (cardinality(materials) <= 40),
  steps text[] not null check (cardinality(steps) between 1 and 40),
  cost_xof bigint check (cost_xof between 0 and 10000000000),
  results text check (char_length(results) <= 2000),
  search_text text generated always as (private.norm(title)) stored
);
create index tutorials_search_idx on public.tutorials using gin (search_text extensions.gin_trgm_ops);

create table public.post_media (
  id bigint generated always as identity primary key,
  post_id uuid not null references public.posts(id) on delete cascade,
  kind public.media_kind not null,
  path text not null,
  thumb_path text,
  width int check (width between 1 and 10000),
  height int check (height between 1 and 10000),
  size_bytes int check (size_bytes >= 0),
  position smallint not null default 0 check (position between 0 and 9),
  unique (post_id, position)
);

create table public.post_likes (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index post_likes_user_idx on public.post_likes (user_id, created_at);
create table public.post_saves (
  post_id uuid not null references public.posts(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post_id, user_id)
);
create index post_saves_user_idx on public.post_saves (user_id, created_at desc);

create table public.comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.posts(id) on delete cascade,
  author_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  parent_id uuid,
  body text not null check (char_length(trim(body)) between 1 and 2000),
  hidden_at timestamptz,
  created_at timestamptz not null default now(),
  unique (id, post_id),
  -- une réponse appartient forcément à la même publication que son parent
  foreign key (parent_id, post_id) references public.comments(id, post_id) on delete cascade
);
create index comments_post_idx on public.comments (post_id, created_at);
create index comments_parent_idx on public.comments (parent_id);
create index comments_author_idx on public.comments (author_id, created_at);
alter table public.posts add foreign key (accepted_comment_id, id)
  references public.comments(id, post_id) on delete set null (accepted_comment_id)
  deferrable initially deferred; -- vérifié en fin de transaction : les suppressions en cascade restent possibles

create trigger posts_rate before insert on public.posts
  for each row execute function private.rate_limit('author_id','20','1 hour');
create trigger comments_rate before insert on public.comments
  for each row execute function private.rate_limit('author_id','15','1 minute');
create trigger likes_rate before insert on public.post_likes
  for each row execute function private.rate_limit('user_id','60','1 minute');

-- Un seul niveau de réponses ; partager un partage renvoie à l'original
create function private.comments_flatten() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.parent_id is not null then
    select coalesce(c.parent_id, c.id) into new.parent_id from public.comments c where c.id = new.parent_id;
  end if;
  return new;
end $$;
create trigger comments_flatten before insert on public.comments
  for each row execute function private.comments_flatten();

create function private.posts_normalize() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    if new.body is distinct from old.body then new.edited_at := now(); end if;
  elsif new.shared_post_id is not null then
    new.is_share := true;
    select coalesce(p.shared_post_id, p.id) into new.shared_post_id from public.posts p where p.id = new.shared_post_id;
  end if;
  return new;
end $$;
create trigger posts_normalize before insert or update on public.posts
  for each row execute function private.posts_normalize();

create function private.posts_count() returns trigger
language plpgsql security definer set search_path = '' as $$
declare d int := case tg_op when 'INSERT' then 1 else -1 end; r public.posts := coalesce(new, old);
begin
  update public.profiles set posts_count = greatest(posts_count + d, 0) where id = r.author_id;
  if r.shared_post_id is not null then
    update public.posts set shares_count = greatest(shares_count + d, 0) where id = r.shared_post_id;
  end if;
  return null;
end $$;
create trigger posts_count after insert or delete on public.posts
  for each row execute function private.posts_count();

create function private.likes_count() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.posts set likes_count = greatest(likes_count + case tg_op when 'INSERT' then 1 else -1 end, 0)
   where id = coalesce(new.post_id, old.post_id);
  return null;
end $$;
create trigger likes_count after insert or delete on public.post_likes
  for each row execute function private.likes_count();

create function private.comments_count() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.posts set comments_count = greatest(comments_count + case tg_op when 'INSERT' then 1 else -1 end, 0)
   where id = coalesce(new.post_id, old.post_id);
  return null;
end $$;
create trigger comments_count after insert or delete on public.comments
  for each row execute function private.comments_count();

-- ───────────── RLS ─────────────
alter table public.posts enable row level security;
alter table public.tutorials enable row level security;
alter table public.post_media enable row level security;
alter table public.post_likes enable row level security;
alter table public.post_saves enable row level security;
alter table public.comments enable row level security;

create policy "publications visibles" on public.posts for select using (
  author_id = (select auth.uid()) or (hidden_at is null and private.can_view_author(author_id)) or (select private.is_staff()));
create policy "publier" on public.posts for insert to authenticated with check (
  author_id = (select auth.uid()) and (select private.is_active()));
create policy "modifier sa publication" on public.posts for update to authenticated
  using (author_id = (select auth.uid()) and (select private.is_active())) with check (author_id = (select auth.uid()));
create policy "supprimer sa publication" on public.posts for delete to authenticated using (author_id = (select auth.uid()));

-- Les sous-requêtes sur posts passent elles-mêmes par la RLS de posts
create policy "suit la publication" on public.tutorials for select using (exists (select 1 from public.posts p where p.id = post_id));
create policy "auteur ajoute" on public.tutorials for insert to authenticated with check (
  exists (select 1 from public.posts p where p.id = post_id and p.author_id = (select auth.uid()) and p.kind = 'tutoriel'));
create policy "suit la publication" on public.post_media for select using (exists (select 1 from public.posts p where p.id = post_id));
create policy "auteur ajoute" on public.post_media for insert to authenticated with check (
  exists (select 1 from public.posts p where p.id = post_id and p.author_id = (select auth.uid()))
  and path like (select auth.uid())::text || '/%'
  and (thumb_path is null or thumb_path like (select auth.uid())::text || '/%'));

-- Chacun ne lit que ses propres réactions ; les totaux publics sont dans posts
create policy "ses j'aime" on public.post_likes for select to authenticated using (user_id = (select auth.uid()));
create policy "aimer" on public.post_likes for insert to authenticated with check (
  user_id = (select auth.uid()) and (select private.is_active()) and exists (select 1 from public.posts p where p.id = post_id));
create policy "ne plus aimer" on public.post_likes for delete to authenticated using (user_id = (select auth.uid()));
create policy "ses enregistrements" on public.post_saves for select to authenticated using (user_id = (select auth.uid()));
create policy "enregistrer" on public.post_saves for insert to authenticated with check (
  user_id = (select auth.uid()) and exists (select 1 from public.posts p where p.id = post_id));
create policy "retirer" on public.post_saves for delete to authenticated using (user_id = (select auth.uid()));

create policy "commentaires visibles" on public.comments for select using (
  author_id = (select auth.uid()) or (select private.is_staff())
  or (hidden_at is null and private.can_view_author(author_id) and exists (select 1 from public.posts p where p.id = post_id)));
create policy "commenter" on public.comments for insert to authenticated with check (
  author_id = (select auth.uid()) and (select private.is_active()) and exists (select 1 from public.posts p where p.id = post_id));
create policy "supprimer son commentaire" on public.comments for delete to authenticated using (author_id = (select auth.uid()));

-- ───────────── API ─────────────
-- Création atomique (publication + médias + tutoriel). SECURITY INVOKER : la RLS s'applique.
create function public.create_post(
  p_kind public.post_kind, p_body text, p_category_id smallint default null,
  p_media jsonb default '[]', p_tutorial jsonb default null, p_shared_post_id uuid default null
) returns uuid language plpgsql security invoker set search_path = '' as $$
declare v_id uuid;
begin
  if jsonb_array_length(p_media) > 10 then raise exception 'TOO_MANY_MEDIA'; end if;
  if trim(coalesce(p_body,'')) = '' and jsonb_array_length(p_media) = 0 and p_shared_post_id is null then
    raise exception 'EMPTY_POST';
  end if;
  if (p_kind = 'tutoriel') <> (p_tutorial is not null) then raise exception 'INVALID_TUTORIAL'; end if;
  if p_shared_post_id is not null and not exists (select 1 from public.posts where id = p_shared_post_id) then
    raise exception 'NOT_FOUND';
  end if;
  insert into public.posts (kind, body, category_id, shared_post_id)
  values (p_kind, trim(coalesce(p_body,'')), p_category_id, p_shared_post_id) returning id into v_id;
  insert into public.post_media (post_id, kind, path, thumb_path, width, height, size_bytes, position)
  select v_id, (m->>'kind')::public.media_kind, m->>'path', m->>'thumb_path',
         (m->>'width')::int, (m->>'height')::int, (m->>'size_bytes')::int, (o - 1)::smallint
    from jsonb_array_elements(p_media) with ordinality as t(m, o);
  if p_tutorial is not null then
    insert into public.tutorials (post_id, title, materials, steps, cost_xof, results)
    values (v_id, trim(p_tutorial->>'title'),
      array(select jsonb_array_elements_text(coalesce(p_tutorial->'materials','[]'))),
      array(select jsonb_array_elements_text(p_tutorial->'steps')),
      (p_tutorial->>'cost_xof')::bigint, nullif(trim(p_tutorial->>'results'),''));
  end if;
  return v_id;
end $$;

create function public.feed_following() returns setof public.posts
language sql stable security invoker set search_path = '' as $$
  select p.* from public.posts p
   where p.author_id = (select auth.uid())
      or p.author_id in (select followed_id from public.follows where follower_id = (select auth.uid())) $$;

-- ═════ 20260101000300_marketplace.sql ═════
create type public.listing_status as enum ('active','paused','sold');

create table public.listings (
  id uuid primary key default gen_random_uuid(),
  seller_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  category_id smallint not null references public.categories(id),
  title text not null check (char_length(trim(title)) between 3 and 120),
  description text not null default '' check (char_length(description) <= 4000),
  price_xof bigint not null check (price_xof between 1 and 10000000000),
  unit text not null check (char_length(unit) between 1 and 30),
  quantity numeric(14,2) not null check (quantity >= 0),
  negotiable boolean not null default false,
  show_phone boolean not null default false,
  region_id smallint not null references public.regions(id),
  department_id smallint,
  commune text check (char_length(commune) <= 80),
  status public.listing_status not null default 'active',
  favorites_count int not null default 0,
  sponsored_until timestamptz,
  hidden_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  search_text text generated always as (private.norm(title || ' ' || description)) stored,
  foreign key (department_id, region_id) references public.departments(id, region_id)
);
create index listings_recent_idx on public.listings (status, created_at desc);
create index listings_price_idx on public.listings (status, price_xof);
create index listings_region_idx on public.listings (region_id, created_at desc);
create index listings_category_idx on public.listings (category_id, created_at desc);
create index listings_seller_idx on public.listings (seller_id, created_at desc);
create index listings_search_idx on public.listings using gin (search_text extensions.gin_trgm_ops);

create table public.listing_media (
  id bigint generated always as identity primary key,
  listing_id uuid not null references public.listings(id) on delete cascade,
  kind public.media_kind not null,
  path text not null,
  thumb_path text,
  width int check (width between 1 and 10000),
  height int check (height between 1 and 10000),
  size_bytes int check (size_bytes >= 0),
  position smallint not null default 0 check (position between 0 and 9),
  unique (listing_id, position)
);
create table public.listing_favorites (
  listing_id uuid not null references public.listings(id) on delete cascade,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (listing_id, user_id)
);
create index listing_favorites_user_idx on public.listing_favorites (user_id, created_at desc);

create trigger listings_rate before insert on public.listings
  for each row execute function private.rate_limit('seller_id','20','1 day');

create function private.touch() returns trigger language plpgsql set search_path = '' as $$
begin new.updated_at := now(); return new; end $$;
create trigger listings_touch before update of title, description, price_xof, quantity, status on public.listings
  for each row execute function private.touch();

create function private.favorites_count() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.listings set favorites_count = greatest(favorites_count + case tg_op when 'INSERT' then 1 else -1 end, 0)
   where id = coalesce(new.listing_id, old.listing_id);
  return null;
end $$;
create trigger favorites_count after insert or delete on public.listing_favorites
  for each row execute function private.favorites_count();

alter table public.listings enable row level security;
alter table public.listing_media enable row level security;
alter table public.listing_favorites enable row level security;

create policy "annonces visibles" on public.listings for select using (
  seller_id = (select auth.uid()) or (select private.is_staff())
  or (hidden_at is null and status <> 'paused' and private.can_view_author(seller_id)));
create policy "vendre" on public.listings for insert to authenticated with check (
  seller_id = (select auth.uid()) and (select private.is_active()));
create policy "gérer son annonce" on public.listings for update to authenticated
  using (seller_id = (select auth.uid()) and (select private.is_active())) with check (seller_id = (select auth.uid()));
create policy "supprimer son annonce" on public.listings for delete to authenticated using (seller_id = (select auth.uid()));

create policy "suit l'annonce" on public.listing_media for select using (exists (select 1 from public.listings l where l.id = listing_id));
create policy "vendeur ajoute" on public.listing_media for insert to authenticated with check (
  exists (select 1 from public.listings l where l.id = listing_id and l.seller_id = (select auth.uid()))
  and path like (select auth.uid())::text || '/%'
  and (thumb_path is null or thumb_path like (select auth.uid())::text || '/%'));
create policy "vendeur retire" on public.listing_media for delete to authenticated using (
  exists (select 1 from public.listings l where l.id = listing_id and l.seller_id = (select auth.uid())));

create policy "ses favoris" on public.listing_favorites for select to authenticated using (user_id = (select auth.uid()));
create policy "ajouter favori" on public.listing_favorites for insert to authenticated with check (
  user_id = (select auth.uid()) and exists (select 1 from public.listings l where l.id = listing_id));
create policy "retirer favori" on public.listing_favorites for delete to authenticated using (user_id = (select auth.uid()));

-- Coordonnées : jamais accessibles sans compte
create policy "coordonnées selon confidentialité" on public.profile_contacts for select to authenticated using (
  user_id = (select auth.uid())
  or ((select private.is_active()) and private.can_view_author(user_id) and (
       visibility = 'members' or (visibility = 'mutual' and private.is_mutual(user_id)))));

-- Le numéro d'une annonce passe par cette fonction : elle ne renvoie que le téléphone,
-- et pas l'e-mail ni WhatsApp d'un vendeur qui les garde privés.
create function public.listing_phone(p_listing_id uuid) returns text
language sql stable security definer set search_path = '' as $$
  select c.phone from public.listings l join public.profile_contacts c on c.user_id = l.seller_id
   where l.id = p_listing_id and l.show_phone and l.status = 'active' and l.hidden_at is null
     and private.is_active() and private.can_view_author(l.seller_id) $$;

create function public.save_listing(p_id uuid, p_data jsonb, p_media jsonb default '[]') returns uuid
language plpgsql security invoker set search_path = '' as $$
declare v_id uuid := p_id;
begin
  if jsonb_array_length(p_media) > 8 then raise exception 'TOO_MANY_MEDIA'; end if;
  if v_id is null then
    insert into public.listings (category_id, title, description, price_xof, unit, quantity, negotiable, show_phone, region_id, department_id, commune)
    values ((p_data->>'category_id')::smallint, trim(p_data->>'title'), trim(coalesce(p_data->>'description','')),
      (p_data->>'price_xof')::bigint, p_data->>'unit', (p_data->>'quantity')::numeric,
      (p_data->>'negotiable')::boolean, (p_data->>'show_phone')::boolean,
      (p_data->>'region_id')::smallint, (p_data->>'department_id')::smallint, nullif(trim(p_data->>'commune'),''))
    returning id into v_id;
  else
    update public.listings set category_id = (p_data->>'category_id')::smallint, title = trim(p_data->>'title'),
      description = trim(coalesce(p_data->>'description','')), price_xof = (p_data->>'price_xof')::bigint,
      unit = p_data->>'unit', quantity = (p_data->>'quantity')::numeric,
      negotiable = (p_data->>'negotiable')::boolean, show_phone = (p_data->>'show_phone')::boolean,
      region_id = (p_data->>'region_id')::smallint, department_id = (p_data->>'department_id')::smallint,
      commune = nullif(trim(p_data->>'commune'),'')
    where id = v_id and seller_id = (select auth.uid());
    if not found then raise exception 'NOT_FOUND'; end if;
    delete from public.listing_media where listing_id = v_id;
  end if;
  insert into public.listing_media (listing_id, kind, path, thumb_path, width, height, size_bytes, position)
  select v_id, (m->>'kind')::public.media_kind, m->>'path', m->>'thumb_path',
         (m->>'width')::int, (m->>'height')::int, (m->>'size_bytes')::int, (o - 1)::smallint
    from jsonb_array_elements(p_media) with ordinality as t(m, o);
  return v_id;
end $$;

-- ═════ 20260101000400_messagerie.sql ═════
create type public.conversation_kind as enum ('direct','group','community');
create type public.message_kind as enum ('text','image','video','audio','file');

create table public.conversations (
  id uuid primary key default gen_random_uuid(),
  kind public.conversation_kind not null,
  title text check (char_length(trim(title)) between 2 and 80),
  description text check (char_length(description) <= 300),
  listing_id uuid references public.listings(id) on delete set null,
  region_id smallint references public.regions(id),
  category_id smallint references public.categories(id),
  created_by uuid references public.profiles(id) on delete set null,
  direct_key text unique,
  members_count int not null default 0,
  created_at timestamptz not null default now(),
  last_message_at timestamptz not null default now(),
  check (kind = 'direct' or title is not null)
);
create index conversations_creator_idx on public.conversations (created_by, created_at);
create index conversations_listing_idx on public.conversations (listing_id);

create table public.conversation_members (
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references public.profiles(id) on delete cascade,
  is_owner boolean not null default false,
  joined_at timestamptz not null default now(),
  last_read_at timestamptz not null default now(),
  primary key (conversation_id, user_id)
);
create index conversation_members_user_idx on public.conversation_members (user_id);

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  kind public.message_kind not null default 'text',
  body text not null default '' check (char_length(body) <= 4000),
  attachment_path text,
  attachment_name text check (char_length(attachment_name) <= 200),
  attachment_mime text check (char_length(attachment_mime) <= 100),
  attachment_size int check (attachment_size between 0 and 52428800),
  duration_s int check (duration_s between 0 and 3600),
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  search_text text generated always as (private.norm(body)) stored,
  check (deleted_at is not null or (kind = 'text' and trim(body) <> '' and attachment_path is null)
         or (kind <> 'text' and attachment_path is not null)),
  check (attachment_path is null or attachment_path like conversation_id::text || '/' || sender_id::text || '/%')
);
create index messages_conversation_idx on public.messages (conversation_id, created_at desc);
create index messages_sender_idx on public.messages (sender_id, created_at);
create index messages_search_idx on public.messages using gin (search_text extensions.gin_trgm_ops);

-- Présence légère : un battement périodique plutôt qu'une connexion permanente (économie de données)
create table public.presence (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  last_seen_at timestamptz not null default now()
);

create trigger messages_rate before insert on public.messages
  for each row execute function private.rate_limit('sender_id','40','1 minute');
create trigger conversations_rate before insert on public.conversations
  for each row execute function private.rate_limit('created_by','30','1 hour');

create function private.is_member(conv uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.conversation_members where conversation_id = conv and user_id = (select auth.uid())) $$;

-- Écrire : être membre actif et, en privé, ne pas être bloqué par l'autre ni face à un compte suspendu
create function private.can_post(conv uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select private.is_active() and private.is_member(conv) and not exists (
    select 1 from public.conversations c join public.conversation_members m on m.conversation_id = c.id
     where c.id = conv and c.kind = 'direct' and m.user_id <> (select auth.uid()) and not private.can_view_author(m.user_id)) $$;

create function private.sees_presence(other uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles where id = other and show_online)
     and not private.is_blocked(other)
     and exists (select 1 from public.conversation_members a join public.conversation_members b using (conversation_id)
                 where a.user_id = (select auth.uid()) and b.user_id = other) $$;

create function private.members_count() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.conversations set members_count = greatest(members_count + case tg_op when 'INSERT' then 1 else -1 end, 0)
   where id = coalesce(new.conversation_id, old.conversation_id);
  return null;
end $$;
create trigger members_count after insert or delete on public.conversation_members
  for each row execute function private.members_count();

alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.presence enable row level security;

create policy "ses conversations et les communautés" on public.conversations for select to authenticated using (
  kind = 'community' or private.is_member(id));
create policy "membres entre eux" on public.conversation_members for select to authenticated using (
  user_id = (select auth.uid()) or private.is_member(conversation_id));
create policy "quitter un groupe" on public.conversation_members for delete to authenticated using (
  user_id = (select auth.uid())
  and exists (select 1 from public.conversations c where c.id = conversation_id and c.kind <> 'direct'));
create policy "messages des membres" on public.messages for select to authenticated using (private.is_member(conversation_id));
create policy "écrire" on public.messages for insert to authenticated with check (
  sender_id = (select auth.uid()) and private.can_post(conversation_id));
create policy "présence" on public.presence for select to authenticated using (
  user_id = (select auth.uid()) or private.sees_presence(user_id));

-- ───────────── API ─────────────
create function public.start_direct_conversation(p_other uuid, p_listing_id uuid default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); v_id uuid; v_key text;
begin
  if me is null or not private.is_active() then raise exception 'FORBIDDEN'; end if;
  if p_other = me or not private.can_view_author(p_other)
     or not exists (select 1 from public.profiles where id = p_other) then raise exception 'FORBIDDEN'; end if;
  if p_listing_id is not null and not exists (
    select 1 from public.listings where id = p_listing_id and seller_id in (p_other, me) and hidden_at is null) then
    raise exception 'NOT_FOUND';
  end if;
  v_key := least(me, p_other)::text || ':' || greatest(me, p_other)::text || ':' || coalesce(p_listing_id::text, '');
  select id into v_id from public.conversations where direct_key = v_key;
  if v_id is not null then return v_id; end if;
  insert into public.conversations (kind, listing_id, created_by, direct_key)
  values ('direct', p_listing_id, me, v_key)
  on conflict (direct_key) do update set direct_key = excluded.direct_key returning id into v_id;
  insert into public.conversation_members (conversation_id, user_id) values (v_id, me), (v_id, p_other)
  on conflict do nothing;
  return v_id;
end $$;

create function public.create_group(p_title text, p_members uuid[]) returns uuid
language plpgsql security definer set search_path = '' as $$
declare me uuid := auth.uid(); v_id uuid;
begin
  if me is null or not private.is_active() then raise exception 'FORBIDDEN'; end if;
  if cardinality(p_members) not between 1 and 100 then raise exception 'INVALID_MEMBERS'; end if;
  insert into public.conversations (kind, title, created_by) values ('group', trim(p_title), me) returning id into v_id;
  insert into public.conversation_members (conversation_id, user_id, is_owner) values (v_id, me, true);
  insert into public.conversation_members (conversation_id, user_id)
  select v_id, p.id from public.profiles p
   where p.id = any(p_members) and p.id <> me and private.can_view_author(p.id);
  return v_id;
end $$;

create function public.add_group_members(p_conversation_id uuid, p_members uuid[]) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_active() or not exists (
    select 1 from public.conversation_members m join public.conversations c on c.id = m.conversation_id
     where c.id = p_conversation_id and c.kind = 'group' and m.user_id = auth.uid() and m.is_owner)
  then raise exception 'FORBIDDEN'; end if;
  insert into public.conversation_members (conversation_id, user_id)
  select p_conversation_id, p.id from public.profiles p
   where p.id = any(p_members[1:100]) and private.can_view_author(p.id)
  on conflict do nothing;
end $$;

create function public.join_community(p_conversation_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null or not private.is_active()
     or not exists (select 1 from public.conversations where id = p_conversation_id and kind = 'community')
  then raise exception 'FORBIDDEN'; end if;
  insert into public.conversation_members (conversation_id, user_id) values (p_conversation_id, auth.uid()) on conflict do nothing;
end $$;

create function public.delete_message(p_message_id uuid) returns text
language plpgsql security definer set search_path = '' as $$
declare v_path text;
begin
  select attachment_path into v_path from public.messages
   where id = p_message_id and sender_id = auth.uid() and deleted_at is null for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  update public.messages set deleted_at = now(), body = '', attachment_path = null, attachment_name = null,
    attachment_mime = null, attachment_size = null, duration_s = null where id = p_message_id;
  return v_path;
end $$;

create function public.heartbeat() returns void
language sql security definer set search_path = '' as $$
  insert into public.presence (user_id, last_seen_at)
  select id, now() from public.profiles where id = auth.uid()
  on conflict (user_id) do update set last_seen_at = now() $$;

create function public.my_conversations() returns table (
  id uuid, kind public.conversation_kind, title text, listing_id uuid, listing_title text,
  other_id uuid, other_first_name text, other_last_name text, other_avatar text, other_verified boolean,
  last_message_at timestamptz, last_kind public.message_kind, last_body text, last_sender_id uuid, last_deleted boolean, unread int
) language sql stable security definer set search_path = '' as $$
  select c.id, c.kind, c.title, c.listing_id, l.title,
         o.id, o.first_name, o.last_name, o.avatar_path, o.verified_at is not null,
         c.last_message_at, lm.kind, left(lm.body, 120), lm.sender_id, lm.deleted_at is not null,
         (select count(*)::int from (select 1 from public.messages x
            where x.conversation_id = c.id and x.created_at > m.last_read_at and x.sender_id <> m.user_id limit 100) z)
    from public.conversation_members m
    join public.conversations c on c.id = m.conversation_id
    left join public.listings l on l.id = c.listing_id
    left join lateral (select p.* from public.conversation_members om join public.profiles p on p.id = om.user_id
                        where c.kind = 'direct' and om.conversation_id = c.id and om.user_id <> m.user_id limit 1) o on true
    left join lateral (select * from public.messages x where x.conversation_id = c.id order by x.created_at desc limit 1) lm on true
   where m.user_id = (select auth.uid())
     -- une conversation privée ouverte mais encore vide n'apparaît que chez son initiateur
     and (c.kind <> 'direct' or lm.id is not null or c.created_by = m.user_id)
   order by c.last_message_at desc limit 200 $$;

-- ═════ 20260101000500_exploitation.sql ═════
-- Carnet d'exploitation : données strictement personnelles.
-- Les clés étrangères composites (id, owner_id) interdisent de rattacher une ligne à l'exploitation d'autrui.
create type public.crop_status as enum ('planifiee','en_cours','recoltee','abandonnee');
create type public.crop_event_kind as enum ('semis','irrigation','fertilisation','traitement','entretien','recolte','autre');
create type public.animal_species as enum ('bovin','ovin','caprin','volaille','porcin','equin','asin','camelin','lapin','poisson','autre');
create type public.animal_status as enum ('actif','vendu','mort');
create type public.animal_event_kind as enum ('pesee','alimentation','vaccination','soin','saillie','mise_bas','vente','mortalite','autre');
create type public.transaction_kind as enum ('depense','recette');

create table public.farms (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  name text not null check (char_length(trim(name)) between 2 and 80),
  region_id smallint references public.regions(id),
  commune text check (char_length(commune) <= 80),
  area_ha numeric(10,2) check (area_ha >= 0),
  created_at timestamptz not null default now(),
  unique (id, owner_id)
);
create table public.plots (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  farm_id uuid not null,
  name text not null check (char_length(trim(name)) between 1 and 80),
  area_ha numeric(10,2) check (area_ha >= 0),
  soil text check (char_length(soil) <= 60),
  created_at timestamptz not null default now(),
  unique (id, owner_id),
  foreign key (farm_id, owner_id) references public.farms(id, owner_id) on delete cascade
);
create table public.crops (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  plot_id uuid not null,
  name text not null check (char_length(trim(name)) between 2 and 80),
  variety text check (char_length(variety) <= 80),
  sown_on date,
  expected_harvest_on date,
  status public.crop_status not null default 'en_cours',
  created_at timestamptz not null default now(),
  unique (id, owner_id),
  foreign key (plot_id, owner_id) references public.plots(id, owner_id) on delete cascade,
  check (expected_harvest_on is null or sown_on is null or expected_harvest_on >= sown_on)
);
create table public.crop_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  crop_id uuid not null,
  kind public.crop_event_kind not null,
  happened_on date not null default current_date,
  quantity numeric(14,2) check (quantity >= 0),
  unit text check (char_length(unit) <= 30),
  cost_xof bigint check (cost_xof between 0 and 10000000000),
  notes text check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  unique (id, owner_id),
  foreign key (crop_id, owner_id) references public.crops(id, owner_id) on delete cascade,
  check (kind <> 'recolte' or (quantity is not null and unit is not null))
);
create table public.animals (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  farm_id uuid not null,
  tag text not null check (char_length(trim(tag)) between 1 and 40),
  name text check (char_length(name) <= 60),
  species public.animal_species not null,
  breed text check (char_length(breed) <= 60),
  sex char(1) check (sex in ('M','F')),
  headcount int not null default 1 check (headcount between 0 and 1000000),
  born_on date,
  mother_id uuid,
  status public.animal_status not null default 'actif',
  created_at timestamptz not null default now(),
  unique (id, owner_id),
  unique (owner_id, tag),
  check (status <> 'actif' or headcount >= 1),
  foreign key (farm_id, owner_id) references public.farms(id, owner_id) on delete cascade,
  foreign key (mother_id, owner_id) references public.animals(id, owner_id) on delete set null (mother_id)
);
create table public.animal_events (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  animal_id uuid not null,
  kind public.animal_event_kind not null,
  happened_on date not null default current_date,
  value numeric(14,2) check (value >= 0),
  unit text check (char_length(unit) <= 30),
  amount_xof bigint check (amount_xof between 0 and 10000000000),
  next_due_on date,
  notes text check (char_length(notes) <= 1000),
  created_at timestamptz not null default now(),
  unique (id, owner_id),
  foreign key (animal_id, owner_id) references public.animals(id, owner_id) on delete cascade,
  check (kind <> 'pesee' or value is not null),
  -- ventes, pertes et naissances se comptent en têtes entières
  check (kind not in ('vente','mortalite','mise_bas') or (value >= 1 and value = trunc(value)))
);
create table public.farm_transactions (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  farm_id uuid not null,
  kind public.transaction_kind not null,
  label text not null check (char_length(trim(label)) between 2 and 120),
  amount_xof bigint not null check (amount_xof between 1 and 10000000000),
  happened_on date not null default current_date,
  crop_event_id uuid unique references public.crop_events(id) on delete cascade,
  animal_event_id uuid unique references public.animal_events(id) on delete cascade,
  created_at timestamptz not null default now(),
  foreign key (farm_id, owner_id) references public.farms(id, owner_id) on delete cascade
);
create index farms_owner_idx on public.farms (owner_id);
create index plots_farm_idx on public.plots (farm_id);
create index plots_owner_idx on public.plots (owner_id);
create index crops_plot_idx on public.crops (plot_id);
create index crops_owner_idx on public.crops (owner_id, created_at desc);
create index crop_events_crop_idx on public.crop_events (crop_id, happened_on desc);
create index crop_events_owner_idx on public.crop_events (owner_id, happened_on);
create index animals_owner_idx on public.animals (owner_id, status);
create index animals_farm_idx on public.animals (farm_id);
create index animals_mother_idx on public.animals (mother_id);
create index animal_events_animal_idx on public.animal_events (animal_id, happened_on desc);
create index animal_events_owner_idx on public.animal_events (owner_id, happened_on);
create index farm_transactions_owner_idx on public.farm_transactions (owner_id, happened_on desc);
create index farm_transactions_farm_idx on public.farm_transactions (farm_id);

do $$ declare t text; begin
  foreach t in array array['farms','plots','crops','crop_events','animals','animal_events','farm_transactions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "propriétaire seul" on public.%I for all to authenticated
      using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()))', t);
  end loop;
end $$;

-- Un coût ou une vente saisi sur une opération alimente automatiquement la comptabilité
create function private.crop_event_effects() returns trigger
language plpgsql security definer set search_path = '' as $$
declare v_farm uuid; v_name text;
begin
  select p.farm_id, c.name into v_farm, v_name from public.crops c join public.plots p on p.id = c.plot_id where c.id = new.crop_id;
  if new.cost_xof > 0 then
    insert into public.farm_transactions (owner_id, farm_id, kind, label, amount_xof, happened_on, crop_event_id)
    values (new.owner_id, v_farm, 'depense', initcap(new.kind::text) || ' — ' || v_name, new.cost_xof, new.happened_on, new.id);
  end if;
  if new.kind = 'recolte' then update public.crops set status = 'recoltee' where id = new.crop_id and status <> 'abandonnee'; end if;
  return null;
end $$;
create trigger crop_event_effects after insert on public.crop_events
  for each row execute function private.crop_event_effects();

-- Vente et mortalité diminuent l'effectif ; à zéro l'animal (ou le lot) est clôturé
create function private.animal_event_effects() returns trigger
language plpgsql security definer set search_path = '' as $$
declare a public.animals;
begin
  select * into a from public.animals where id = new.animal_id for update;
  if new.kind in ('vente','mortalite') then
    if a.status <> 'actif' or new.value > a.headcount then raise exception 'INVALID_HEADCOUNT'; end if;
    if new.value = a.headcount then
      update public.animals set headcount = 0, status = case new.kind when 'vente' then 'vendu' else 'mort' end::public.animal_status where id = a.id;
    else
      update public.animals set headcount = headcount - new.value::int where id = a.id;
    end if;
  end if;
  if new.amount_xof > 0 then
    insert into public.farm_transactions (owner_id, farm_id, kind, label, amount_xof, happened_on, animal_event_id)
    values (new.owner_id, a.farm_id, case new.kind when 'vente' then 'recette' else 'depense' end::public.transaction_kind,
      case new.kind when 'vente' then 'Vente' when 'vaccination' then 'Vaccination' when 'soin' then 'Soins'
        when 'alimentation' then 'Alimentation' when 'saillie' then 'Saillie' else 'Élevage' end || ' — ' || coalesce(a.name, a.tag),
      new.amount_xof, new.happened_on, new.id);
  end if;
  return null;
end $$;
create trigger animal_event_effects after insert on public.animal_events
  for each row execute function private.animal_event_effects();

-- Annuler une vente ou une perte rétablit l'effectif
create function private.animal_event_undo() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.kind in ('vente','mortalite') then
    update public.animals set headcount = headcount + old.value::int, status = 'actif'
    where id = old.animal_id;
  end if;
  return null;
end $$;
create trigger animal_event_undo after delete on public.animal_events
  for each row execute function private.animal_event_undo();

create function public.farm_summary(p_year int) returns jsonb
language sql stable security invoker set search_path = '' as $$
  with d as (select make_date(p_year,1,1) a, make_date(p_year + 1,1,1) b)
  select jsonb_build_object(
    'recettes', (select coalesce(sum(amount_xof),0) from public.farm_transactions, d where kind = 'recette' and happened_on >= a and happened_on < b),
    'depenses', (select coalesce(sum(amount_xof),0) from public.farm_transactions, d where kind = 'depense' and happened_on >= a and happened_on < b),
    'par_mois', (select coalesce(jsonb_agg(x order by x.mois), '[]') from (
        select extract(month from happened_on)::int mois,
               coalesce(sum(amount_xof) filter (where kind = 'recette'),0) recettes,
               coalesce(sum(amount_xof) filter (where kind = 'depense'),0) depenses
          from public.farm_transactions, d where happened_on >= a and happened_on < b group by 1) x),
    'recoltes', (select coalesce(jsonb_agg(x order by x.culture), '[]') from (
        select c.name culture, e.unit unite, sum(e.quantity) quantite
          from public.crop_events e join public.crops c on c.id = e.crop_id, d
         where e.kind = 'recolte' and e.happened_on >= a and e.happened_on < b group by 1, 2) x),
    'effectifs', (select coalesce(jsonb_agg(x order by x.tetes desc), '[]') from (
        select species espece, sum(headcount)::int tetes from public.animals where status = 'actif' group by 1) x),
    'cultures_en_cours', (select count(*) from public.crops where status = 'en_cours'),
    'rappels', (select coalesce(jsonb_agg(x order by x.date_prevue), '[]') from (
        select a2.id animal_id, coalesce(a2.name, a2.tag) animal, e.kind type, e.next_due_on date_prevue
          from public.animal_events e join public.animals a2 on a2.id = e.animal_id
         where a2.status = 'actif' and e.next_due_on between current_date - 30 and current_date + 30
           -- un rappel disparaît dès qu'un événement du même type a été saisi depuis
           and not exists (select 1 from public.animal_events n where n.animal_id = e.animal_id and n.kind = e.kind and n.happened_on > e.happened_on)
         limit 20) x)) $$;

-- ═════ 20260101000600_notifications_moderation.sql ═════
create type public.notification_type as enum ('follow','like','comment','reply','answer','message','group','listing','alert');
create type public.report_target as enum ('post','comment','listing','profile','message');
create type public.report_status as enum ('ouvert','traite','rejete');
create type public.verification_status as enum ('en_attente','acceptee','refusee');

create table public.notification_preferences (
  user_id uuid primary key references public.profiles(id) on delete cascade,
  follow boolean not null default true,
  "like" boolean not null default true,
  comment boolean not null default true,
  reply boolean not null default true,
  answer boolean not null default true,
  message boolean not null default true,
  "group" boolean not null default true,
  listing boolean not null default true
);

create table public.notifications (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles(id) on delete cascade,
  actor_id uuid references public.profiles(id) on delete cascade,
  type public.notification_type not null,
  post_id uuid references public.posts(id) on delete cascade,
  comment_id uuid references public.comments(id) on delete cascade,
  listing_id uuid references public.listings(id) on delete cascade,
  conversation_id uuid references public.conversations(id) on delete cascade,
  message text check (char_length(message) <= 500),
  read_at timestamptz,
  created_at timestamptz not null default now()
);
create index notifications_user_idx on public.notifications (user_id, created_at desc);
create index notifications_unread_idx on public.notifications (user_id) where read_at is null;
-- anti-harcèlement : aimer/retirer en boucle ne notifie qu'une fois ; une seule alerte non lue par conversation
create unique index notifications_like_once on public.notifications (user_id, actor_id, post_id) where type = 'like';
create unique index notifications_follow_once on public.notifications (user_id, actor_id) where type = 'follow';
create unique index notifications_conv_once on public.notifications (user_id, conversation_id) where type in ('message','group') and read_at is null;

create function private.new_profile_prefs() returns trigger
language plpgsql security definer set search_path = '' as $$
begin insert into public.notification_preferences (user_id) values (new.id); return null; end $$;
create trigger new_profile_prefs after insert on public.profiles
  for each row execute function private.new_profile_prefs();

create function private.notify(
  p_user uuid, p_actor uuid, p_type public.notification_type, p_post uuid default null, p_comment uuid default null,
  p_listing uuid default null, p_conversation uuid default null, p_message text default null
) returns void language plpgsql security definer set search_path = '' as $$
begin
  if p_user is null or p_user = p_actor then return; end if;
  if p_type <> 'alert' and exists (select 1 from public.notification_preferences n
      where n.user_id = p_user and not (to_jsonb(n)->>(p_type::text))::boolean) then return; end if;
  if p_actor is not null and exists (select 1 from public.blocks
      where (blocker_id = p_user and blocked_id = p_actor) or (blocker_id = p_actor and blocked_id = p_user)) then return; end if;
  insert into public.notifications (user_id, actor_id, type, post_id, comment_id, listing_id, conversation_id, message)
  values (p_user, p_actor, p_type, p_post, p_comment, p_listing, p_conversation, p_message)
  on conflict do nothing;
end $$;

create function private.on_follow() returns trigger language plpgsql security definer set search_path = '' as $$
begin perform private.notify(new.followed_id, new.follower_id, 'follow'); return null; end $$;
create trigger notify_follow after insert on public.follows for each row execute function private.on_follow();

create function private.on_like() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.notify((select author_id from public.posts where id = new.post_id), new.user_id, 'like', new.post_id);
  return null;
end $$;
create trigger notify_like after insert on public.post_likes for each row execute function private.on_like();

create function private.on_comment() returns trigger language plpgsql security definer set search_path = '' as $$
declare p public.posts; v_parent uuid;
begin
  select * into p from public.posts where id = new.post_id;
  if new.parent_id is not null then
    select author_id into v_parent from public.comments where id = new.parent_id;
    perform private.notify(v_parent, new.author_id, 'reply', new.post_id, new.id);
  end if;
  if v_parent is distinct from p.author_id then
    perform private.notify(p.author_id, new.author_id,
      case when p.kind = 'question' then 'answer' else 'comment' end::public.notification_type, new.post_id, new.id);
  end if;
  return null;
end $$;
create trigger notify_comment after insert on public.comments for each row execute function private.on_comment();

create function private.on_listing() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  perform private.notify(f.follower_id, new.seller_id, 'listing', p_listing => new.id)
     from public.follows f where f.followed_id = new.seller_id;
  return null;
end $$;
create trigger notify_listing after insert on public.listings for each row execute function private.on_listing();

create function private.on_message() returns trigger language plpgsql security definer set search_path = '' as $$
declare v_kind public.conversation_kind;
begin
  update public.conversations set last_message_at = new.created_at where id = new.conversation_id returning kind into v_kind;
  update public.conversation_members set last_read_at = new.created_at
   where conversation_id = new.conversation_id and user_id = new.sender_id;
  perform private.notify(m.user_id, new.sender_id,
      case v_kind when 'direct' then 'message' else 'group' end::public.notification_type, p_conversation => new.conversation_id)
     from public.conversation_members m where m.conversation_id = new.conversation_id and m.user_id <> new.sender_id;
  return null;
end $$;
create trigger on_message after insert on public.messages for each row execute function private.on_message();

create function public.mark_conversation_read(p_conversation_id uuid) returns void
language plpgsql security definer set search_path = '' as $$
begin
  update public.conversation_members set last_read_at = now()
   where conversation_id = p_conversation_id and user_id = auth.uid();
  update public.notifications set read_at = now()
   where user_id = auth.uid() and conversation_id = p_conversation_id and read_at is null;
end $$;

-- Compteurs de la barre de navigation, en une seule requête légère
create function public.unread_counts() returns jsonb
language sql stable security definer set search_path = '' as $$
  select jsonb_build_object(
    'notifications', (select count(*) from public.notifications where user_id = auth.uid() and read_at is null and type not in ('message','group')),
    'conversations', (select count(*) from public.conversation_members m where m.user_id = auth.uid() and exists (
        select 1 from public.messages x where x.conversation_id = m.conversation_id and x.created_at > m.last_read_at and x.sender_id <> m.user_id))) $$;

-- ───────────── Signalements, vérification, journal ─────────────
create table public.reports (
  id bigint generated always as identity primary key,
  reporter_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  target_type public.report_target not null,
  target_id uuid not null,
  reason text not null check (reason in ('fraude','contenu_inapproprie','spam','harcelement','desinformation','autre')),
  details text check (char_length(details) <= 1000),
  status public.report_status not null default 'ouvert',
  handled_by uuid references public.profiles(id) on delete set null,
  handled_at timestamptz,
  created_at timestamptz not null default now(),
  unique (reporter_id, target_type, target_id)
);
create index reports_status_idx on public.reports (status, created_at);
create trigger reports_rate before insert on public.reports
  for each row execute function private.rate_limit('reporter_id','20','1 day');

create table public.verification_requests (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  message text not null check (char_length(trim(message)) between 10 and 1000),
  document_path text check (document_path is null or document_path like user_id::text || '/%'),
  status public.verification_status not null default 'en_attente',
  handled_by uuid references public.profiles(id) on delete set null,
  handled_at timestamptz,
  created_at timestamptz not null default now()
);
create unique index verification_one_pending on public.verification_requests (user_id) where status = 'en_attente';

create table public.audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  target_type text,
  target_id text,
  details jsonb not null default '{}',
  created_at timestamptz not null default now()
);

alter table public.notification_preferences enable row level security;
alter table public.notifications enable row level security;
alter table public.reports enable row level security;
alter table public.verification_requests enable row level security;
alter table public.audit_log enable row level security;

create policy "ses préférences" on public.notification_preferences for select to authenticated using (user_id = (select auth.uid()));
create policy "modifier ses préférences" on public.notification_preferences for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "ses notifications" on public.notifications for select to authenticated using (user_id = (select auth.uid()));
create policy "marquer lue" on public.notifications for update to authenticated
  using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "signaler" on public.reports for insert to authenticated with check (
  reporter_id = (select auth.uid()) and (select private.is_active()));
create policy "ses signalements" on public.reports for select to authenticated using (
  reporter_id = (select auth.uid()) or (select private.is_staff()));
create policy "demander la vérification" on public.verification_requests for insert to authenticated with check (
  user_id = (select auth.uid()) and (select private.is_active()));
create policy "ses demandes" on public.verification_requests for select to authenticated using (
  user_id = (select auth.uid()) or (select private.is_staff()));
create policy "journal" on public.audit_log for select to authenticated using ((select private.is_admin()));

-- ───────────── API d'administration : chaque fonction vérifie le rôle et journalise ─────────────
create function private.audit(p_action text, p_type text, p_id text, p_details jsonb default '{}') returns void
language sql security definer set search_path = '' as $$
  insert into public.audit_log (actor_id, action, target_type, target_id, details)
  values (auth.uid(), p_action, p_type, p_id, p_details) $$;

create function public.admin_set_suspended(p_user uuid, p_suspended boolean, p_reason text default null) returns void
language plpgsql security definer set search_path = '' as $$
declare v_role public.app_role;
begin
  if not private.is_staff() then raise exception 'FORBIDDEN'; end if;
  select role into v_role from public.profiles where id = p_user for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  -- personne ne se suspend soi-même ; seul un admin agit sur un modérateur ; un admin doit d'abord être rétrogradé
  if p_user = auth.uid() or v_role = 'admin' or (v_role = 'moderator' and not private.is_admin()) then raise exception 'FORBIDDEN'; end if;
  update public.profiles set suspended_at = case when p_suspended then now() end,
    suspension_reason = case when p_suspended then nullif(trim(p_reason),'') end where id = p_user;
  perform private.notify(p_user, null, 'alert', p_message => case when p_suspended
    then 'Votre compte est suspendu.' || coalesce(' Motif : ' || left(nullif(trim(p_reason),''), 400), '')
    else 'Votre compte est de nouveau actif.' end);
  perform private.audit(case when p_suspended then 'suspendre' else 'reactiver' end, 'profile', p_user::text, jsonb_build_object('motif', p_reason));
end $$;

create function public.admin_set_role(p_user uuid, p_role public.app_role) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() or p_user = auth.uid() then raise exception 'FORBIDDEN'; end if;
  update public.profiles set role = p_role where id = p_user;
  if not found then raise exception 'NOT_FOUND'; end if;
  perform private.audit('changer_role', 'profile', p_user::text, jsonb_build_object('role', p_role));
end $$;

create function public.admin_set_verified(p_user uuid, p_verified boolean) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_staff() then raise exception 'FORBIDDEN'; end if;
  update public.profiles set verified_at = case when p_verified then now() end where id = p_user;
  if not found then raise exception 'NOT_FOUND'; end if;
  update public.verification_requests set status = case when p_verified then 'acceptee' else 'refusee' end::public.verification_status,
    handled_by = auth.uid(), handled_at = now() where user_id = p_user and status = 'en_attente';
  perform private.notify(p_user, null, 'alert', p_message => case when p_verified
    then 'Votre compte est désormais vérifié.' else 'Votre compte n''a pas été vérifié. Vous pouvez compléter votre dossier et refaire une demande.' end);
  perform private.audit(case when p_verified then 'verifier' else 'refuser_verification' end, 'profile', p_user::text);
end $$;

create function public.admin_set_hidden(p_type public.report_target, p_id uuid, p_hidden boolean) returns void
language plpgsql security definer set search_path = '' as $$
declare v_owner uuid; v_at timestamptz := case when p_hidden then now() end;
begin
  if not private.is_staff() then raise exception 'FORBIDDEN'; end if;
  case p_type
    when 'post' then update public.posts set hidden_at = v_at where id = p_id returning author_id into v_owner;
    when 'comment' then update public.comments set hidden_at = v_at where id = p_id returning author_id into v_owner;
    when 'listing' then update public.listings set hidden_at = v_at where id = p_id returning seller_id into v_owner;
    when 'message' then
      if not p_hidden or not exists (select 1 from public.reports where target_type = 'message' and target_id = p_id) then raise exception 'FORBIDDEN'; end if;
      update public.messages set deleted_at = now(), body = '', attachment_path = null, attachment_name = null,
        attachment_mime = null, attachment_size = null, duration_s = null where id = p_id returning sender_id into v_owner;
    else raise exception 'INVALID_TARGET';
  end case;
  if v_owner is null then raise exception 'NOT_FOUND'; end if;
  if p_hidden then
    perform private.notify(v_owner, null, 'alert', p_message => 'Un de vos contenus a été retiré par la modération car il ne respecte pas les règles de la communauté.');
  end if;
  perform private.audit(case when p_hidden then 'masquer' else 'retablir' end, p_type::text, p_id::text);
end $$;

create function public.admin_resolve_report(p_report_id bigint, p_status public.report_status) returns void
language plpgsql security definer set search_path = '' as $$
declare r public.reports;
begin
  if not private.is_staff() or p_status = 'ouvert' then raise exception 'FORBIDDEN'; end if;
  select * into r from public.reports where id = p_report_id;
  if not found then raise exception 'NOT_FOUND'; end if;
  -- la décision vaut pour tous les signalements ouverts visant la même cible
  update public.reports set status = p_status, handled_by = auth.uid(), handled_at = now()
   where target_type = r.target_type and target_id = r.target_id and status = 'ouvert';
  perform private.audit('traiter_signalement', r.target_type::text, r.target_id::text, jsonb_build_object('decision', p_status));
end $$;

-- Contenu ciblé par les signalements. Un message privé n'est lisible par la modération que s'il a été signalé.
create function public.admin_reports(p_status public.report_status default 'ouvert') returns table (
  id bigint, target_type public.report_target, target_id uuid, reason text, details text, created_at timestamptz,
  total int, reporter text, owner_id uuid, owner text, excerpt text, is_hidden boolean, link_id uuid
) language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_staff() then raise exception 'FORBIDDEN'; end if;
  return query
  select distinct on (r.target_type, r.target_id) r.id, r.target_type, r.target_id, r.reason, r.details, r.created_at,
    (count(*) over (partition by r.target_type, r.target_id))::int,
    rp.first_name || ' ' || rp.last_name, o.id, o.first_name || ' ' || o.last_name,
    left(coalesce(t.title || ' — ' || p.body, p.body, c.body, l.title || ' — ' || l.description, nullif(m.body,''), '[' || m.kind::text || ']', o.bio), 400),
    coalesce(p.hidden_at, c.hidden_at, l.hidden_at, m.deleted_at, o.suspended_at) is not null,
    coalesce(p.id, c.post_id, l.id, o.id)
  from public.reports r
  join public.profiles rp on rp.id = r.reporter_id
  left join public.posts p on r.target_type = 'post' and p.id = r.target_id
  left join public.tutorials t on t.post_id = p.id
  left join public.comments c on r.target_type = 'comment' and c.id = r.target_id
  left join public.listings l on r.target_type = 'listing' and l.id = r.target_id
  left join public.messages m on r.target_type = 'message' and m.id = r.target_id
  left join public.profiles o on o.id = coalesce(p.author_id, c.author_id, l.seller_id, m.sender_id, case when r.target_type = 'profile' then r.target_id end)
  where r.status = p_status
  order by r.target_type, r.target_id, r.created_at limit 200;
end $$;

create function public.admin_stats() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_staff() then raise exception 'FORBIDDEN'; end if;
  return jsonb_build_object(
    'membres', (select count(*) from public.profiles),
    'membres_7j', (select count(*) from public.profiles where created_at > now() - interval '7 days'),
    'actifs_7j', (select count(*) from public.presence where last_seen_at > now() - interval '7 days'),
    'suspendus', (select count(*) from public.profiles where suspended_at is not null),
    'publications', (select count(*) from public.posts),
    'publications_7j', (select count(*) from public.posts where created_at > now() - interval '7 days'),
    'annonces_actives', (select count(*) from public.listings where status = 'active' and hidden_at is null),
    'messages_7j', (select count(*) from public.messages where created_at > now() - interval '7 days'),
    'signalements_ouverts', (select count(*) from public.reports where status = 'ouvert'),
    'verifications_en_attente', (select count(*) from public.verification_requests where status = 'en_attente'),
    'par_type', (select coalesce(jsonb_agg(x order by x.total desc), '[]') from (select account_type type, count(*) total from public.profiles group by 1) x),
    'par_region', (select coalesce(jsonb_agg(x order by x.total desc), '[]') from (
      select coalesce(r.name,'Non renseignée') region, count(*) total from public.profiles p left join public.regions r on r.id = p.region_id group by 1) x));
end $$;

create function public.admin_sponsor_listing(p_listing uuid, p_days int) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() or p_days not between 0 and 365 then raise exception 'FORBIDDEN'; end if;
  update public.listings set sponsored_until = case when p_days > 0 then now() + make_interval(days => p_days) end where id = p_listing;
  if not found then raise exception 'NOT_FOUND'; end if;
  perform private.audit('sponsoriser', 'listing', p_listing::text, jsonb_build_object('jours', p_days));
end $$;

-- Droit à l'effacement : supprime le compte et, par cascade, toutes ses données
create function public.delete_my_account() returns void
language plpgsql security definer set search_path = '' as $$
begin
  if auth.uid() is null then raise exception 'FORBIDDEN'; end if;
  delete from auth.users where id = auth.uid();
end $$;

-- ═════ 20260101000700_stockage_temps_reel_droits.sql ═════
-- ───────────── Fichiers ─────────────
-- media : public (cache CDN). chat / verification : privés, accès par URL signée.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('media', 'media', true, 52428800, array['image/webp','image/jpeg','image/png','video/mp4','video/webm']),
  ('chat', 'chat', false, 26214400, array['image/webp','image/jpeg','image/png','video/mp4','video/webm',
    'audio/webm','audio/mp4','audio/mpeg','audio/ogg','application/pdf','text/plain','text/csv',
    'application/msword','application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet']),
  ('verification', 'verification', false, 10485760, array['image/webp','image/jpeg','image/png','application/pdf']);

create function private.to_uuid(t text) returns uuid language plpgsql immutable set search_path = '' as $$
begin return t::uuid; exception when others then return null; end $$;

create policy "media : lire ses fichiers" on storage.objects for select to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "media : envoyer dans son dossier" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text and (select private.is_active()));
create policy "media : supprimer ses fichiers" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = (select auth.uid())::text);

create policy "chat : lecture par les membres" on storage.objects for select to authenticated
  using (bucket_id = 'chat' and (owner_id = (select auth.uid())::text or private.is_member(private.to_uuid((storage.foldername(name))[1]))));
create policy "chat : envoi par les membres" on storage.objects for insert to authenticated
  with check (bucket_id = 'chat' and (storage.foldername(name))[2] = (select auth.uid())::text
    and private.can_post(private.to_uuid((storage.foldername(name))[1])));
create policy "chat : supprimer ses fichiers" on storage.objects for delete to authenticated
  using (bucket_id = 'chat' and (storage.foldername(name))[2] = (select auth.uid())::text);

create policy "verification : lecture" on storage.objects for select to authenticated
  using (bucket_id = 'verification' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select private.is_staff())));
create policy "verification : envoi" on storage.objects for insert to authenticated
  with check (bucket_id = 'verification' and (storage.foldername(name))[1] = (select auth.uid())::text and (select private.is_active()));
create policy "verification : suppression" on storage.objects for delete to authenticated
  using (bucket_id = 'verification' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select private.is_staff())));

-- ───────────── Temps réel (soumis à la RLS) ─────────────
alter publication supabase_realtime add table public.messages, public.notifications, public.conversation_members;

-- ───────────── Privilèges ─────────────
-- On part de zéro puis on ouvre colonne par colonne : rôle, compteurs, dates,
-- vérification, masquage et sponsorisation ne sont jamais modifiables par l'API.
revoke all on all tables in schema public from anon, authenticated;
revoke all on all functions in schema public from public, anon, authenticated;
revoke all on all functions in schema private from public;
alter default privileges in schema public revoke all on tables from anon, authenticated;
alter default privileges in schema public revoke execute on functions from public, anon, authenticated;

grant select on public.regions, public.departments, public.categories, public.posts, public.tutorials,
  public.post_media, public.comments, public.listings, public.listing_media to anon, authenticated;
-- le motif de suspension n'est pas public
grant select (id, first_name, last_name, account_type, region_id, department_id, commune, activity, bio, products, avatar_path,
  show_online, role, verified_at, suspended_at, followers_count, following_count, posts_count, created_at, search_text)
  on public.profiles to anon, authenticated;

grant update (first_name, last_name, account_type, region_id, department_id, commune, activity, bio, products, avatar_path, show_online)
  on public.profiles to authenticated;
grant insert (scope, slug, name_fr, name_wo, position, is_active), update (name_fr, name_wo, position, is_active) on public.categories to authenticated;
grant select, update (phone, whatsapp, contact_email, visibility) on public.profile_contacts to authenticated;
grant select, insert (followed_id), delete on public.follows to authenticated;
grant select, insert (blocked_id), delete on public.blocks to authenticated;

grant insert (kind, category_id, body, shared_post_id), update (category_id, body, accepted_comment_id), delete on public.posts to authenticated;
grant insert (post_id, title, materials, steps, cost_xof, results) on public.tutorials to authenticated;
grant insert (post_id, kind, path, thumb_path, width, height, size_bytes, position) on public.post_media to authenticated;
grant select, insert (post_id), delete on public.post_likes, public.post_saves to authenticated;
grant insert (post_id, parent_id, body), delete on public.comments to authenticated;

grant insert (category_id, title, description, price_xof, unit, quantity, negotiable, show_phone, region_id, department_id, commune),
  update (category_id, title, description, price_xof, unit, quantity, negotiable, show_phone, region_id, department_id, commune, status),
  delete on public.listings to authenticated;
grant insert (listing_id, kind, path, thumb_path, width, height, size_bytes, position), delete on public.listing_media to authenticated;
grant select, insert (listing_id), delete on public.listing_favorites to authenticated;

grant select on public.conversations, public.presence to authenticated;
grant select, delete on public.conversation_members to authenticated;
grant select, insert (conversation_id, kind, body, attachment_path, attachment_name, attachment_mime, attachment_size, duration_s)
  on public.messages to authenticated;

grant select, insert, update, delete on public.farms, public.plots, public.crops, public.crop_events,
  public.animals, public.animal_events to authenticated;
grant select, insert (farm_id, kind, label, amount_xof, happened_on), update (label, amount_xof, happened_on), delete
  on public.farm_transactions to authenticated;

grant select, update (follow, "like", comment, reply, answer, message, "group", listing) on public.notification_preferences to authenticated;
grant select, update (read_at) on public.notifications to authenticated;
grant select, insert (target_type, target_id, reason, details) on public.reports to authenticated;
grant select, insert (message, document_path) on public.verification_requests to authenticated;
grant select on public.audit_log to authenticated;

grant all on all tables in schema public to service_role;
grant usage, select on all sequences in schema public to authenticated, service_role;
grant execute on all functions in schema public to authenticated, service_role;
-- uniquement les fonctions nécessaires aux politiques et aux colonnes générées ; ni notify() ni audit()
grant execute on function private.norm(text), private.is_staff(), private.is_admin(), private.is_active(),
  private.is_blocked(uuid), private.has_blocked(uuid), private.can_view_author(uuid) to anon, authenticated, service_role;
grant execute on function private.is_mutual(uuid), private.is_member(uuid), private.can_post(uuid),
  private.sees_presence(uuid), private.to_uuid(text) to authenticated, service_role;

-- ═════ 20260101000800_donnees_reference.sql ═════
-- Données de référence : 14 régions et 46 départements du Sénégal, catégories, groupes communautaires
insert into public.regions (name) values
  ('Dakar'), ('Diourbel'), ('Fatick'), ('Kaffrine'), ('Kaolack'), ('Kédougou'), ('Kolda'), ('Louga'), ('Matam'), ('Saint-Louis'), ('Sédhiou'), ('Tambacounda'), ('Thiès'), ('Ziguinchor');
insert into public.departments (region_id, name)
select r.id, d.name from public.regions r join (values
  ('Dakar','Dakar'), ('Dakar','Pikine'), ('Dakar','Guédiawaye'), ('Dakar','Rufisque'), ('Dakar','Keur Massar'),
  ('Diourbel','Bambey'), ('Diourbel','Diourbel'), ('Diourbel','Mbacké'),
  ('Fatick','Fatick'), ('Fatick','Foundiougne'), ('Fatick','Gossas'),
  ('Kaffrine','Birkelane'), ('Kaffrine','Kaffrine'), ('Kaffrine','Koungheul'), ('Kaffrine','Malem Hodar'),
  ('Kaolack','Guinguinéo'), ('Kaolack','Kaolack'), ('Kaolack','Nioro du Rip'),
  ('Kédougou','Kédougou'), ('Kédougou','Salémata'), ('Kédougou','Saraya'),
  ('Kolda','Kolda'), ('Kolda','Médina Yoro Foulah'), ('Kolda','Vélingara'),
  ('Louga','Kébémer'), ('Louga','Linguère'), ('Louga','Louga'),
  ('Matam','Kanel'), ('Matam','Matam'), ('Matam','Ranérou'),
  ('Saint-Louis','Dagana'), ('Saint-Louis','Podor'), ('Saint-Louis','Saint-Louis'),
  ('Sédhiou','Bounkiling'), ('Sédhiou','Goudomp'), ('Sédhiou','Sédhiou'),
  ('Tambacounda','Bakel'), ('Tambacounda','Goudiry'), ('Tambacounda','Koumpentoum'), ('Tambacounda','Tambacounda'),
  ('Thiès','Mbour'), ('Thiès','Thiès'), ('Thiès','Tivaouane'),
  ('Ziguinchor','Bignona'), ('Ziguinchor','Oussouye'), ('Ziguinchor','Ziguinchor')
) as d(region, name) on d.region = r.name and r.country_code = 'SN';
insert into public.categories (scope, slug, name_fr, name_wo, position) values
  ('social','agriculture','Agriculture','Mbay',1),
  ('social','elevage','Élevage','Càmm',2),
  ('social','maraichage','Maraîchage',null,3),
  ('social','cereales','Céréales',null,4),
  ('social','arboriculture','Arboriculture',null,5),
  ('social','aviculture','Aviculture','Càmmu ginaar',6),
  ('social','bovin','Bovin','Nag',7),
  ('social','ovin-caprin','Ovin et caprin','Xar ak bëy',8),
  ('social','pisciculture','Pisciculture','Càmmu jën',9),
  ('social','techniques-innovations','Techniques et innovations',null,10),
  ('social','conseils-formations','Conseils et formations',null,11);
insert into public.categories (scope, slug, name_fr, name_wo, position) values
  ('market','cereales-recoltes','Céréales et récoltes',null,1),
  ('market','fruits-legumes','Fruits et légumes',null,2),
  ('market','betail','Bétail','Jur',3),
  ('market','volailles','Volailles','Ginaar',4),
  ('market','poissons','Poissons','Jën',5),
  ('market','semences','Semences','Jiwu',6),
  ('market','engrais','Engrais',null,7),
  ('market','phytosanitaires','Produits phytosanitaires',null,8),
  ('market','aliments-animaux','Aliments pour animaux',null,9),
  ('market','machines-equipements','Machines et équipements agricoles',null,10),
  ('market','materiel-elevage','Matériel d’élevage',null,11);
insert into public.conversations (kind, title, description, region_id)
select 'community', 'Producteurs — ' || name, 'Échanges entre membres de la région ' || name, id from public.regions order by name;
insert into public.conversations (kind, title, description, category_id)
select 'community', name_fr, 'Groupe de spécialité : ' || lower(name_fr), id from public.categories where scope = 'social' order by position;

-- ═════ 20260101000900_commandes.sql ═════
-- Commandes entre membres, payées en espèces à la remise. L'application n'encaisse rien.
-- Le stock ne baisse qu'à la confirmation du vendeur : une fausse commande ne bloque pas une récolte.
create type public.order_status as enum ('en_attente','confirmee','livree','refusee','annulee');
create type public.order_delivery as enum ('retrait','livraison');

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid references public.listings(id) on delete set null,
  buyer_id uuid not null references public.profiles(id) on delete cascade,
  seller_id uuid not null references public.profiles(id) on delete cascade,
  -- copie de l'annonce au moment de la commande : la modifier ensuite ne change pas l'accord
  title text not null,
  unit text not null,
  price_xof bigint not null check (price_xof > 0),
  quantity numeric(14,2) not null check (quantity > 0),
  total_xof bigint not null check (total_xof > 0),
  delivery public.order_delivery not null,
  place text check (char_length(place) <= 200),
  buyer_phone text check (buyer_phone ~ '^\+[0-9]{8,15}$'),
  note text check (char_length(note) <= 500),
  status public.order_status not null default 'en_attente',
  cancelled_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (buyer_id <> seller_id),
  check (delivery = 'retrait' or nullif(trim(place), '') is not null)
);
create index orders_buyer_idx on public.orders (buyer_id, created_at desc);
create index orders_seller_idx on public.orders (seller_id, created_at desc);
create index orders_listing_idx on public.orders (listing_id);
create unique index orders_one_pending on public.orders (buyer_id, listing_id) where status = 'en_attente';
create trigger orders_rate before insert on public.orders
  for each row execute function private.rate_limit('buyer_id','20','1 day');

alter table public.orders enable row level security;
create policy "ses achats et ses ventes" on public.orders for select to authenticated
  using ((select auth.uid()) in (buyer_id, seller_id));
-- lecture seule : toute écriture passe par les fonctions ci-dessous
revoke all on public.orders from anon, authenticated;
grant select on public.orders to authenticated;
grant all on public.orders to service_role;

alter type public.notification_type add value 'order';
alter table public.notification_preferences add column "order" boolean not null default true;
grant update ("order") on public.notification_preferences to authenticated;
alter table public.notifications add column order_id uuid references public.orders(id) on delete cascade;

create function private.notify_order(p_user uuid, p_actor uuid, p_order uuid, p_message text) returns void
language plpgsql security definer set search_path = '' as $$
begin
  if not (select "order" from public.notification_preferences where user_id = p_user) or exists (select 1 from public.blocks
      where (blocker_id = p_user and blocked_id = p_actor) or (blocker_id = p_actor and blocked_id = p_user)) then return; end if;
  insert into public.notifications (user_id, actor_id, type, order_id, message) values (p_user, p_actor, 'order', p_order, p_message);
end $$;
revoke all on function private.notify_order(uuid, uuid, uuid, text) from public;

-- p_price : prix affiché à l'acheteur. S'il a changé entre-temps, on refuse au lieu de le surprendre.
create function public.place_order(p_listing_id uuid, p_quantity numeric, p_price bigint, p_delivery public.order_delivery,
  p_place text default null, p_phone text default null, p_note text default null) returns uuid
language plpgsql security definer set search_path = '' as $$
declare l public.listings; v_id uuid; uid uuid := auth.uid();
begin
  if not private.is_active() then raise exception 'FORBIDDEN'; end if;
  select * into l from public.listings where id = p_listing_id and status = 'active' and hidden_at is null;
  if not found or not private.can_view_author(l.seller_id) then raise exception 'NOT_FOUND'; end if;
  if l.seller_id = uid then raise exception 'OWN_LISTING'; end if;
  if l.price_xof is distinct from p_price then raise exception 'PRICE_CHANGED'; end if;
  if p_quantity is null or p_quantity <= 0 or p_quantity <> round(p_quantity, 2)
     or (l.unit not in ('kg','tonne','litre') and p_quantity <> trunc(p_quantity)) then raise exception 'INVALID_QUANTITY'; end if;
  if p_quantity > l.quantity then raise exception 'OUT_OF_STOCK'; end if;
  insert into public.orders (listing_id, buyer_id, seller_id, title, unit, price_xof, quantity, total_xof, delivery, place, buyer_phone, note)
  values (l.id, uid, l.seller_id, l.title, l.unit, l.price_xof, p_quantity, greatest(round(l.price_xof * p_quantity), 1),
    p_delivery, case when p_delivery = 'livraison' then nullif(trim(p_place), '') end, p_phone, nullif(trim(p_note), ''))
  returning id into v_id;
  perform private.notify_order(l.seller_id, uid, v_id, 'a commandé « ' || l.title || ' ».');
  return v_id;
end $$;

create function private.restock(o public.orders) returns void
language sql security definer set search_path = '' as $$
  update public.listings set quantity = quantity + o.quantity where id = o.listing_id and unit = o.unit $$;
revoke all on function private.restock(public.orders) from public;

create function public.set_order_status(p_order_id uuid, p_status public.order_status) returns void
language plpgsql security definer set search_path = '' as $$
declare o public.orders; uid uuid := auth.uid(); v_seller boolean;
begin
  select * into o from public.orders where id = p_order_id and uid in (buyer_id, seller_id) for update;
  if not found then raise exception 'NOT_FOUND'; end if;
  v_seller := uid = o.seller_id;
  if not coalesce(case o.status
      when 'en_attente' then (v_seller and p_status in ('confirmee','refusee')) or (not v_seller and p_status = 'annulee')
      when 'confirmee' then (v_seller and p_status = 'livree') or p_status = 'annulee' end, false)
  then raise exception 'ORDER_CHANGED'; end if;
  -- un membre suspendu peut se retirer d'une vente, pas en conclure une
  if p_status in ('confirmee','livree') and not private.is_active() then raise exception 'FORBIDDEN'; end if;
  if p_status = 'confirmee' then
    if not exists (select 1 from public.listings where id = o.listing_id and unit = o.unit and hidden_at is null) then raise exception 'LISTING_GONE'; end if;
    update public.listings set quantity = quantity - o.quantity where id = o.listing_id and quantity >= o.quantity;
    if not found then raise exception 'OUT_OF_STOCK'; end if;
  elsif p_status = 'annulee' and o.status = 'confirmee' then perform private.restock(o);
  end if;
  update public.orders set status = p_status, updated_at = now(),
    cancelled_by = case when p_status = 'annulee' then uid end,
    -- vente non conclue : le téléphone et l'adresse de l'acheteur n'ont plus lieu d'être conservés
    buyer_phone = case when p_status in ('refusee','annulee') then null else buyer_phone end,
    delivery = case when p_status in ('refusee','annulee') then 'retrait' else delivery end,
    place = case when p_status in ('refusee','annulee') then null else place end
   where id = o.id;
  perform private.notify_order(case when v_seller then o.buyer_id else o.seller_id end, uid, o.id,
    case p_status when 'confirmee' then 'a confirmé votre commande « ' when 'refusee' then 'a refusé votre commande « '
      when 'livree' then 'a marqué comme remise la commande « ' else 'a annulé la commande « ' end || o.title || ' ».');
end $$;

-- Un compte supprimé efface ses commandes : le stock réservé revient au vendeur
create function private.order_deleted() returns trigger language plpgsql security definer set search_path = '' as $$
begin if old.status = 'confirmee' then perform private.restock(old); end if; return null; end $$;
create trigger order_deleted after delete on public.orders for each row execute function private.order_deleted();

grant execute on function public.place_order(uuid, numeric, bigint, public.order_delivery, text, text, text),
  public.set_order_status(uuid, public.order_status) to authenticated, service_role;

-- Historique, pour que la commande « supabase db push » sache que tout est déjà appliqué
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);
insert into supabase_migrations.schema_migrations (version, name) values ('20260101000100','socle'),('20260101000200','reseau_social'),('20260101000300','marketplace'),('20260101000400','messagerie'),('20260101000500','exploitation'),('20260101000600','notifications_moderation'),('20260101000700','stockage_temps_reel_droits'),('20260101000800','donnees_reference'),('20260101000900','commandes') on conflict do nothing;
commit;
select 'AgroLink est installé' as resultat, (select count(*) from public.regions) as regions, (select count(*) from public.categories) as categories;
