import type { Metadata } from 'next';
import { getCategories, requireMe } from '@/lib/supabase/server';
import { getLang } from '@/lib/i18n.server';
import { catName } from '@/lib/i18n';
import { PageTitle } from '@/components/ui';
import { TutorialForm } from '@/components/entity-forms';

export const metadata: Metadata = { title: 'Nouveau tutoriel' };
export default async function Page() {
  await requireMe('/formations/nouvelle');
  const [cats, lang] = await Promise.all([getCategories('social'), getLang()]);
  return <><PageTitle back="/formations">Partager un savoir-faire</PageTitle><TutorialForm categories={cats.map((c) => [String(c.id), catName(c, lang)])} /></>;
}
