import type { Metadata } from 'next';
import Link from 'next/link';
import { db, getMe } from '@/lib/supabase/server';
import { fetchListings, fetchPosts, PERSON, type Person } from '@/lib/queries';
import { searchWords } from '@/lib/format';
import { ACCOUNT_TYPES } from '@/lib/labels';
import { Avatar, Empty, Name, PageTitle } from '@/components/ui';
import { ListingGrid, PostFeed } from '@/components/feeds';

export const metadata: Metadata = { title: 'Rechercher', robots: { index: false } };
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const [{ q = '' }, me, sb] = await Promise.all([searchParams, getMe(), db()]);
  const ok = searchWords(q).length > 0 && q.trim().length >= 2;
  const people = async () => {
    let r = sb.from('profiles').select(PERSON).is('suspended_at', null);
    for (const w of searchWords(q)) r = r.like('search_text', w);
    return ((await r.order('followers_count', { ascending: false }).limit(5)).data ?? []) as unknown as Person[];
  };
  const [members, listings, tutos, posts] = ok
    ? await Promise.all([people(), fetchListings(sb, !!me, { q }), fetchPosts(sb, !!me, { q, kind: 'tutoriel' }), fetchPosts(sb, !!me, { q })])
    : [[], [], [], []];
  const h = 'px-4 text-xl font-bold sm:px-0';
  const more = 'px-4 font-semibold text-foret-2 underline sm:px-0';
  return (
    <div className="space-y-5">
      <PageTitle>Rechercher</PageTitle>
      <form role="search" className="flex gap-2 px-3 sm:px-0"><input className="input" type="search" name="q" defaultValue={q} autoFocus={!q} aria-label="Rechercher" placeholder="Producteur, produit, conseil…" /><button className="btn-primary">Rechercher</button></form>
      {q && !ok && <Empty>Tapez au moins deux lettres.</Empty>}
      {ok && !members.length && !listings.length && !posts.length && !tutos.length && <Empty action={<Link href="/publier?type=question" className="btn-primary">Poser la question à la communauté</Link>}>Aucun résultat pour « {q} ».</Empty>}
      {members.length > 0 && <section className="space-y-2"><h2 className={h}>Membres</h2><ul className="panel divide-y divide-trait !py-1">{members.map((p) => <li key={p.id} className="flex items-center gap-3 py-3"><Avatar p={p} /><div><Name p={p} /><p className="text-sm text-gris">{ACCOUNT_TYPES[p.account_type]}{p.region && `, ${p.region.name}`}</p></div></li>)}</ul><Link className={more} href={`/communaute?vue=membres&q=${encodeURIComponent(q)}`}>Tous les membres trouvés</Link></section>}
      {listings.length > 0 && <section className="space-y-2"><h2 className={h}>Annonces</h2><ListingGrid initial={listings.slice(0, 6)} paged={false} /><Link className={more} href={`/marketplace?q=${encodeURIComponent(q)}`}>Toutes les annonces trouvées</Link></section>}
      {tutos.length > 0 && <section className="space-y-2"><h2 className={h}>Formations</h2><PostFeed key={`t${q}`} initial={tutos.slice(0, 3)} filter={{ q, kind: 'tutoriel' }} /></section>}
      {posts.length > 0 && <section className="space-y-2"><h2 className={h}>Publications</h2><PostFeed key={q} initial={posts} filter={{ q }} /></section>}
    </div>
  );
}
