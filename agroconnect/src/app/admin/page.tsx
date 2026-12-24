import { db, requireStaff } from '@/lib/supabase/server';
import { num } from '@/lib/format';
import { ACCOUNT_TYPES } from '@/lib/labels';
import type { Enums } from '@/lib/database.types';
type Stats = Record<'membres' | 'membres_7j' | 'actifs_7j' | 'suspendus' | 'publications' | 'publications_7j' | 'annonces_actives' | 'messages_7j', number> & { par_type: { type: Enums<'account_type'>; total: number }[]; par_region: { region: string; total: number }[] };
export default async function Page() {
  await requireStaff();
  const { data } = await (await db()).rpc('admin_stats');
  const s = data as unknown as Stats;
  const bars = (title: string, rows: [string, number][]) => { const max = Math.max(1, ...rows.map((r) => r[1])); return <section className="panel"><h2 className="mb-3 text-lg font-bold">{title}</h2><ul className="space-y-2">{rows.map(([l, n]) => <li key={l} className="text-sm"><span>{l}</span><span className="flex items-center gap-2"><span className="h-3.5 rounded-r-[4px] bg-foret-2" style={{ width: `${(n / max) * 85}%` }} /><strong className="tabular-nums">{num(n)}</strong></span></li>)}</ul></section>; };
  return <>
    <dl className="panel grid grid-cols-2 gap-x-4 gap-y-5 sm:grid-cols-4">{([['Membres', s.membres, `${num(s.membres_7j)} nouveaux sur 7 jours`], ['Actifs sur 7 jours', s.actifs_7j, `${num(s.suspendus)} suspendus`], ['Publications', s.publications, `${num(s.publications_7j)} sur 7 jours`], ['Annonces en ligne', s.annonces_actives, `${num(s.messages_7j)} messages sur 7 jours`]] as const).map(([l, n, d]) => <div key={l}><dt className="text-gris">{l}</dt><dd className="font-display text-3xl font-extrabold text-foret">{num(n)}</dd><dd className="text-sm text-gris">{d}</dd></div>)}</dl>
    <div className="grid items-start gap-3 lg:grid-cols-2">{bars('Membres par profil', s.par_type.map((x) => [ACCOUNT_TYPES[x.type], x.total]))}{bars('Membres par région', s.par_region.map((x) => [x.region, x.total]))}</div>
  </>;
}
