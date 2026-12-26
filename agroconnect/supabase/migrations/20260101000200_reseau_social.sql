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
