import type { Metadata } from 'next';
import Link from 'next/link';
import { db, requireMe } from '@/lib/supabase/server';
import { postSelect, type Post } from '@/lib/queries';
import { Empty, PageTitle } from '@/components/ui';
import { PostCard } from '@/components/post-card';

export const metadata: Metadata = { title: 'Enregistrements' };
export default async function Page() {
  const me = await requireMe('/enregistrements');
  const { data } = await (await db()).from('post_saves').select(`post:posts(${postSelect(true)})`).eq('user_id', me.id).order('created_at', { ascending: false }).limit(50);
  const posts = ((data ?? []) as unknown as { post: Post | null }[]).flatMap((d) => (d.post ? [d.post] : []));
  return <><PageTitle back="/menu">Enregistrements</PageTitle>{posts.length ? <div className="space-y-3">{posts.map((p) => <PostCard key={p.id} post={p} />)}</div> : <Empty action={<Link href="/formations" className="btn-primary">Voir les formations</Link>}>Enregistrez une publication ou un tutoriel pour le retrouver ici.</Empty>}</>;
}
