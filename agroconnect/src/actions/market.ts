'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { db } from '@/lib/supabase/server';
import { explain, type State } from '@/lib/errors';
import { check, id, media, opt, optId, optInt, parse, req, reqInt, reqNum, text, xofReq } from '@/lib/validate';

const ListingForm = z.object({
  id: optId, title: req(120, 'Nom du produit', 3), description: text(4000, 'Description'), category_id: reqInt('Catégorie'),
  price_xof: xofReq('Prix'), unit: req(30, 'Unité'), quantity: reqNum('Quantité', 1e10), negotiable: check, show_phone: check,
  region_id: reqInt('Région'), department_id: optInt, commune: opt(80, 'Commune'), media: media(8),
});

export async function saveListing(_: State, form: FormData): Promise<State> {
  const { data, error } = parse(ListingForm, form);
  if (error) return error;
  const { id: listingId, media: files, ...fields } = data!;
  const sb = await db();
  if (fields.show_phone) {
    const { data: auth } = await sb.auth.getClaims();
    const { data: c } = await sb.from('profile_contacts').select('phone').eq('user_id', auth?.claims.sub ?? '').maybeSingle();
    if (!c?.phone) return { error: 'Ajoutez d’abord votre téléphone dans « Modifier mon profil » pour l’afficher sur l’annonce.' };
  }
  const { data: before } = listingId ? await sb.from('listing_media').select('path,thumb_path').eq('listing_id', listingId) : { data: [] };
  const { data: saved, error: e } = await sb.rpc('save_listing', { p_id: listingId as string, p_data: fields, p_media: files });
  if (e) return { error: explain(e) };
  const kept = new Set(files.map((f) => f.path));
  const gone = (before ?? []).filter((f) => !kept.has(f.path)).flatMap((f) => [f.path, f.thumb_path]).filter((p): p is string => !!p);
  if (gone.length) await sb.storage.from('media').remove(gone);
  revalidatePath('/marketplace', 'layout');
  redirect(`/marketplace/${saved}`);
}

export async function updateStock(_: State, form: FormData): Promise<State> {
  const { data, error } = parse(z.object({ id, quantity: reqNum('Stock', 1e10), status: z.enum(['active', 'paused', 'sold']) }), form);
  if (error) return error;
  const { data: rows, error: e } = await (await db()).from('listings').update({ quantity: data!.quantity, status: data!.status }).eq('id', data!.id).select('id');
  if (e || !rows?.length) return { error: explain(e ?? { message: 'NOT_FOUND' }) };
  revalidatePath('/marketplace', 'layout');
  return { ok: 'Mis à jour.' };
}

export async function deleteListing(listingId: string): Promise<State> {
  const sb = await db();
  const { data: files } = await sb.from('listing_media').select('path,thumb_path').eq('listing_id', listingId);
  const { data: rows, error } = await sb.from('listings').delete().eq('id', listingId).select('id');
  if (error || !rows?.length) return { error: explain(error ?? { message: 'NOT_FOUND' }) };
  const paths = (files ?? []).flatMap((f) => [f.path, f.thumb_path]).filter((p): p is string => !!p);
  if (paths.length) await sb.storage.from('media').remove(paths);
  revalidatePath('/marketplace', 'layout');
  return { ok: 'Annonce supprimée.' };
}
