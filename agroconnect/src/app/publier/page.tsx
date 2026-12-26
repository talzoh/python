import type { Metadata } from 'next';
import { db, getCategories, requireMe } from '@/lib/supabase/server';
import { fetchOnePost } from '@/lib/queries.server';
import { getLang } from '@/lib/i18n.server';
import { catName } from '@/lib/i18n';
import { isUuid } from '@/lib/format';
import { PageTitle } from '@/components/ui';
import { Composer } from '@/components/composer';

export const metadata: Metadata = { title: 'Publier' };
export default async function Page({ searchParams }: { searchParams: Promise<{ partage?: string; type?: string }> }) {
  const { partage, type } = await searchParams;
  await requireMe('/publier');
  const [cats, lang] = await Promise.all([getCategories('social'), getLang()]);
  const shared = partage && isUuid(partage) ? await fetchOnePost(await db(), true, partage) : null;
  return <>
    <PageTitle back="/">{shared ? 'Partager' : 'Publier'}</PageTitle>
    <Composer categories={cats.map((c) => [String(c.id), catName(c, lang)])} shared={shared} kind={type === 'question' ? 'question' : 'actualite'} />
  </>;
}
