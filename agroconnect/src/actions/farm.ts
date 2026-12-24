'use server';
import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { db } from '@/lib/supabase/server';
import { explain, type State } from '@/lib/errors';
import { ANIMAL_EVENTS, CROP_EVENTS, SPECIES } from '@/lib/labels';
import { id, opt, optDate, optId, optInt, optNum, parse, req, reqDate, reqNum, xofOpt, xofReq } from '@/lib/validate';

const keys = <T extends string>(o: Record<T, string>) => Object.keys(o) as [T, ...T[]];

const SCHEMAS = {
  farms: z.object({ name: req(80, 'Nom', 2), region_id: optInt, commune: opt(80), area_ha: optNum('Superficie', 1e7) }),
  plots: z.object({ farm_id: id, name: req(80, 'Nom de la parcelle'), area_ha: optNum('Superficie', 1e7), soil: opt(60) }),
  crops: z.object({ plot_id: id, name: req(80, 'Culture', 2), variety: opt(80), sown_on: optDate, expected_harvest_on: optDate, status: z.enum(['planifiee', 'en_cours']) })
    .refine((c) => !c.sown_on || !c.expected_harvest_on || c.expected_harvest_on >= c.sown_on, 'La récolte prévue doit suivre le semis.'),
  crop_events: z.object({ crop_id: id, kind: z.enum(keys(CROP_EVENTS)), happened_on: reqDate('Date'), quantity: optNum('Quantité'), unit: opt(30), cost_xof: xofOpt('Coût'), notes: opt(1000) })
    .refine((e) => e.kind !== 'recolte' || (e.quantity !== null && e.unit), 'Indiquez la quantité récoltée et son unité.'),
  animals: z.object({ farm_id: id, tag: req(40, 'Identifiant'), name: opt(60), species: z.enum(keys(SPECIES)), breed: opt(60),
    sex: z.preprocess((v) => v || null, z.enum(['M', 'F']).nullable()), headcount: reqNum('Effectif', 1e6).refine((v) => v >= 1 && Number.isInteger(v), 'Effectif : 1 minimum.'), born_on: optDate, mother_id: optId }),
  animal_events: z.object({ animal_id: id, kind: z.enum(keys(ANIMAL_EVENTS)), happened_on: reqDate('Date'), value: optNum('Valeur'), unit: opt(30), amount_xof: xofOpt('Montant'), next_due_on: optDate, notes: opt(1000) })
    .refine((e) => e.kind !== 'pesee' || e.value !== null, 'Indiquez le poids.')
    .refine((e) => !['vente', 'mortalite', 'mise_bas'].includes(e.kind) || (e.value !== null && e.value >= 1 && Number.isInteger(e.value)), 'Indiquez le nombre de têtes.'),
  farm_transactions: z.object({ farm_id: id, kind: z.enum(['depense', 'recette']), label: req(120, 'Libellé', 2), amount_xof: xofReq('Montant'), happened_on: reqDate('Date') }),
} as const;
export type FarmTable = keyof typeof SCHEMAS;

export async function addRow(table: FarmTable, _: State, form: FormData): Promise<State> {
  const schema = SCHEMAS[table];
  if (!schema) return { error: 'Action non autorisée.' };
  const { data, error } = parse(schema as z.ZodType<Record<string, unknown>>, form);
  if (error) return error;
  // Le schéma Zod de la table garantit la forme ; owner_id vient de auth.uid() côté base
  const { error: e } = await (await db()).from(table).insert(data as never);
  if (e?.code === '23505') return { error: 'Cet identifiant est déjà utilisé pour un autre animal.' };
  if (e) return { error: explain(e) };
  revalidatePath('/exploitation', 'layout');
  return { ok: 'Enregistré.' };
}

export async function removeRow(table: FarmTable, rowId: string): Promise<State> {
  if (!SCHEMAS[table]) return { error: 'Action non autorisée.' };
  const { error } = await (await db()).from(table).delete().eq('id', rowId);
  if (error) return { error: explain(error) };
  revalidatePath('/exploitation', 'layout');
  return { ok: 'Supprimé.' };
}

export async function setCropStatus(_: State, form: FormData): Promise<State> {
  const { data, error } = parse(z.object({ id, status: z.enum(['planifiee', 'en_cours', 'recoltee', 'abandonnee']) }), form);
  if (error) return error;
  const { error: e } = await (await db()).from('crops').update({ status: data!.status }).eq('id', data!.id);
  if (e) return { error: explain(e) };
  revalidatePath('/exploitation', 'layout');
  return { ok: 'Statut mis à jour.' };
}
