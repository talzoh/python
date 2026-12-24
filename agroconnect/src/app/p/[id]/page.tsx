import type { Metadata } from 'next';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import { db, getMe } from '@/lib/supabase/server';
import { fetchOnePost } from '@/lib/queries.server';
import { PERSON } from '@/lib/queries';
import { fullName, isUuid, mediaUrl, xof } from '@/lib/format';
import { PageTitle } from '@/components/ui';
import { PostCard } from '@/components/post-card';
import { Comments, type Comment } from '@/components/comments';

const load = cache(async (id: string) => (isUuid(id) ? fetchOnePost(await db(), !!(await getMe()), id) : null));
type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).id);
  if (!p) return { title: 'Introuvable' };
  const img = p.media[0] && (p.media[0].thumb_path ?? p.media[0].path);
  return { title: p.tutorial?.title ?? `Publication de ${fullName(p.author)}`, description: p.body.slice(0, 160), openGraph: { images: img ? [mediaUrl(img)] : undefined } };
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  const post = await load(id);
  if (!post) notFound();
  const { data } = await (await db()).from('comments').select(`id,parent_id,body,created_at,hidden_at,author:profiles!author_id(${PERSON})`).eq('post_id', id).order('created_at').limit(500);
  const tuto = post.tutorial;
  return <>
    <PageTitle back={tuto ? '/formations' : '/'}>{tuto?.title ?? (post.kind === 'question' ? 'Question' : 'Publication')}</PageTitle>
    <PostCard post={post} full />
    {tuto && (
      <section className="panel mt-3 space-y-6">
        <dl className="grid gap-4 sm:grid-cols-2">
          {tuto.cost_xof !== null && <div className="border-l-4 border-mais pl-3"><dt className="text-gris">Coût estimatif</dt><dd className="font-display text-2xl font-bold">{xof(tuto.cost_xof)}</dd></div>}
          {tuto.materials.length > 0 && <div><dt className="font-bold">Matériel nécessaire</dt><dd><ul className="list-disc pl-5 marker:text-pousse">{tuto.materials.map((m, i) => <li key={i}>{m}</li>)}</ul></dd></div>}
        </dl>
        <div>
          <h2 className="mb-3 text-xl font-bold">Étapes</h2>
          <ol className="space-y-4">{tuto.steps.map((s, i) => (
            <li key={i} className="flex gap-3"><span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-foret font-display font-bold text-white">{i + 1}</span><p className="whitespace-pre-wrap pt-1.5">{s}</p></li>
          ))}</ol>
        </div>
        {tuto.results && <div><h2 className="mb-1 text-xl font-bold">Résultats obtenus</h2><p className="whitespace-pre-wrap">{tuto.results}</p></div>}
      </section>
    )}
    <Comments postId={post.id} comments={(data ?? []) as unknown as Comment[]} isQuestion={post.kind === 'question'} postAuthor={post.author_id} accepted={post.accepted_comment_id} />
  </>;
}
