import type { Metadata } from 'next';
import Link from 'next/link';
import { db, getCategories, getMe } from '@/lib/supabase/server';
import { getLang } from '@/lib/i18n.server';
import { catName, translate } from '@/lib/i18n';
import { fetchPosts } from '@/lib/queries';
import { Empty, PageTitle } from '@/components/ui';
import { PostFeed } from '@/components/feeds';

export const metadata: Metadata = { title: 'Conseils et formations' };
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; categorie?: string }> }) {
  const [{ q, categorie }, me, lang, cats] = await Promise.all([searchParams, getMe(), getLang(), getCategories('social')]);
  const category = Number(categorie) || undefined;
  const filter = { kind: 'tutoriel' as const, category, q: q?.trim() || undefined };
  const posts = await fetchPosts(await db(), !!me, filter);
  const href = (id?: number) => { const p = new URLSearchParams(); if (q) p.set('q', q); if (id) p.set('categorie', String(id)); return `/formations?${p}`; };
  return (
    <div className="space-y-3">
      <PageTitle action={<Link href="/formations/nouvelle" className="btn-mais">Partager un savoir-faire</Link>}>{translate(lang)('Formations')}</PageTitle>
      <form role="search" className="flex gap-2 px-3 sm:px-0">
        {category && <input type="hidden" name="categorie" value={category} />}
        <input className="input" type="search" name="q" defaultValue={q} aria-label="Rechercher un tutoriel" placeholder="Poulailler, irrigation, semis…" /><button className="btn-primary">Rechercher</button>
      </form>
      <nav aria-label="Catégories" className="no-bar flex gap-2 overflow-x-auto px-3 sm:flex-wrap sm:px-0">
        <Link href={href()} className={`chip ${category ? '' : 'chip-on'}`}>Tout</Link>
        {cats.map((c) => <Link key={c.id} href={href(c.id)} className={`chip ${category === c.id ? 'chip-on' : ''}`}>{catName(c, lang)}</Link>)}
      </nav>
      {posts.length === 0 && <Empty action={<Link href="/publier?type=question" className="btn-soft">Poser la question à la communauté</Link>}>Aucun tutoriel ne correspond encore.</Empty>}
      <PostFeed key={`${q}-${category}`} initial={posts} filter={filter} />
    </div>
  );
}
