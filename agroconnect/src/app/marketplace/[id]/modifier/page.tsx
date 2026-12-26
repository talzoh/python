import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { db, getCategories, getRegions, requireMe } from '@/lib/supabase/server';
import { getLang } from '@/lib/i18n.server';
import { catName } from '@/lib/i18n';
import { isUuid } from '@/lib/format';
import type { Tables } from '@/lib/database.types';
import type { Media } from '@/lib/queries';
import { PageTitle } from '@/components/ui';
import { ListingForm } from '@/components/entity-forms';

export const metadata: Metadata = { title: 'Modifier l’annonce' };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireMe(`/marketplace/${id}/modifier`);
  if (!isUuid(id)) notFound();
  const [{ data }, cats, regions, lang] = await Promise.all([
    (await db()).from('listings').select('*,media:listing_media(*)').eq('id', id).eq('seller_id', me.id).order('position', { referencedTable: 'media' }).maybeSingle(),
    getCategories('market'), getRegions(), getLang()]);
  if (!data) notFound();
  return <div className="mx-auto max-w-2xl"><PageTitle back={`/marketplace/${id}`}>Modifier l’annonce</PageTitle><ListingForm listing={data as Tables<'listings'> & { media: Media[] }} categories={cats.map((c) => [String(c.id), catName(c, lang)])} regions={regions} defaults={me} /></div>;
}
