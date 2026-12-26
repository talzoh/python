import 'server-only';
import { cache } from 'react';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createServerClient } from '@supabase/ssr';
import type { Database } from '../database.types';

/** Client lié à la session de l'utilisateur : toutes les requêtes passent par la RLS. */
export async function db() {
  const jar = await cookies();
  return createServerClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => jar.set(name, value, options));
        } catch {
          // Composant serveur en lecture seule : proxy.ts se charge du rafraîchissement
        }
      },
    },
  });
}

const ME = 'id,first_name,last_name,account_type,region_id,department_id,commune,activity,bio,products,avatar_path,show_online,role,verified_at,suspended_at,posts_count,following_count';

/** Membre connecté, ou null. Mis en cache pour la durée du rendu. */
export const getMe = cache(async () => {
  const sb = await db();
  const { data: auth } = await sb.auth.getClaims();
  const id = auth?.claims.sub;
  if (!id) return null;
  const { data } = await sb.from('profiles').select(ME).eq('id', id).maybeSingle();
  return data;
});
export type Me = NonNullable<Awaited<ReturnType<typeof getMe>>>;

export async function requireMe(next?: string): Promise<Me> {
  const me = await getMe();
  if (!me) redirect('/connexion' + (next ? `?suite=${encodeURIComponent(next)}` : ''));
  return me;
}

export async function requireStaff() {
  const me = await requireMe('/admin');
  if (me.role === 'member' || me.suspended_at) redirect('/');
  return me;
}

/** Le projet Supabase demande-t-il de confirmer l'adresse e-mail ? (réglage public) */
export async function confirmsEmail() {
  try {
    const r = await fetch(`${process.env.NEXT_PUBLIC_SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! }, next: { revalidate: 300 }, signal: AbortSignal.timeout(3000) });
    return !(await r.json()).mailer_autoconfirm;
  } catch { return true; }
}

export const getRegions = cache(async () => {
  const { data } = await (await db()).from('regions').select('id,name,departments(id,name)').order('name').order('name', { referencedTable: 'departments' });
  return data ?? [];
});
export type Region = Awaited<ReturnType<typeof getRegions>>[number];

export const getCategories = cache(async (scope: 'social' | 'market') => {
  const { data } = await (await db()).from('categories').select('id,slug,name_fr,name_wo').eq('scope', scope).eq('is_active', true).order('position');
  return data ?? [];
});
export type Category = Awaited<ReturnType<typeof getCategories>>[number];
