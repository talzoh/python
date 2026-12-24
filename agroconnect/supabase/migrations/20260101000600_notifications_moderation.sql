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
