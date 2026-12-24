import type { Metadata } from 'next';
import Link from 'next/link';
import { db, requireMe } from '@/lib/supabase/server';
import { listingSelect, type ListingCard } from '@/lib/queries';
import { Empty, PageTitle } from '@/components/ui';
import { ListingGrid } from '@/components/feeds';

export const metadata: Metadata = { title: 'Mes favoris' };
export default async function Page() {
  const me = await requireMe('/marketplace/favoris');
  const { data } = await (await db()).from('listing_favorites').select(`listing:listings(${listingSelect(true)})`).eq('user_id', me.id).order('created_at', { ascending: false }).limit(200);
  // une annonce retirée ou mise en pause n'est plus lisible : elle disparaît de la liste
  const items = ((data ?? []) as unknown as { listing: ListingCard | null }[]).flatMap((d) => (d.listing ? [d.listing] : []));
  return <><PageTitle back="/marketplace">Mes favoris</PageTitle>
    {items.length ? <ListingGrid initial={items} paged={false} /> : <Empty action={<Link href="/marketplace" className="btn-primary">Parcourir le marché</Link>}>Touchez le cœur d’une annonce pour la retrouver ici.</Empty>}</>;
}
