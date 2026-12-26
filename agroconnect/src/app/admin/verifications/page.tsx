import { db, requireStaff } from '@/lib/supabase/server';
import { ago } from '@/lib/format';
import { ACCOUNT_TYPES } from '@/lib/labels';
import { PERSON, type Person } from '@/lib/queries';
import { setVerified } from '@/actions/admin';
import { ActionForm } from '@/components/forms';
import { Avatar, Empty, Name } from '@/components/ui';
export default async function Page() {
  await requireStaff();
  const sb = await db();
  const { data } = await sb.from('verification_requests').select(`id,message,document_path,created_at,user:profiles!user_id(${PERSON})`).eq('status', 'en_attente').order('created_at').limit(50);
  const list = (data ?? []) as unknown as { id: number; message: string; document_path: string | null; created_at: string; user: Person }[];
  const paths = list.flatMap((r) => (r.document_path ? [r.document_path] : []));
  const { data: urls } = paths.length ? await sb.storage.from('verification').createSignedUrls(paths, 900) : { data: [] };
  if (!list.length) return <Empty>Aucune demande en attente.</Empty>;
  return list.map((r) => {
    const url = urls?.find((u) => u.path === r.document_path)?.signedUrl;
    return <article key={r.id} className="panel space-y-3"><div className="flex items-center gap-3"><Avatar p={r.user} /><div><Name p={r.user} /><p className="text-sm text-gris">{ACCOUNT_TYPES[r.user.account_type]}{r.user.region && `, ${r.user.region.name}`}, demande {ago(r.created_at)}</p></div></div>
      <p className="whitespace-pre-wrap">{r.message}</p>{url ? <a href={url} target="_blank" rel="noreferrer" className="btn-line">Ouvrir le document</a> : <p className="text-gris">Aucun document joint.</p>}
      <div className="flex gap-2">{([['true', 'Vérifier le compte', 'btn-primary'], ['false', 'Refuser', 'btn-danger']] as const).map(([v, l, b]) => <ActionForm key={v} action={setVerified} submit={l} button={b} className="space-y-2"><input type="hidden" name="id" value={r.user.id} /><input type="hidden" name="value" value={v} /></ActionForm>)}</div></article>;
  });
}
