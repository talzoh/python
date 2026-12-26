import type { Metadata } from 'next';
import Link from 'next/link';
import { TriangleAlert } from 'lucide-react';
import { db, requireMe } from '@/lib/supabase/server';
import { ago, fullName } from '@/lib/format';
import type { Enums } from '@/lib/database.types';
import { Avatar, Empty, PageTitle } from '@/components/ui';
import { MarkAllRead } from '@/components/mark-read';

export const metadata: Metadata = { title: 'Notifications' };
type N = { id: number; type: Enums<'notification_type'>; post_id: string | null; listing_id: string | null; order_id: string | null; conversation_id: string | null; message: string | null; read_at: string | null; created_at: string;
  actor: { id: string; first_name: string; last_name: string; avatar_path: string | null } | null; listing: { title: string } | null; conversation: { title: string | null } | null };

function describe(n: N): [string, string] {
  switch (n.type) {
    case 'follow': return ['suit maintenant votre activité.', `/profil/${n.actor?.id}`];
    case 'like': return ['aime votre publication.', `/p/${n.post_id}`];
    case 'comment': return ['a commenté votre publication.', `/p/${n.post_id}#commentaires`];
    case 'reply': return ['a répondu à votre commentaire.', `/p/${n.post_id}#commentaires`];
    case 'answer': return ['a répondu à votre question.', `/p/${n.post_id}#commentaires`];
    case 'message': return ['vous a écrit.', `/messages/${n.conversation_id}`];
    case 'group': return [`a écrit dans « ${n.conversation?.title ?? 'un groupe'} ».`, `/messages/${n.conversation_id}`];
    case 'listing': return [`vend : ${n.listing?.title ?? 'une nouvelle annonce'}.`, `/marketplace/${n.listing_id}`];
    case 'order': return [n.message ?? '', `/marketplace/commandes/${n.order_id}`];
    case 'alert': return [n.message ?? '', '/parametres'];
  }
}
export default async function Page() {
  const me = await requireMe('/notifications');
  const { data } = await (await db()).from('notifications').select('id,type,post_id,listing_id,order_id,conversation_id,message,read_at,created_at,actor:profiles!actor_id(id,first_name,last_name,avatar_path),listing:listings(title),conversation:conversations(title)')
    .eq('user_id', me.id).order('created_at', { ascending: false }).limit(60);
  const list = (data ?? []) as unknown as N[];
  return <>
    <PageTitle action={<Link href="/parametres#notifications" className="btn-line">Régler</Link>}>Notifications</PageTitle>
    <MarkAllRead unread={list.some((n) => !n.read_at)} />
    {list.length === 0 ? <Empty>Vous serez prévenu(e) ici des réponses, des messages et des nouveaux abonnés.</Empty> : (
      <ul className="panel divide-y divide-trait !px-0 !py-0">{list.map((n) => {
        const [text, href] = describe(n);
        return <li key={n.id}><Link href={href} className={`flex items-center gap-3 px-4 py-3 hover:bg-fond ${n.read_at ? '' : 'bg-pousse-2/50'}`}>
          {n.actor ? <Avatar p={n.actor} /> : <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-mais-2 text-rouille"><TriangleAlert className="size-5" /></span>}
          <span className="min-w-0 flex-1">{n.actor && <strong className="font-semibold">{fullName(n.actor)} </strong>}{text}<span className="block text-sm text-gris">{ago(n.created_at)}</span></span>
        </Link></li>;
      })}</ul>)}
  </>;
}
