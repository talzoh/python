'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { db } from '@/lib/supabase/server';
import { explain, type State } from '@/lib/errors';
import { id, lines, media, opt, optId, optInt, parse, req, text, xofOpt } from '@/lib/validate';

const PostForm = z.object({
  kind: z.enum(['actualite', 'question', 'conseil', 'recolte', 'elevage']), body: text(5000, 'Texte'),
  category_id: optInt, media: media(10), shared_post_id: optId,
});

export async function createPost(_: State, form: FormData): Promise<State> {
  const { data, error } = parse(PostForm, form);
  if (error) return error;
  const { error: e } = await (await db()).rpc('create_post', {
    p_kind: data!.kind, p_body: data!.body, p_category_id: data!.category_id ?? undefined,
    p_media: data!.media, p_shared_post_id: data!.shared_post_id ?? undefined,
  });
  if (e) return { error: explain(e) };
  revalidatePath('/');
  redirect('/');
}

const TutorialForm = z.object({
  title: req(140, 'Titre', 5), body: req(5000, 'Description', 10), category_id: optInt, media: media(10),
  cost_xof: xofOpt('Coût estimatif'), results: opt(2000, 'Résultats'),
});

export async function createTutorial(_: State, form: FormData): Promise<State> {
  const { data, error } = parse(TutorialForm, form);
  if (error) return error;
  const steps = lines(form, 'step'), materials = lines(form, 'material');
  if (!steps.length) return { error: 'Décrivez au moins une étape.' };
  if (steps.length > 40 || materials.length > 40) return { error: '40 étapes et 40 matériels maximum.' };
  if ([...steps, ...materials].some((s) => s.length > 1000)) return { error: 'Chaque étape est limitée à 1 000 caractères.' };
  const { data: post, error: e } = await (await db()).rpc('create_post', {
    p_kind: 'tutoriel', p_body: data!.body, p_category_id: data!.category_id ?? undefined, p_media: data!.media,
    p_tutorial: { title: data!.title, materials, steps, cost_xof: data!.cost_xof, results: data!.results },
  });
  if (e) return { error: explain(e) };
  revalidatePath('/formations');
  redirect(`/p/${post}`);
}

export async function editPost(_: State, form: FormData): Promise<State> {
  const { data, error } = parse(z.object({ id, body: req(5000, 'Texte') }), form);
  if (error) return error;
  const { data: rows, error: e } = await (await db()).from('posts').update({ body: data!.body }).eq('id', data!.id).select('id');
  if (e || !rows?.length) return { error: explain(e ?? { message: 'NOT_FOUND' }) };
  revalidatePath(`/p/${data!.id}`);
  redirect(`/p/${data!.id}`);
}

export async function deletePost(postId: string): Promise<State> {
  const sb = await db();
  const { data: files } = await sb.from('post_media').select('path,thumb_path').eq('post_id', postId);
  const { data: rows, error } = await sb.from('posts').delete().eq('id', postId).select('id');
  if (error || !rows?.length) return { error: explain(error ?? { message: 'NOT_FOUND' }) };
  const paths = (files ?? []).flatMap((f) => [f.path, f.thumb_path]).filter((p): p is string => !!p);
  if (paths.length) await sb.storage.from('media').remove(paths);
  revalidatePath('/', 'layout');
  return { ok: 'Publication supprimée.' };
}
