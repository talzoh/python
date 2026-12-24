'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Heart, MapPin } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { explain } from '@/lib/errors';
import { fetchListings, fetchPosts, LISTING_PAGE, PAGE, type ListingCard, type ListingFilter, type Post, type PostFilter } from '@/lib/queries';
import { qty, xof } from '@/lib/format';
import { LISTING_STATUS } from '@/lib/labels';
import { useApp } from './app-context';
import { useAuthGate } from './social-actions';
import { PostCard } from './post-card';
import { Photo } from './media';

function More({ load, busy, error }: { load: () => void; busy: boolean; error?: string }) {
  const { t, eco } = useApp();
  const ref = useRef<HTMLButtonElement>(null);
  const fn = useRef(load);
  useEffect(() => { fn.current = load; });
  useEffect(() => {
    // En mode économie de données, la suite ne se charge qu'à la demande
    if (eco || !ref.current) return;
    const o = new IntersectionObserver(([e]) => { if (e?.isIntersecting) fn.current(); }, { rootMargin: '400px' });
    o.observe(ref.current);
    return () => o.disconnect();
  }, [eco]);
  return (
    <div className="px-4 py-2 text-center sm:px-0">
      {error && <p role="alert" className="mb-2 text-terre">{error}</p>}
      <button ref={ref} type="button" className="btn-line w-full" disabled={busy} onClick={load}>{busy ? 'Chargement…' : t('Voir plus')}</button>
    </div>
  );
}

function usePages<T extends { id: string }>(initial: T[], size: number, next: (items: T[]) => Promise<T[]>) {
  const [items, setItems] = useState(initial);
  const [done, setDone] = useState(initial.length < size);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const lock = useRef(false);
  async function load() {
    if (lock.current) return;
    lock.current = true; setBusy(true); setError(undefined);
    try {
      const page = await next(items);
      setItems((l) => { const seen = new Set(l.map((x) => x.id)); return [...l, ...page.filter((x) => !seen.has(x.id))]; });
      if (page.length < size) setDone(true);
    } catch (e) { setError(explain(e as Error)); }
    lock.current = false; setBusy(false);
  }
  return { items, setItems, done, busy, error, load };
}

export function PostFeed({ initial, filter }: { initial: Post[]; filter: PostFilter }) {
  const { meId } = useApp();
  const { items, setItems, done, ...more } = usePages(initial, PAGE, (l) => fetchPosts(supabase(), !!meId, filter, l.at(-1)?.created_at));
  return (
    <div className="space-y-3">
      {items.map((p) => <PostCard key={p.id} post={p} onRemoved={(id) => setItems((l) => l.filter((x) => x.id !== id))} />)}
      {!done && <More {...more} />}
    </div>
  );
}

export function FavButton({ id, faved, className = '' }: { id: string; faved: boolean; className?: string }) {
  const { meId } = useApp();
  const [on, setOn] = useState(faved);
  const gate = useAuthGate();
  async function toggle() {
    if (!gate()) return;
    setOn(!on);
    const q = supabase().from('listing_favorites');
    const { error } = on ? await q.delete().eq('listing_id', id).eq('user_id', meId!) : await q.insert({ listing_id: id });
    if (error && error.code !== '23505') setOn(on);
  }
  return <button type="button" onClick={toggle} aria-pressed={on} aria-label={on ? 'Retirer des favoris' : 'Ajouter aux favoris'} className={`icon-btn bg-white ${on ? 'text-terre' : ''} ${className}`}><Heart className={`size-5 ${on ? 'fill-current' : ''}`} /></button>;
}

export function ListingTile({ l }: { l: ListingCard }) {
  const cover = l.media[0];
  const sponsored = l.sponsored_until && l.sponsored_until > new Date().toISOString();
  return (
    <li className="relative flex flex-col overflow-hidden rounded-xl border border-trait bg-white">
      <Link href={`/marketplace/${l.id}`} className="flex flex-1 flex-col">
        <div className="aspect-[4/3] bg-pousse-2">
          {cover ? <Photo m={cover.kind === 'video' ? { ...cover, path: cover.thumb_path ?? cover.path } : cover} className="size-full object-cover" />
            : <span className="flex size-full items-center justify-center p-3 text-center text-sm font-medium text-foret">{l.category.name_fr}</span>}
        </div>
        <div className="flex flex-1 flex-col gap-1 p-3">
          <p className="font-display text-lg font-bold leading-tight text-foret">{xof(l.price_xof)}<span className="text-sm font-medium text-gris"> / {l.unit}</span></p>
          <h3 className="line-clamp-2 font-sans font-medium leading-snug">{l.title}</h3>
          <p className="mt-auto flex items-center gap-1 pt-1 text-sm text-gris"><MapPin className="size-3.5 shrink-0" />{l.commune ? `${l.commune}, ` : ''}{l.region?.name}</p>
          <p className="text-sm text-gris">{l.quantity > 0 ? `Stock : ${qty(l.quantity, l.unit)}` : 'Rupture de stock'}</p>
          <p className="flex flex-wrap gap-1 empty:hidden">
            {sponsored && <span className="tag bg-mais-2 text-[#6b4a00]">Sponsorisé</span>}
            {l.negotiable && <span className="tag bg-pousse-2 text-foret">Négociable</span>}
            {l.status !== 'active' && <span className="tag bg-terre-2 text-terre">{LISTING_STATUS[l.status]}</span>}
          </p>
        </div>
      </Link>
      <FavButton id={l.id} faved={!!l.faved?.length} className="absolute right-2 top-2 shadow-sm" />
    </li>
  );
}

export function ListingGrid({ initial, filter, paged = true }: { initial: ListingCard[]; filter?: ListingFilter; paged?: boolean }) {
  const { meId } = useApp();
  const page = useRef(0);
  const { items, done, ...more } = usePages(initial, LISTING_PAGE, async () => {
    const r = await fetchListings(supabase(), !!meId, filter ?? {}, page.current + 1);
    page.current += 1;
    return r;
  });
  return <>
    <ul className="grid grid-cols-2 gap-3 px-3 sm:grid-cols-3 sm:px-0">{items.map((l) => <ListingTile key={l.id} l={l} />)}</ul>
    {paged && !done && <div className="mt-3"><More {...more} /></div>}
  </>;
}
