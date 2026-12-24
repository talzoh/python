import { redirect } from 'next/navigation';
import { db, requireStaff } from '@/lib/supabase/server';
import { date, time } from '@/lib/format';
import { Empty } from '@/components/ui';
export default async function Page() {
  if ((await requireStaff()).role !== 'admin') redirect('/admin');
  const { data } = await (await db()).from('audit_log').select('*,actor:profiles(first_name,last_name)').order('id', { ascending: false }).limit(200);
  if (!data?.length) return <Empty>Aucune action enregistrée.</Empty>;
  return <ul className="panel divide-y divide-trait !py-1">{data.map((l) => { const a = l.actor as unknown as { first_name: string; last_name: string } | null; return <li key={l.id} className="py-2"><strong className="font-semibold">{a ? `${a.first_name} ${a.last_name}` : 'Ancien membre'}</strong> : {l.action.replaceAll('_', ' ')} <span className="break-all text-sm text-gris">{l.target_type} {l.target_id}, {date(l.created_at)} à {time(l.created_at)}{Object.values((l.details ?? {}) as Record<string, unknown>).filter(Boolean).map((v) => `, ${String(v)}`)}</span></li>; })}</ul>;
}
