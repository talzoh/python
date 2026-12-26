import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { db, requireMe } from '@/lib/supabase/server';
import { fullName, isUuid } from '@/lib/format';
import { Chat, type Member, type Message } from '@/components/chat';

export const metadata: Metadata = { title: 'Conversation' };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireMe(`/messages/${id}`);
  if (!isUuid(id)) notFound();
  const sb = await db();
  const [{ data: c }, { data: m }, { data: msgs }] = await Promise.all([
    sb.from('conversations').select('id,kind,title,members_count,listing:listings(id,title)').eq('id', id).maybeSingle(),
    sb.from('conversation_members').select('user_id,last_read_at,is_owner,profile:profiles!user_id(id,first_name,last_name,avatar_path)').eq('conversation_id', id).limit(1000),
    sb.from('messages').select('id,sender_id,kind,body,attachment_path,attachment_name,attachment_mime,attachment_size,duration_s,deleted_at,created_at').eq('conversation_id', id).order('created_at', { ascending: false }).limit(40),
  ]);
  const members = (m ?? []) as unknown as (Omit<Member, 'profile'> & { profile: Member['profile'] | null })[];
  if (!c || !members.some((x) => x.user_id === me.id)) notFound();
  // Un profil illisible (blocage, suspension) laisse la conversation consultable mais fermée
  const visible = members.filter((x): x is Member => !!x.profile);
  const other = c.kind === 'direct' ? visible.find((x) => x.user_id !== me.id) : undefined;
  const { data: seen } = other ? await sb.from('presence').select('last_seen_at').eq('user_id', other.user_id).maybeSingle() : { data: null };
  const listing = c.listing as unknown as { id: string; title: string } | null;
  return <Chat id={id} title={c.kind === 'direct' ? (other ? fullName(other.profile) : 'Membre indisponible') : c.title!}
    listing={listing} subtitle={c.kind === 'direct' ? undefined : `${c.members_count} membres`}
    titleHref={`/messages/${id}/infos`} initial={((msgs ?? []) as Message[]).reverse()} members={visible} isDirect={c.kind === 'direct'}
    presence={seen?.last_seen_at} canWrite={!me.suspended_at && (c.kind !== 'direct' || !!other)} />;
}
