'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db } from '@/lib/supabase/server';
import { explain, type State } from '@/lib/errors';
import { check, id, opt, parse, reqInt, req } from '@/lib/validate';

// Chaque fonction SQL appelée ici revérifie le rôle côté base et écrit au journal d'audit.
const done = (error: Parameters<typeof explain>[0], ok = 'Fait.'): State => {
  if (error) return { error: explain(error) };
  revalidatePath('/admin', 'layout');
  return { ok };
};

export async function setSuspended(_: State, form: FormData): Promise<State> {
  const { data, error } = parse(z.object({ id, value: check, reason: opt(300) }), form);
  if (error) return error;
  return done((await (await db()).rpc('admin_set_suspended', { p_user: data!.id, p_suspended: data!.value, p_reason: data!.reason ?? undefined })).error);
}
export async function setRole(_: State, form: FormData): Promise<State> {
  const { data, error } = parse(z.object({ id, role: z.enum(['member', 'moderator', 'admin']) }), form);
  if (error) return error;
  return done((await (await db()).rpc('admin_set_role', { p_user: data!.id, p_role: data!.role })).error, 'Rôle modifié.');
}
export async function setVerified(_: State, form: FormData): Promise<State> {
  const { data, error } = parse(z.object({ id, value: check }), form);
  if (error) return error;
  const sb = await db();
  const { data: pending } = await sb.from('verification_requests').select('document_path').eq('user_id', data!.id).eq('status', 'en_attente');
  const { error: e } = await sb.rpc('admin_set_verified', { p_user: data!.id, p_verified: data!.value });
  if (e) return done(e);
  // La pièce justificative n'est pas conservée après la décision
  const docs = (pending ?? []).flatMap((r) => (r.document_path ? [r.document_path] : []));
  if (docs.length) {
    const { error: kept } = await sb.storage.from('verification').remove(docs);
    if (kept) return { error: 'Décision enregistrée, mais le document n’a pas pu être supprimé du stockage.' };
  }
  return done(null);
}
export async function setHidden(_: State, form: FormData): Promise<State> {
  const { data, error } = parse(z.object({ id, type: z.enum(['post', 'comment', 'listing', 'message']), value: check }), form);
  if (error) return error;
  return done((await (await db()).rpc('admin_set_hidden', { p_type: data!.type, p_id: data!.id, p_hidden: data!.value })).error);
}
export async function resolveReport(_: State, form: FormData): Promise<State> {
  const { data, error } = parse(z.object({ id: reqInt('Signalement'), status: z.enum(['traite', 'rejete']) }), form);
  if (error) return error;
  return done((await (await db()).rpc('admin_resolve_report', { p_report_id: data!.id, p_status: data!.status })).error);
}
export async function sponsor(_: State, form: FormData): Promise<State> {
  const { data, error } = parse(z.object({ id, days: z.coerce.number().int().min(0).max(365) }), form);
  if (error) return error;
  return done((await (await db()).rpc('admin_sponsor_listing', { p_listing: data!.id, p_days: data!.days })).error);
}
export async function saveCategory(_: State, form: FormData): Promise<State> {
  const { data, error } = parse(z.object({
    id: z.preprocess((v) => v || null, z.coerce.number().int().nullable()), scope: z.enum(['social', 'market']),
    name_fr: req(60, 'Nom', 2), name_wo: opt(60), position: z.coerce.number().int().min(0).max(999), is_active: check,
  }), form);
  if (error) return error;
  const { id: catId, scope, ...fields } = data!;
  const sb = await db();
  const slug = fields.name_fr.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50);
  const { data: rows, error: e } = catId
    ? await sb.from('categories').update(fields).eq('id', catId).select('id')
    : await sb.from('categories').insert({ ...fields, scope, slug }).select('id');
  return done(e ?? (rows?.length ? null : { message: 'FORBIDDEN' }), 'Catégorie enregistrée.');
}
