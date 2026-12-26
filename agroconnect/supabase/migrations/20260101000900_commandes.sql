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
