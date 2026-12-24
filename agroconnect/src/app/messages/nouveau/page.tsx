import type { Metadata } from 'next';
import { requireMe } from '@/lib/supabase/server';
import { createGroup } from '@/actions/messages';
import { ActionForm } from '@/components/forms';
import { MemberPicker } from '@/components/member-picker';
import { Field, Input, PageTitle } from '@/components/ui';

export const metadata: Metadata = { title: 'Nouveau groupe' };
export default async function Page() {
  await requireMe('/messages/nouveau');
  return <><PageTitle back="/messages">Nouveau groupe</PageTitle><div className="panel"><ActionForm action={createGroup} submit="Créer le groupe">
    <Field label="Nom du groupe"><Input name="title" required minLength={2} maxLength={80} placeholder="Coopérative de Nioro" /></Field><MemberPicker />
  </ActionForm></div></>;
}
