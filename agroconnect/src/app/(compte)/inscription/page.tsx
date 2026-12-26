import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { confirmsEmail, getMe, getRegions } from '@/lib/supabase/server';
import { ACCOUNT_TYPES } from '@/lib/labels';
import { signUp } from '@/actions/auth';
import { ActionForm, RegionFields } from '@/components/forms';
import { Check, Field, Input, Select } from '@/components/ui';

export const metadata: Metadata = { title: 'Créer un compte' };
export default async function Page() {
  if (await getMe()) redirect('/');
  const [regions, confirms] = await Promise.all([getRegions(), confirmsEmail()]);
  return (
    <div className="panel mt-4 space-y-5">
      <div><h1 className="text-3xl font-bold">Créer un compte</h1><p className="mt-1 text-gris">Gratuit. Votre numéro reste privé tant que vous ne décidez pas de l’afficher.</p></div>
      <ActionForm action={signUp} submit="Créer mon compte" button="btn-primary w-full">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Prénom"><Input name="first_name" autoComplete="given-name" maxLength={60} required /></Field>
          <Field label="Nom"><Input name="last_name" autoComplete="family-name" maxLength={60} required /></Field>
        </div>
        <Field label="Vous êtes"><Select name="account_type" required placeholder="Choisir votre profil" defaultValue="" options={ACCOUNT_TYPES} /></Field>
        <RegionFields regions={regions} />
        <Field label="Téléphone (facultatif)" hint="Exemple : 77 123 45 67"><Input name="phone" type="tel" autoComplete="tel" /></Field>
        <Field label="Adresse e-mail" hint={confirms ? 'Nous y envoyons un lien de confirmation.' : 'Elle vous servira à vous connecter.'}><Input name="email" type="email" autoComplete="email" required /></Field>
        <Field label="Mot de passe" hint="8 caractères minimum, avec des lettres et des chiffres."><Input name="password" type="password" autoComplete="new-password" minLength={8} required /></Field>
        <Check name="terms" required label={<>J’accepte les <Link href="/regles" target="_blank" className="underline">règles de la communauté et l’usage de mes données</Link>.</>} />
      </ActionForm>
      <p>Déjà inscrit(e) ? <Link className="font-semibold text-vert-2 underline" href="/connexion">Se connecter</Link></p>
    </div>
  );
}
