import Link from 'next/link';
import { db, requireStaff } from '@/lib/supabase/server';
import { ago } from '@/lib/format';
import { REPORT_REASONS } from '@/lib/labels';
import type { Enums } from '@/lib/database.types';
import { resolveReport, setHidden, setSuspended } from '@/actions/admin';
import { ActionForm } from '@/components/forms';
import { Empty } from '@/components/ui';
const TARGET: Record<Enums<'report_target'>, string> = { post: 'Publication', comment: 'Commentaire', listing: 'Annonce', profile: 'Profil', message: 'Message privé' };
const LINK: Partial<Record<Enums<'report_target'>, string>> = { post: '/p/', comment: '/p/', listing: '/marketplace/', profile: '/profil/' };
export default async function Page({ searchParams }: { searchParams: Promise<{ statut?: string }> }) {
  await requireStaff();
  const { statut } = await searchParams;
  const status = statut === 'traite' || statut === 'rejete' ? statut : 'ouvert';
  const { data } = await (await db()).rpc('admin_reports', { p_status: status });
  return <>
    <nav aria-label="Statut" className="flex gap-2 px-3 sm:px-0">{[['ouvert', 'À traiter'], ['traite', 'Traités'], ['rejete', 'Rejetés']].map(([k, l]) => <Link key={k} href={`?statut=${k}`} className={`chip ${status === k ? 'chip-on' : ''}`}>{l}</Link>)}</nav>
    {!data?.length && <Empty>Aucun signalement dans cette liste.</Empty>}
    {data?.map((r) => (
      <article key={r.id} className="panel space-y-3">
        <p className="flex flex-wrap items-center gap-2"><span className="tag bg-terre-2 text-rouille">{REPORT_REASONS[r.reason]}</span><span className="tag bg-fond text-gris">{TARGET[r.target_type]}</span>{r.total > 1 && <strong>{r.total} signalements</strong>}<span className="text-sm text-gris">{ago(r.created_at)}, par {r.reporter}</span></p>
        <blockquote className="border-l-4 border-trait pl-3 break-words">{r.excerpt || 'Contenu sans texte ou déjà supprimé.'}</blockquote>
        {r.details && <p>Précision : {r.details}</p>}
        <p className="text-sm">{r.owner && <>Auteur : <Link className="font-semibold underline" href={`/profil/${r.owner_id}`}>{r.owner}</Link></>}{r.link_id && LINK[r.target_type] && <> <Link className="ml-3 font-semibold underline" href={LINK[r.target_type]! + r.link_id}>Voir le contenu</Link></>}{r.is_hidden && <strong className="ml-3 text-rouille">Déjà retiré</strong>}</p>
        {status === 'ouvert' && <div className="flex flex-wrap items-start gap-2">
          {r.target_type !== 'profile' && !r.is_hidden && r.owner_id && <ActionForm action={setHidden} submit={r.target_type === 'message' ? 'Supprimer le message' : 'Masquer le contenu'} button="btn-danger" className="space-y-2"><input type="hidden" name="id" value={r.target_id} /><input type="hidden" name="type" value={r.target_type} /><input type="hidden" name="value" value="true" /></ActionForm>}
          {r.owner_id && <details><summary className="btn-danger">Suspendre l’auteur</summary><ActionForm action={setSuspended} submit="Confirmer la suspension" button="btn-danger" className="mt-2 space-y-2"><input type="hidden" name="id" value={r.owner_id} /><input type="hidden" name="value" value="true" /><input name="reason" className="input" maxLength={300} required aria-label="Motif communiqué au membre" placeholder="Motif communiqué au membre" /></ActionForm></details>}
          {([['traite', 'Clore : traité', 'btn-primary'], ['rejete', 'Rejeter le signalement', 'btn-line']] as const).map(([v, l, b]) => <ActionForm key={v} action={resolveReport} submit={l} button={b} className="space-y-2"><input type="hidden" name="id" value={r.id} /><input type="hidden" name="status" value={v} /></ActionForm>)}
        </div>}
      </article>
    ))}
  </>;
}
