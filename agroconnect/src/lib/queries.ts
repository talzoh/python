import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database, Enums } from './database.types';
import { searchWords } from './format';

export type SB = SupabaseClient<Database>;
export const PAGE = 10;

export type Person = {
  id: string; first_name: string; last_name: string; avatar_path: string | null; verified_at: string | null;
  account_type: Enums<'account_type'>; commune: string | null; region: { name: string } | null;
};
export type Media = { id?: number; kind: 'image' | 'video'; path: string; thumb_path: string | null; width: number | null; height: number | null; size_bytes: number | null; position?: number };
export type Cat = { id: number; name_fr: string; name_wo: string | null };
export type Tutorial = { title: string; materials: string[]; steps: string[]; cost_xof: number | null; results: string | null };
export type PostBase = {
  id: string; author_id: string; kind: Enums<'post_kind'>; body: string; created_at: string; edited_at: string | null; hidden_at: string | null;
  author: Person; category: Cat | null; media: Media[]; tutorial: Tutorial | null;
};
export type Post = PostBase & {
  is_share: boolean; accepted_comment_id: string | null; likes_count: number; comments_count: number; shares_count: number;
  shared: PostBase | null; liked?: { user_id: string }[]; saved?: { user_id: string }[];
};
export type ListingCard = {
  id: string; title: string; price_xof: number; unit: string; quantity: number; negotiable: boolean; status: Enums<'listing_status'>;
  commune: string | null; created_at: string; sponsored_until: string | null; hidden_at: string | null; seller_id: string;
  region: { name: string } | null; category: Cat; media: Media[]; faved?: { user_id: string }[];
};

export const PERSON = 'id,first_name,last_name,avatar_path,verified_at,account_type,commune,region:regions(name)';
const MEDIA = 'id,kind,path,thumb_path,width,height,size_bytes,position';
const BASE = `id,author_id,kind,body,created_at,edited_at,hidden_at,author:profiles!author_id(${PERSON}),category:categories(id,name_fr,name_wo),media:post_media(${MEDIA}),tutorial:tutorials(title,materials,steps,cost_xof,results)`;
export const postSelect = (auth: boolean) =>
  `${BASE},is_share,accepted_comment_id,likes_count,comments_count,shares_count,shared:shared_post_id(${BASE})${auth ? ',liked:post_likes(user_id),saved:post_saves(user_id)' : ''}`;
export const listingSelect = (auth: boolean) =>
  `id,title,price_xof,unit,quantity,negotiable,status,commune,created_at,sponsored_until,hidden_at,seller_id,region:regions(name),category:categories(id,name_fr,name_wo),media:listing_media(${MEDIA})${auth ? ',faved:listing_favorites(user_id)' : ''}`;

export type PostFilter = { following?: boolean; author?: string; kind?: Enums<'post_kind'>; category?: number; q?: string };

/** Pagination par curseur (date) : stable et peu coûteuse même sur un fil très long. */
export async function fetchPosts(sb: SB, auth: boolean, f: PostFilter, before?: string): Promise<Post[]> {
  let q = f.following
    ? sb.rpc('feed_following').select(postSelect(auth))
    : sb.from('posts').select(postSelect(auth));
  if (f.author) q = q.eq('author_id', f.author);
  if (f.kind) q = q.eq('kind', f.kind);
  if (f.category) q = q.eq('category_id', f.category);
  if (before) q = q.lt('created_at', before);
  if (f.q) {
    const words = searchWords(f.q);
    if (f.kind === 'tutoriel') {
      // Recherche des formations sur leur titre
      let tq = sb.from('tutorials').select('post_id').limit(200);
      for (const w of words) tq = tq.like('search_text', w);
      const { data } = await tq;
      q = q.in('id', (data ?? []).map((t) => t.post_id));
    } else for (const w of words) q = q.like('search_text', w);
  }
  const { data, error } = await q.order('created_at', { ascending: false }).limit(PAGE).order('position', { referencedTable: 'media' });
  if (error) throw error;
  return data as unknown as Post[];
}

export type ListingFilter = { q?: string; category?: number; region?: number; min?: number; max?: number; sort?: 'recent' | 'prix-asc' | 'prix-desc'; seller?: string };
export const LISTING_PAGE = 12;

export async function fetchListings(sb: SB, auth: boolean, f: ListingFilter, page = 0): Promise<ListingCard[]> {
  let q = sb.from('listings').select(listingSelect(auth)).is('hidden_at', null);
  q = f.seller ? q.eq('seller_id', f.seller).neq('status', 'paused') : q.eq('status', 'active').gt('quantity', 0);
  for (const w of searchWords(f.q ?? '')) q = q.like('search_text', w);
  if (f.category) q = q.eq('category_id', f.category);
  if (f.region) q = q.eq('region_id', f.region);
  if (f.min) q = q.gte('price_xof', f.min);
  if (f.max) q = q.lte('price_xof', f.max);
  if (f.sort === 'prix-asc') q = q.order('price_xof');
  if (f.sort === 'prix-desc') q = q.order('price_xof', { ascending: false });
  const { data, error } = await q.order('created_at', { ascending: false }).order('id')
    .order('position', { referencedTable: 'media' }).range(page * LISTING_PAGE, (page + 1) * LISTING_PAGE - 1);
  if (error) throw error;
  return data as unknown as ListingCard[];
}

/** Annonces sponsorisées en cours, toujours signalées comme telles à l'écran. */
export async function fetchSponsored(sb: SB, auth: boolean): Promise<ListingCard[]> {
  const { data } = await sb.from('listings').select(listingSelect(auth)).eq('status', 'active').is('hidden_at', null).gt('quantity', 0)
    .gt('sponsored_until', new Date().toISOString()).order('sponsored_until', { ascending: false }).limit(4)
    .order('position', { referencedTable: 'media' });
  return (data ?? []) as unknown as ListingCard[];
}
