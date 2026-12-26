import type { Metadata } from 'next';
import Link from 'next/link';
import { Users } from 'lucide-react';
import { db, requireMe } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n.server';
import { ago, searchWords } from '@/lib/format';
import { Avatar, Badge, Empty, PageTitle } from '@/components/ui';
import { InboxRefresh } from '@/components/inbox-refresh';

export const metadata: Metadata = { title: 'Messages' };
const KIND: Record<string, string> = { image: 'Photo', video: 'Vidéo', audio: 'Note vocale', file: 'Document' };

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const [me, { q }, t, sb] = await Promise.all([requireMe('/messages'), searchParams, getT(), db()]);
  const { data } = await sb.rpc('my_conversations');
  const list = data ?? [];
  let hits: { id: string; body: string; created_at: string; conversation_id: string }[] | null = null;
  if (q && q.trim().length >= 2) {
    let s = sb.from('messages').select('id,body,created_at,conversation_id').is('deleted_at', null);
    for (const w of searchWords(q)) s = s.like('search_text', w);
    hits = (await s.order('created_at', { ascending: false }).limit(40)).data ?? [];
  }
  const nameOf = (c: (typeof list)[number]) => c.title ?? (c.other_id ? `${c.other_first_name} ${c.other_last_name}` : 'Compte supprimé');
  return <>
    <InboxRefresh />
    <PageTitle action={<Link href="/messages/nouveau" className="btn-mais">Nouveau groupe</Link>}>{t('Messages')}</PageTitle>
    <form role="search" className="mb-3 flex gap-2 px-3 sm:px-0"><input className="input" type="search" name="q" defaultValue={q} aria-label="Rechercher dans mes conversations" placeholder="Rechercher dans mes conversations" /><button className="btn-soft">Rechercher</button></form>
    {hits ? (hits.length === 0 ? <Empty>Aucun message ne contient « {q} ».</Empty> : (
      <ul className="panel divide-y divide-trait !py-1">{hits.map((h) => {
        const c = list.find((x) => x.id === h.conversation_id);
        return <li key={h.id}><Link href={`/messages/${h.conversation_id}`} className="block py-3 hover:bg-fond"><span className="font-semibold">{c && nameOf(c)}</span> <span className="text-sm text-gris">{ago(h.created_at)}</span><span className="line-clamp-2">{h.body}</span></Link></li>;
      })}</ul>
    )) : list.length === 0 ? <Empty action={<Link href="/communaute?vue=groupes" className="btn-primary">Voir les groupes</Link>}>Aucune conversation. Écrivez à un vendeur ou rejoignez le groupe de votre région.</Empty> : (
      <ul className="panel divide-y divide-trait !px-0 !py-0">{list.map((c) => (
        <li key={c.id}><Link href={`/messages/${c.id}`} className="flex items-center gap-3 px-4 py-3 hover:bg-fond">
          {c.other_id ? <Avatar size={48} p={{ first_name: c.other_first_name, last_name: c.other_last_name, avatar_path: c.other_avatar }} /> : <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-mais-2 text-rouille"><Users /></span>}
          <span className="min-w-0 flex-1">
            <span className="flex justify-between gap-2"><span className="truncate font-semibold">{nameOf(c)}</span><span className="shrink-0 text-sm text-gris">{ago(c.last_message_at)}</span></span>
            {c.listing_title && <span className="block truncate text-sm font-medium text-vert-2">Annonce : {c.listing_title}</span>}
            <span className={`block truncate ${c.unread ? 'font-semibold' : 'text-gris'}`}>{c.last_kind ? `${c.last_sender_id === me.id ? 'Vous : ' : ''}${c.last_deleted ? 'Message supprimé' : KIND[c.last_kind] ?? c.last_body}` : 'Aucun message'}</span>
          </span>
          {c.unread > 0 && <Badge n={c.unread} />}
        </Link></li>
      ))}</ul>
    )}
  </>;
}
