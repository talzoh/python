import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { getMe } from '@/lib/supabase/server';
import { safeNext } from '@/lib/format';
import { signIn } from '@/actions/auth';
import { ActionForm, Notice } from '@/components/forms';
import { Field, Input } from '@/components/ui';

export const metadata: Metadata = { title: 'Se connecter' };
export default async function Page({ searchParams }: { searchParams: Promise<{ suite?: string; erreur?: string }> }) {
  const { suite, erreur } = await searchParams;
  if (await getMe()) redirect(safeNext(suite));
  return (
    <div className="panel mx-auto mt-4 max-w-md space-y-5">
      <h1 className="text-3xl font-bold">Se connecter</h1>
      {erreur && <Notice state={{ error: 'Ce lien a expiré ou a déjà servi. Connectez-vous, ou demandez un nouveau lien.' }} />}
      <ActionForm action={signIn} submit="Se connecter" button="btn-primary w-full">
        <input type="hidden" name="suite" value={safeNext(suite)} />
        <Field label="Adresse e-mail"><Input name="email" type="email" autoComplete="email" required /></Field>
        <Field label="Mot de passe"><Input name="password" type="password" autoComplete="current-password" required /></Field>
      </ActionForm>
      <p className="flex flex-wrap justify-between gap-2"><Link className="font-semibold text-foret-2 underline" href="/inscription">Créer un compte</Link><Link className="text-foret-2 underline" href="/mot-de-passe-oublie">Mot de passe oublié</Link></p>
    </div>
  );
}
