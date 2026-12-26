'use server';
import { redirect } from 'next/navigation';
import { z } from 'zod';
import { db } from '@/lib/supabase/server';
import { ACCOUNT_TYPES } from '@/lib/labels';
import { safeNext } from '@/lib/format';
import { check, email, opt, optInt, parse, password, phone, req, reqInt } from '@/lib/validate';
import type { State } from '@/lib/errors';

function authError(e: { code?: string; message: string }): State {
  const m: Record<string, string> = {
    invalid_credentials: 'E-mail ou mot de passe incorrect.',
    email_not_confirmed: 'Confirmez d’abord votre adresse avec le lien reçu par e-mail.',
    over_request_rate_limit: 'Trop de tentatives. Patientez quelques minutes.',
    over_email_send_rate_limit: 'Trop d’e-mails envoyés. Patientez quelques minutes.',
    user_already_exists: 'Un compte existe déjà avec cette adresse. Connectez-vous.',
    same_password: 'Choisissez un mot de passe différent de l’ancien.',
    weak_password: 'Mot de passe trop faible : 8 caractères avec lettres et chiffres.',
  };
  if (!e.code || !m[e.code]) console.error('Auth', e.code, e.message);
  return { error: (e.code && m[e.code]) || 'Service momentanément indisponible. Réessayez.' };
}

const SignUp = z.object({
  first_name: req(60, 'Prénom'), last_name: req(60, 'Nom'), email, password, phone,
  account_type: z.enum(Object.keys(ACCOUNT_TYPES) as [keyof typeof ACCOUNT_TYPES], { error: 'Choisissez votre profil.' }),
  region_id: reqInt('Région'), department_id: optInt, commune: opt(80, 'Commune'),
  terms: check.refine((v) => v, 'Acceptez les règles de la communauté pour continuer.'),
});

export async function signUp(_: State, form: FormData): Promise<State> {
  const { data, error } = parse(SignUp, form);
  if (error) return error;
  const { email, password, terms: _terms, ...profile } = data!;
  const sb = await db();
  const res = await sb.auth.signUp({ email, password, options: { data: profile } });
  if (res.error) return authError(res.error);
  // Même réponse si l'adresse existe déjà : on ne révèle pas qui est inscrit
  if (!res.data.session) return { ok: `Un lien de confirmation a été envoyé à ${email}. Ouvrez-le pour activer votre compte.` };
  redirect('/');
}

export async function signIn(_: State, form: FormData): Promise<State> {
  const { data, error } = parse(z.object({ email, password: z.string().min(1, 'Mot de passe à renseigner.') }), form);
  if (error) return error;
  const res = await (await db()).auth.signInWithPassword(data!);
  if (res.error) return authError(res.error);
  redirect(safeNext(form.get('suite')));
}

export async function signOut() {
  await (await db()).auth.signOut({ scope: 'local' });
  redirect('/connexion');
}

export async function forgotPassword(_: State, form: FormData): Promise<State> {
  const { data, error } = parse(z.object({ email }), form);
  if (error) return error;
  const res = await (await db()).auth.resetPasswordForEmail(data!.email);
  if (res.error) return authError(res.error);
  return { ok: 'Si un compte existe avec cette adresse, un lien de réinitialisation vient d’être envoyé.' };
}

export async function changePassword(_: State, form: FormData): Promise<State> {
  const { data, error } = parse(z.object({ password }), form);
  if (error) return error;
  const sb = await db();
  const res = await sb.auth.updateUser({ password: data!.password });
  if (res.error) return authError(res.error);
  await sb.auth.signOut({ scope: 'others' });
  return { ok: 'Mot de passe modifié. Vos autres appareils ont été déconnectés.' };
}
