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
