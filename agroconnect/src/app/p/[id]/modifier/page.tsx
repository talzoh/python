import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { db, requireMe } from '@/lib/supabase/server';
import { isUuid } from '@/lib/format';
import { editPost } from '@/actions/social';
import { ActionForm } from '@/components/forms';
import { Field, PageTitle, Textarea } from '@/components/ui';

export const metadata: Metadata = { title: 'Modifier la publication' };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireMe(`/p/${id}/modifier`);
  if (!isUuid(id)) notFound();
  const { data } = await (await db()).from('posts').select('id,body').eq('id', id).eq('author_id', me.id).maybeSingle();
  if (!data) notFound();
  return <>
    <PageTitle back={`/p/${id}`}>Modifier la publication</PageTitle>
    <div className="panel"><ActionForm action={editPost} submit="Enregistrer">
      <input type="hidden" name="id" value={id} />
      <Field label="Texte"><Textarea name="body" rows={8} maxLength={5000} defaultValue={data.body} required /></Field>
    </ActionForm></div>
  </>;
}
