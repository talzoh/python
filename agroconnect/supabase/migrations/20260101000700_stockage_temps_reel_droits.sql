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
