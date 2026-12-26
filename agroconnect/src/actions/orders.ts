'use server';
import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { db } from '@/lib/supabase/server';
import { explain, type State } from '@/lib/errors';
import type { Enums } from '@/lib/database.types';
import { id, opt, parse, phone, reqNum, xofReq } from '@/lib/validate';

const OrderInput = z.object({
  listing: id, price: xofReq('Prix'), quantity: reqNum('Quantité', 1e10), delivery: z.enum(['retrait', 'livraison']),
  place: opt(200, 'Lieu'), phone, note: opt(500, 'Précisions'),
}).refine((o) => o.delivery === 'retrait' || o.place, 'Indiquez le lieu de livraison.');

/** Stock, prix, total et droits sont contrôlés par la base (place_order). */
export async function placeOrder(_: State, form: FormData): Promise<State> {
  const { data: o, error } = parse(OrderInput, form);
  if (error) return error;
  const { data: orderId, error: e } = await (await db()).rpc('place_order', {
    p_listing_id: o!.listing, p_quantity: o!.quantity, p_price: o!.price, p_delivery: o!.delivery,
    p_place: o!.place ?? undefined, p_phone: o!.phone ?? undefined, p_note: o!.note ?? undefined,
  });
  if (e?.code === '23505') return { error: 'Vous avez déjà une commande en attente pour cette annonce. Annulez-la pour en changer la quantité.' };
  if (e) return { error: explain(e) };
  redirect(`/marketplace/commandes/${orderId}`);
}

export async function setOrderStatus(orderId: string, status: Enums<'order_status'>): Promise<State> {
  const { error } = await (await db()).rpc('set_order_status', { p_order_id: orderId, p_status: status });
  revalidatePath('/marketplace', 'layout');
  return error ? { error: explain(error) } : { ok: 'Mis à jour.' };
}
