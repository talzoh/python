import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { db, requireMe } from '@/lib/supabase/server';
import { isUuid } from '@/lib/format';
import { PERSON, type Person } from '@/lib/queries';
import { addMembers, leaveConversation } from '@/actions/messages';
import { ActionForm } from '@/components/forms';
import { MemberPicker } from '@/components/member-picker';
import { Avatar, Name, PageTitle } from '@/components/ui';

export const metadata: Metadata = { title: 'Détails de la conversation' };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireMe(`/messages/${id}/infos`);
  if (!isUuid(id)) notFound();
  const sb = await db();
  const [{ data: c }, { data }] = await Promise.all([
    sb.from('conversations').select('id,kind,title,description,members_count,listing:listings(id,title)').eq('id', id).maybeSingle(),
    sb.from('conversation_members').select(`user_id,is_owner,profile:profiles!user_id(${PERSON})`).eq('conversation_id', id).order('joined_at').limit(200)]);
  const members = ((data ?? []) as unknown as { user_id: string; is_owner: boolean; profile: Person | null }[]);
  if (!c || !members.length) notFound();
  const listing = c.listing as unknown as { id: string; title: string } | null;
  const owner = members.find((m) => m.user_id === me.id)?.is_owner;
  return (
    <div className="space-y-3">
      <PageTitle back={`/messages/${id}`}>{c.title ?? 'Conversation'}</PageTitle>
      {listing && <p className="panel">À propos de l’annonce <Link className="font-semibold text-foret-2 underline" href={`/marketplace/${listing.id}`}>{listing.title}</Link></p>}
      <section className="panel"><h2 className="mb-2 text-lg font-bold">{c.members_count} membres</h2>
        <ul className="divide-y divide-trait">{members.map((m) => <li key={m.user_id} className="flex items-center gap-3 py-2">{m.profile ? <><Avatar p={m.profile} /><Name p={m.profile} /></> : <span className="text-gris">Membre indisponible</span>}{m.is_owner && <span className="tag bg-pousse-2 text-foret">Responsable</span>}</li>)}</ul>
      </section>
      {owner && c.kind === 'group' && <section className="panel"><ActionForm action={addMembers} submit="Ajouter au groupe"><input type="hidden" name="conversation" value={id} /><MemberPicker exclude={members.map((m) => m.user_id)} /></ActionForm></section>}
      {c.kind !== 'direct' && <section className="panel"><ActionForm action={leaveConversation} submit="Quitter le groupe" button="btn-danger"><input type="hidden" name="conversation" value={id} /></ActionForm></section>}
    </div>
  );
}
