import { z } from 'zod';
import type { State } from './errors';

const blank = (v: unknown) => (typeof v === 'string' && v.trim() === '' ? null : v);
export const text = (max: number, label = 'Ce champ') => z.string().trim().max(max, `${label} : ${max} caractères maximum.`);
export const req = (max: number, label: string, min = 1) => text(max, label).min(min, min > 1 ? `${label} : ${min} caractères minimum.` : `${label} : à renseigner.`);
export const opt = (max: number, label?: string) => z.preprocess((v) => blank(v ?? null), text(max, label).nullable());
const n = (label: string) => z.preprocess((v) => (typeof v === 'string' ? blank(v.replace(/[\s\u202f\u00a0]/g, '').replace(',', '.')) : v ?? null),
  z.coerce.number({ error: `${label} : nombre invalide.` }).nullable());
export const optNum = (label: string, max = 1e9) => n(label).refine((v) => v === null || (v >= 0 && v <= max), `${label} : valeur invalide.`);
export const reqNum = (label: string, max = 1e9) => optNum(label, max).refine((v) => v !== null, `${label} : à renseigner.`).transform((v) => v as number);
export const xofOpt = (label: string) => optNum(label, 1e10).refine((v) => v === null || Number.isInteger(v), `${label} : montant entier en FCFA.`);
export const xofReq = (label: string) => xofOpt(label).refine((v) => v !== null && v >= 1, `${label} : à renseigner.`).transform((v) => v as number);
export const id = z.uuid('Élément introuvable.');
export const optId = z.preprocess((v) => blank(v ?? null), z.uuid().nullable());
export const optInt = z.preprocess((v) => blank(v ?? null), z.coerce.number().int().positive().nullable());
export const reqInt = (label: string) => optInt.refine((v) => v !== null, `${label} : à choisir.`).transform((v) => v as number);
export const optDate = z.preprocess((v) => blank(v ?? null), z.iso.date('Date invalide.').nullable());
export const reqDate = (label: string) => optDate.refine((v) => v !== null, `${label} : à renseigner.`).transform((v) => v as string);
export const check = z.preprocess((v) => v === 'on' || v === 'true' || v === true, z.boolean());

/** Numéro sénégalais (77 123 45 67) ou international (+223…) → format E.164 */
export const phone = z.preprocess((v) => {
  if (typeof v !== 'string' || !v.trim()) return null;
  let p = v.replace(/[\s.\-()]/g, '').replace(/^00/, '+');
  if (/^(7|3)\d{8}$/.test(p)) p = `+221${p}`;
  if (/^221\d{9}$/.test(p)) p = `+${p}`;
  return p;
}, z.string().regex(/^\+[0-9]{8,15}$/, 'Numéro de téléphone invalide. Exemple : 77 123 45 67.').nullable());

export const password = z.string().min(8, 'Mot de passe : 8 caractères minimum.').max(72, 'Mot de passe trop long.')
  .regex(/[a-zA-Z]/, 'Le mot de passe doit contenir une lettre.').regex(/[0-9]/, 'Le mot de passe doit contenir un chiffre.');
export const email = z.string().trim().toLowerCase().pipe(z.email('Adresse e-mail invalide.'));

const path = z.string().regex(/^[0-9a-f-]{36}\/[\w-]{36}(-s)?\.(webp|mp4|webm)$/);
export const media = (max: number) => z.preprocess((v) => { try { return JSON.parse(String(v || '[]')); } catch { return null; } }, z.array(z.object({
  kind: z.enum(['image', 'video']), path, thumb_path: path.nullable(),
  width: z.number().int().positive().max(10000).nullable(), height: z.number().int().positive().max(10000).nullable(),
  size_bytes: z.number().int().nonnegative().nullable(),
}), { error: 'Fichiers invalides.' }).max(max, `${max} fichiers maximum.`));

export function parse<T extends z.ZodType>(schema: T, form: FormData): { data: z.output<T>; error?: undefined } | { data?: undefined; error: State } {
  const r = schema.safeParse(Object.fromEntries(form));
  return r.success ? { data: r.data } : { error: { error: r.error.issues[0]?.message ?? 'Formulaire invalide.' } };
}
export const lines = (form: FormData, name: string) => form.getAll(name).map((v) => String(v).trim()).filter(Boolean);
