'use server';
import { cookies } from 'next/headers';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { db, requireMe } from '@/lib/supabase/server';
import { explain, type State } from '@/lib/errors';
import { ACCOUNT_TYPES, VISIBILITY } from '@/lib/labels';
import { check, email, opt, optInt, parse, phone, req, reqInt } from '@/lib/validate';

const Profile = z.object({
  first_name: req(60, 'Prénom'), last_name: req(60, 'Nom'), account_type: z.enum(Object.keys(ACCOUNT_TYPES) as [keyof typeof ACCOUNT_TYPES]),
  region_id: reqInt('Région'), department_id: optInt, commune: opt(80, 'Commune'), activity: opt(120, 'Activité'), bio: opt(1500, 'Présentation'),
});
const Contacts = z.object({
  phone, whatsapp: phone, contact_email: z.preprocess((v) => (v === '' ? null : v), email.nullable()),
  visibility: z.enum(Object.keys(VISIBILITY) as [keyof typeof VISIBILITY]),
});

export async function updateProfile(_: State, form: FormData): Promise<State> {
  const me = await requireMe();
  const p = parse(Profile, form);
  if (p.error) return p.error;
  const c = parse(Contacts, form);
  if (c.error) return c.error;
  const products = String(form.get('products') ?? '').split(',').map((s) => s.trim()).filter(Boolean);
  if (products.length > 20 || products.some((s) => s.length > 40)) return { error: '20 produits maximum, 40 caractères chacun.' };
  const sb = await db();
  const { data: rows, error } = await sb.from('profiles').update({ ...p.data!, products }).eq('id', me.id).select('id');
  if (error || !rows?.length) return { error: explain(error ?? { code: '42501' }) };
  const { error: e } = await sb.from('profile_contacts').update(c.data!).eq('user_id', me.id);
  if (e) return { error: explain(e) };
  revalidatePath('/', 'layout');
  redirect(`/profil/${me.id}`);
}

const PREFS = ['follow', 'like', 'comment', 'reply', 'answer', 'message', 'group', 'listing', 'order'] as const;
export async function updatePreferences(_: State, form: FormData): Promise<State> {
  const me = await requireMe();
  const sb = await db();
  const prefs = Object.fromEntries(PREFS.map((k) => [k, form.get(k) === 'on'])) as Record<(typeof PREFS)[number], boolean>;
  const [a, b] = await Promise.all([
    sb.from('notification_preferences').update(prefs).eq('user_id', me.id),
    sb.from('profiles').update({ show_online: form.get('show_online') === 'on' }).eq('id', me.id),
  ]);
  if (a.error || b.error) return { error: explain(a.error ?? b.error) };
  revalidatePath('/parametres');
  return { ok: 'Préférences enregistrées.' };
}

const THEMES = ['auto', 'clair', 'sombre'];
export async function hideStartList() {
  const me = await requireMe();
  (await cookies()).set('demarrage', me.id, { path: '/', maxAge: 31536000, sameSite: 'lax' });
  revalidatePath('/');
}

export async function updateDisplay(_: State, form: FormData): Promise<State> {
  const jar = await cookies();
  const o = { path: '/', maxAge: 31536000, sameSite: 'lax' } as const;
  jar.set('langue', form.get('langue') === 'wo' ? 'wo' : 'fr', o);
  jar.set('eco', form.get('eco') === 'on' ? '1' : '0', o);
  const theme = String(form.get('theme'));
  jar.set('theme', THEMES.includes(theme) ? theme : 'auto', o);
  revalidatePath('/', 'layout');
  return { ok: 'Affichage mis à jour.' };
}

export async function requestVerification(_: State, form: FormData): Promise<State> {
  const { data, error } = parse(z.object({
    message: req(1000, 'Message', 10),
    document_path: z.preprocess((v) => v || null, z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(webp|pdf)$/).nullable()), confirm: check,
  }), form);
  if (error) return error;
  const { error: e } = await (await db()).from('verification_requests').insert({ message: data!.message, document_path: data!.document_path });
  if (e?.code === '23505') return { error: 'Une demande est déjà en cours d’examen.' };
  if (e) return { error: explain(e) };
  revalidatePath('/parametres');
  return { ok: 'Demande envoyée. Vous serez prévenu(e) par une notification.' };
}

export async function deleteAccount(_: State, form: FormData): Promise<State> {
  const me = await requireMe();
  if (String(form.get('confirm')).trim().toUpperCase() !== 'SUPPRIMER') return { error: 'Tapez SUPPRIMER pour confirmer.' };
  const sb = await db();
  // Les fichiers d'abord : une fois le compte supprimé, plus personne n'a le droit de les retirer
  for (const bucket of ['media', 'verification']) {
    for (;;) {
      const { data } = await sb.storage.from(bucket).list(me.id, { limit: 500 });
      if (!data?.length) break;
      const { data: removed, error } = await sb.storage.from(bucket).remove(data.map((f) => `${me.id}/${f.name}`));
      if (error || !removed?.length) return { error: 'Suppression de vos fichiers impossible pour le moment. Réessayez.' };
    }
  }
  const { data: sent } = await sb.from('messages').select('attachment_path').eq('sender_id', me.id).not('attachment_path', 'is', null).limit(1000);
  if (sent?.length) await sb.storage.from('chat').remove(sent.map((m) => m.attachment_path!));
  const { error } = await sb.rpc('delete_my_account');
  if (error) return { error: explain(error) };
  await sb.auth.signOut({ scope: 'local' });
  redirect('/');
}
