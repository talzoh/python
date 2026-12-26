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
