import type { Metadata } from 'next';
import Link from 'next/link';
import { db, requireMe } from '@/lib/supabase/server';
import { listingSelect, type ListingCard } from '@/lib/queries';
import { Empty, PageTitle } from '@/components/ui';
import { ListingGrid } from '@/components/feeds';

export const metadata: Metadata = { title: 'Mes annonces' };
export default async function Page() {
  const me = await requireMe('/marketplace/mes-annonces');
  const { data } = await (await db()).from('listings').select(listingSelect(true)).eq('seller_id', me.id).order('created_at', { ascending: false }).order('position', { referencedTable: 'media' }).limit(200);
  const items = (data ?? []) as unknown as ListingCard[];
  return <><PageTitle back="/marketplace" action={<Link href="/marketplace/nouvelle" className="btn-mais">Nouvelle annonce</Link>}>Mes annonces</PageTitle>
    {items.length ? <ListingGrid initial={items} paged={false} /> : <Empty action={<Link href="/marketplace/nouvelle" className="btn-primary">Publier une annonce</Link>}>Vous n’avez pas encore d’annonce.</Empty>}</>;
}
