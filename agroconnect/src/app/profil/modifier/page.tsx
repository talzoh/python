import type { Metadata } from 'next';
import { db, getRegions, requireMe } from '@/lib/supabase/server';
import { ACCOUNT_TYPES, VISIBILITY } from '@/lib/labels';
import { updateProfile } from '@/actions/account';
import { ActionForm, RegionFields } from '@/components/forms';
import { AvatarPicker } from '@/components/uploads';
import { Field, Input, PageTitle, Select, Textarea } from '@/components/ui';

export const metadata: Metadata = { title: 'Modifier mon profil' };
export default async function Page() {
  const me = await requireMe('/profil/modifier');
  const [regions, { data: c }] = await Promise.all([getRegions(), (await db()).from('profile_contacts').select('*').eq('user_id', me.id).maybeSingle()]);
  return (
    <div className="space-y-3">
      <PageTitle back={`/profil/${me.id}`}>Modifier mon profil</PageTitle>
      <div className="panel"><AvatarPicker me={{ first_name: me.first_name, last_name: me.last_name, avatar_path: me.avatar_path }} /></div>
      <div className="panel"><ActionForm action={updateProfile} submit="Enregistrer" className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Prénom"><Input name="first_name" required maxLength={60} defaultValue={me.first_name} /></Field><Field label="Nom"><Input name="last_name" required maxLength={60} defaultValue={me.last_name} /></Field></div>
        <Field label="Profil"><Select name="account_type" defaultValue={me.account_type} options={ACCOUNT_TYPES} /></Field>
        <Field label="Type d’activité" hint="Exemple : maraîcher, oignon et tomate"><Input name="activity" maxLength={120} defaultValue={me.activity ?? ''} /></Field>
        <Field label="Présentation de l’exploitation"><Textarea name="bio" maxLength={1500} rows={5} defaultValue={me.bio ?? ''} /></Field>
        <Field label="Produits proposés" hint="Séparez par des virgules : mil, arachide, moutons"><Input name="products" defaultValue={me.products.join(', ')} /></Field>
        <RegionFields regions={regions} region={me.region_id} department={me.department_id} commune={me.commune} />
        <h2 className="pt-2 text-xl font-bold">Coordonnées</h2>
        <div className="grid gap-4 sm:grid-cols-2"><Field label="Téléphone"><Input name="phone" type="tel" defaultValue={c?.phone ?? ''} /></Field><Field label="WhatsApp"><Input name="whatsapp" type="tel" defaultValue={c?.whatsapp ?? ''} /></Field></div>
        <Field label="E-mail de contact"><Input name="contact_email" type="email" defaultValue={c?.contact_email ?? ''} /></Field>
        <Field label="Qui peut voir mes coordonnées ?" hint="Les visiteurs sans compte ne les voient jamais."><Select name="visibility" defaultValue={c?.visibility ?? 'private'} options={VISIBILITY} /></Field>
      </ActionForm></div>
    </div>
  );
}
