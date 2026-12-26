import type { Metadata } from 'next';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { db, requireMe } from '@/lib/supabase/server';
import { getLang } from '@/lib/i18n.server';
import { date } from '@/lib/format';
import { deleteAccount, requestVerification, updateDisplay, updatePreferences } from '@/actions/account';
import { changePassword } from '@/actions/auth';
import { ActionForm } from '@/components/forms';
import { DocumentPicker } from '@/components/uploads';
import { Check, Field, Input, PageTitle, Select, Textarea } from '@/components/ui';

export const metadata: Metadata = { title: 'Paramètres' };
const PREFS = { follow: 'Nouveaux abonnés', like: 'J’aime', comment: 'Commentaires', reply: 'Réponses à mes commentaires', answer: 'Réponses à mes questions', message: 'Messages privés', group: 'Activité des groupes', listing: 'Nouvelles annonces des membres suivis', order: 'Commandes' } as const;

export default async function Page({ searchParams }: { searchParams: Promise<{ motdepasse?: string }> }) {
  const me = await requireMe('/parametres');
  const [{ motdepasse }, sb, lang, jar] = await Promise.all([searchParams, db(), getLang(), cookies()]);
  const [{ data: prefs }, { data: req }] = await Promise.all([
    sb.from('notification_preferences').select('*').eq('user_id', me.id).maybeSingle(),
    sb.from('verification_requests').select('status,created_at').eq('user_id', me.id).order('created_at', { ascending: false }).limit(1).maybeSingle()]);
  const h = 'mb-3 text-xl font-bold';
  return (
    <div className="space-y-3">
      <PageTitle back="/menu">Paramètres</PageTitle>
      {motdepasse && <p className="panel !bg-mais-2 font-medium">Choisissez votre nouveau mot de passe ci-dessous.</p>}
      <section className="panel"><h2 className={h}>Affichage et données</h2><ActionForm action={updateDisplay} submit="Enregistrer l’affichage">
        <Field label="Langue / Làkk" hint="Traduction wolof en cours : les textes non traduits restent en français."><Select name="langue" defaultValue={lang} options={{ fr: 'Français', wo: 'Wolof' }} /></Field>
        <Field label="Thème"><Select name="theme" defaultValue={jar.get('theme')?.value ?? 'auto'} options={{ auto: 'Comme le téléphone', clair: 'Clair', sombre: 'Sombre' }} /></Field>
        <Check name="eco" defaultChecked={jar.get('eco')?.value === '1'} label="Économie de données" hint="Photos en basse définition, suite du fil chargée à la demande." />
      </ActionForm></section>
      <section className="panel" id="notifications"><h2 className={h}>Notifications et présence</h2><ActionForm action={updatePreferences} submit="Enregistrer mes préférences">
        <div className="grid sm:grid-cols-2">{(Object.entries(PREFS) as [keyof typeof PREFS, string][]).map(([k, l]) => <Check key={k} name={k} label={l} defaultChecked={prefs?.[k] ?? true} />)}</div>
        <p className="text-sm text-gris">Les alertes importantes (sécurité, modération) sont toujours envoyées.</p>
        <Check name="show_online" defaultChecked={me.show_online} label="Montrer quand je suis en ligne" hint="Visible par les personnes avec qui vous avez une conversation." />
      </ActionForm></section>
      <section className="panel"><h2 className={h}>Confidentialité</h2><p className="mb-3 text-gris">Choisissez qui voit votre téléphone, WhatsApp et e-mail.</p><Link href="/profil/modifier" className="btn-line">Régler mes coordonnées</Link></section>
      <section className="panel" id="verification"><h2 className={h}>Compte vérifié</h2>
        {me.verified_at ? <p>Votre compte est vérifié depuis le {date(me.verified_at)}.</p> : req?.status === 'en_attente' ? <p>Demande envoyée le {date(req.created_at)}, en cours d’examen.</p> : <>
          <p className="mb-4 text-gris">Le badge rassure les acheteurs. {req?.status === 'refusee' && 'Votre précédente demande n’a pas été acceptée.'} Votre document n’est visible que par l’équipe de vérification et il est supprimé après l’examen.</p>
          <ActionForm action={requestVerification} submit="Demander la vérification"><Field label="Présentez votre activité"><Textarea name="message" required minLength={10} maxLength={1000} placeholder="Exploitation, coopérative, numéro NINEA si vous en avez un…" /></Field><DocumentPicker /></ActionForm></>}
      </section>
      <section className="panel" id="mot-de-passe"><h2 className={h}>Mot de passe</h2><ActionForm action={changePassword} submit="Changer le mot de passe" resetOnOk><Field label="Nouveau mot de passe" hint="8 caractères minimum, avec des lettres et des chiffres."><Input name="password" type="password" autoComplete="new-password" minLength={8} required /></Field></ActionForm></section>
      <section className="panel"><h2 className={h}>Supprimer mon compte</h2><p className="mb-4 text-gris">Vos publications, annonces, commandes, messages et votre carnet d’exploitation seront effacés définitivement.</p>
        <ActionForm action={deleteAccount} submit="Supprimer définitivement" button="btn-danger"><Field label="Tapez SUPPRIMER pour confirmer"><Input name="confirm" autoComplete="off" required /></Field></ActionForm></section>
    </div>
  );
}
