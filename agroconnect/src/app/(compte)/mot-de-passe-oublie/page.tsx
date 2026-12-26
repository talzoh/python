import type { Metadata } from 'next';
import { forgotPassword } from '@/actions/auth';
import { ActionForm } from '@/components/forms';
import { Field, Input, PageTitle } from '@/components/ui';

export const metadata: Metadata = { title: 'Mot de passe oublié' };
export default function Page() {
  return <>
    <PageTitle back="/connexion">Mot de passe oublié</PageTitle>
    <div className="panel"><ActionForm action={forgotPassword} submit="Recevoir le lien">
      <Field label="Adresse e-mail de votre compte"><Input name="email" type="email" autoComplete="email" required /></Field>
    </ActionForm></div>
  </>;
}
