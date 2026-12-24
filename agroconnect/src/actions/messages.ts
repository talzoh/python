'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { db, requireMe } from '@/lib/supabase/server';
import { explain, type State } from '@/lib/errors';
import { isUuid } from '@/lib/format';

export async function startConversation(_: State, form: FormData): Promise<State> {
  const other = String(form.get('other')), listing = form.get('listing');
  await requireMe(listing ? `/marketplace/${listing}` : `/profil/${other}`);
  const { data, error } = await (await db()).rpc('start_direct_conversation', { p_other: other, p_listing_id: listing ? String(listing) : undefined });
  if (error) return { error: explain(error) };
  redirect(`/messages/${data}`);
}

export async function createGroup(_: State, form: FormData): Promise<State> {
  const title = String(form.get('title') ?? '').trim();
  const members = form.getAll('member').map(String).filter(isUuid);
  if (title.length < 2 || title.length > 80) return { error: 'Donnez un nom au groupe (2 à 80 caractères).' };
  if (!members.length) return { error: 'Ajoutez au moins un membre.' };
  if (members.length > 100) return { error: '100 membres maximum à la création.' };
  const { data, error } = await (await db()).rpc('create_group', { p_title: title, p_members: members });
  if (error) return { error: explain(error) };
  redirect(`/messages/${data}`);
}

export async function addMembers(_: State, form: FormData): Promise<State> {
  const id = String(form.get('conversation')), members = form.getAll('member').map(String).filter(isUuid);
  if (!members.length) return { error: 'Choisissez au moins un membre.' };
  const { error } = await (await db()).rpc('add_group_members', { p_conversation_id: id, p_members: members });
  if (error) return { error: explain(error) };
  revalidatePath(`/messages/${id}`);
  return { ok: 'Membres ajoutés.' };
}

export async function joinCommunity(_: State, form: FormData): Promise<State> {
  const me = await requireMe('/communaute');
  const id = String(form.get('conversation'));
  const { error } = await (await db()).rpc('join_community', { p_conversation_id: id });
  if (error) return { error: explain(me.suspended_at ? { code: '42501' } : error) };
  redirect(`/messages/${id}`);
}

export async function leaveConversation(_: State, form: FormData): Promise<State> {
  const me = await requireMe();
  const { error } = await (await db()).from('conversation_members').delete().eq('conversation_id', String(form.get('conversation'))).eq('user_id', me.id);
  if (error) return { error: explain(error) };
  redirect('/messages');
}
