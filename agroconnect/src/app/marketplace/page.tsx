import type { Metadata } from 'next';
import Link from 'next/link';
import { db, getCategories, getMe, getRegions } from '@/lib/supabase/server';
import { getLang } from '@/lib/i18n.server';
import { catName, translate } from '@/lib/i18n';
import { fetchListings, fetchSponsored, type ListingFilter } from '@/lib/queries';
import { Empty, Field, Input, PageTitle, Select } from '@/components/ui';
import { ListingGrid } from '@/components/feeds';

export const metadata: Metadata = { title: 'Marketplace', description: 'Céréales, bétail, semences et matériel : achetez et vendez directement entre producteurs au Sénégal.' };
type Q = { q?: string; categorie?: string; region?: string; min?: string; max?: string; tri?: string };
const amount = (v?: string) => Number(v?.replace(/\D/g, '')) || undefined;

export default async function Page({ searchParams }: { searchParams: Promise<Q> }) {
  const [q, me, lang, cats, regions, sb] = await Promise.all([searchParams, getMe(), getLang(), getCategories('market'), getRegions(), db()]);
  const filter: ListingFilter = {
    q: q.q?.trim() || undefined, category: Number(q.categorie) || undefined, region: Number(q.region) || undefined,
    min: amount(q.min), max: amount(q.max), sort: q.tri === 'prix-asc' || q.tri === 'prix-desc' ? q.tri : 'recent',
  };
  const active = [filter.region, filter.min, filter.max, q.tri].filter(Boolean).length;
  const filtered = active > 0 || filter.q || filter.category;
  const [items, sponsored] = await Promise.all([fetchListings(sb, !!me, filter), filtered ? [] : fetchSponsored(sb, !!me)]);
  const href = (id?: number) => { const p = new URLSearchParams(Object.entries(q).filter(([k, v]) => v && k !== 'categorie') as [string, string][]); if (id) p.set('categorie', String(id)); return `/marketplace?${p}`; };
  return (
    <div className="space-y-3">
      <PageTitle action={<Link href="/marketplace/nouvelle" className="btn-mais">{translate(lang)('Vendre')}</Link>}>{translate(lang)('Marketplace')}</PageTitle>
      {me && <p className="flex flex-wrap gap-x-4 gap-y-1 px-4 font-semibold text-vert-2 sm:px-0"><Link className="underline" href="/marketplace/mes-annonces">Mes annonces</Link><Link className="underline" href="/marketplace/favoris">Mes favoris</Link><Link className="underline" href="/marketplace/commandes">Mes commandes</Link></p>}
      <form role="search" className="space-y-3 px-3 sm:px-0">
        {filter.category && <input type="hidden" name="categorie" value={filter.category} />}
        <div className="flex gap-2"><input className="input" type="search" name="q" defaultValue={q.q} aria-label="Rechercher un produit" placeholder="Mil, mouton, motopompe…" /><button className="btn-primary">{translate(lang)('Rechercher')}</button></div>
        <details open={active > 0} className="rounded-lg border border-trait bg-carte">
          <summary className="flex min-h-11 items-center px-3 font-semibold">Filtrer et trier{active > 0 && ` (${active})`}</summary>
          <div className="grid gap-3 p-3 sm:grid-cols-4">
            <Field label="Région"><Select name="region" defaultValue={q.region ?? ''} placeholder="Toutes" options={regions.map((r) => [String(r.id), r.name])} /></Field>
            <Field label="Prix minimum"><Input name="min" inputMode="numeric" defaultValue={q.min} /></Field>
            <Field label="Prix maximum"><Input name="max" inputMode="numeric" defaultValue={q.max} /></Field>
            <Field label="Trier par"><Select name="tri" defaultValue={q.tri ?? ''} options={[['', 'Plus récentes'], ['prix-asc', 'Prix croissant'], ['prix-desc', 'Prix décroissant']]} /></Field>
            <button className="btn-soft sm:col-span-4">Appliquer les filtres</button>
          </div>
        </details>
      </form>
      <nav aria-label="Catégories" className="no-bar flex gap-2 overflow-x-auto px-3 sm:flex-wrap sm:px-0">
        <Link href={href()} className={`chip ${filter.category ? '' : 'chip-on'}`}>Tout</Link>
        {cats.map((c) => <Link key={c.id} href={href(c.id)} className={`chip ${filter.category === c.id ? 'chip-on' : ''}`}>{catName(c, lang)}</Link>)}
      </nav>
      {items.length + sponsored.length === 0 && <Empty action={filtered ? <Link href="/marketplace" className="btn-soft">Effacer la recherche</Link> : <Link href="/marketplace/nouvelle" className="btn-primary">Publier une annonce</Link>}>{filtered ? 'Aucune annonce ne correspond à ces critères.' : 'Aucune annonce pour le moment. Soyez le premier à vendre.'}</Empty>}
      <ListingGrid key={JSON.stringify(filter)} initial={[...sponsored, ...items.filter((i) => !sponsored.some((s) => s.id === i.id))]} filter={filter} />
    </div>
  );
}
