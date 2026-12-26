import Link from 'next/link';
import { db, requireStaff } from '@/lib/supabase/server';
import { date, searchWords } from '@/lib/format';
import { ACCOUNT_TYPES } from '@/lib/labels';
import { setRole, setSuspended, setVerified } from '@/actions/admin';
import { ActionForm } from '@/components/forms';
import { Avatar, Empty, Name, Select } from '@/components/ui';
const SIZE = 30;
export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string; filtre?: string; page?: string }> }) {
  const me = await requireStaff();
  const { q = '', filtre, page } = await searchParams, n = Math.max(0, Number(page) || 0);
  let r = (await db()).from('profiles').select('id,first_name,last_name,avatar_path,verified_at,suspended_at,account_type,role,created_at', { count: 'exact' });
  for (const w of searchWords(q)) r = r.like('search_text', w);
  if (filtre === 'suspendus') r = r.not('suspended_at', 'is', null);
  if (filtre === 'equipe') r = r.neq('role', 'member');
  const { data, count } = await r.order('created_at', { ascending: false }).range(n * SIZE, (n + 1) * SIZE - 1);
  const link = (p: number) => `?${new URLSearchParams({ q, ...(filtre && { filtre }), page: String(p) })}`;
  return <>
    <form className="flex flex-wrap gap-2 px-3 sm:px-0"><input type="search" name="q" defaultValue={q} className="input min-w-0 flex-1" aria-label="Nom" placeholder="Nom, commune…" /><select name="filtre" defaultValue={filtre ?? ''} aria-label="Filtre" className="input !w-auto"><option value="">Tous</option><option value="suspendus">Suspendus</option><option value="equipe">Équipe</option></select><button className="btn-primary">Rechercher</button></form>
    {!data?.length ? <Empty>Aucun membre trouvé.</Empty> : <ul className="panel divide-y divide-trait !py-1">{data.map((u) => (
      <li key={u.id} className="py-3"><div className="flex items-center gap-3"><Avatar p={u} /><div className="min-w-0 flex-1"><Name p={u} />{u.suspended_at && <span className="tag ml-2 bg-terre-2 text-rouille">Suspendu</span>}{u.role !== 'member' && <span className="tag ml-2 bg-pousse-2 text-vert">{u.role === 'admin' ? 'Admin' : 'Modérateur'}</span>}<p className="text-sm text-gris">{ACCOUNT_TYPES[u.account_type]}, inscrit le {date(u.created_at)}</p></div></div>
        {u.id !== me.id && <details className="mt-2"><summary className="btn-line">Gérer</summary><div className="mt-3 flex flex-wrap items-start gap-3">
          <ActionForm action={setVerified} submit={u.verified_at ? 'Retirer la vérification' : 'Vérifier le compte'} button="btn-soft" className="space-y-2"><input type="hidden" name="id" value={u.id} /><input type="hidden" name="value" value={String(!u.verified_at)} /></ActionForm>
          {u.role !== 'admin' && <ActionForm action={setSuspended} submit={u.suspended_at ? 'Réactiver le compte' : 'Suspendre'} button="btn-danger" className="space-y-2"><input type="hidden" name="id" value={u.id} /><input type="hidden" name="value" value={String(!u.suspended_at)} />{!u.suspended_at && <input name="reason" required maxLength={300} className="input" aria-label="Motif communiqué au membre" placeholder="Motif communiqué au membre" />}</ActionForm>}
          {me.role === 'admin' && <ActionForm action={setRole} submit="Changer le rôle" button="btn-line" className="flex flex-wrap gap-2"><input type="hidden" name="id" value={u.id} /><Select name="role" aria-label="Rôle" className="!w-auto" defaultValue={u.role} options={{ member: 'Membre', moderator: 'Modérateur', admin: 'Admin' }} /></ActionForm>}
        </div></details>}</li>))}</ul>}
    <p className="flex items-center justify-between px-4 sm:px-0"><span>{count} membres</span><span className="flex gap-2">{n > 0 && <Link className="btn-line" href={link(n - 1)}>Précédents</Link>}{(count ?? 0) > (n + 1) * SIZE && <Link className="btn-line" href={link(n + 1)}>Suivants</Link>}</span></p>
  </>;
}
