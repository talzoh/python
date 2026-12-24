import { redirect } from 'next/navigation';
import { db, requireStaff } from '@/lib/supabase/server';
import { saveCategory } from '@/actions/admin';
import { ActionForm } from '@/components/forms';
import { Check, Input } from '@/components/ui';
export default async function Page() {
  if ((await requireStaff()).role !== 'admin') redirect('/admin');
  const { data } = await (await db()).from('categories').select('*').order('position');
  const fields = 'grid items-start gap-2 sm:grid-cols-[1fr_1fr_5rem_7rem_auto]';
  return (['social', 'market'] as const).map((scope) => <section key={scope} className="panel"><h2 className="mb-3 text-lg font-bold">{scope === 'social' ? 'Thèmes de la communauté' : 'Catégories du marché'}</h2><ul className="divide-y divide-trait">
    {[...(data ?? []).filter((c) => c.scope === scope), null].map((c) => <li key={c?.id ?? 'new'} className="py-3">{!c && <h3 className="mb-2 font-bold">Nouvelle catégorie</h3>}<ActionForm action={saveCategory} submit={c ? 'Enregistrer' : 'Ajouter'} button="btn-soft" className={fields} resetOnOk={!c}><input type="hidden" name="id" value={c?.id ?? ''} /><input type="hidden" name="scope" value={scope} /><Input name="name_fr" required minLength={2} maxLength={60} defaultValue={c?.name_fr} aria-label="Nom français" placeholder="Nom français" /><Input name="name_wo" maxLength={60} defaultValue={c?.name_wo ?? ''} aria-label="Nom wolof" placeholder="Nom wolof" /><Input name="position" type="number" min={0} max={999} defaultValue={c?.position ?? 50} aria-label="Ordre" /><Check name="is_active" label="Visible" defaultChecked={c?.is_active ?? true} /></ActionForm></li>)}</ul></section>);
}
