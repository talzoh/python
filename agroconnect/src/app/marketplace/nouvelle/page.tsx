import type { Metadata } from 'next';
import { getCategories, getRegions, requireMe } from '@/lib/supabase/server';
import { getLang } from '@/lib/i18n.server';
import { catName } from '@/lib/i18n';
import { PageTitle } from '@/components/ui';
import { ListingForm } from '@/components/entity-forms';

export const metadata: Metadata = { title: 'Nouvelle annonce' };
export default async function Page() {
  const me = await requireMe('/marketplace/nouvelle');
  const [cats, regions, lang] = await Promise.all([getCategories('market'), getRegions(), getLang()]);
  return <div className="mx-auto max-w-2xl"><PageTitle back="/marketplace">Nouvelle annonce</PageTitle><ListingForm categories={cats.map((c) => [String(c.id), catName(c, lang)])} regions={regions} defaults={me} /></div>;
}
