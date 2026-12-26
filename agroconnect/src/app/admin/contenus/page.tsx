import Link from 'next/link';
import { db, requireStaff } from '@/lib/supabase/server';
import { ago, searchWords } from '@/lib/format';
import { setHidden } from '@/actions/admin';
import { ActionForm } from '@/components/forms';
import { Empty } from '@/components/ui';
type Row = { id: string; text: string; hidden_at: string | null; created_at: string; author: { id: string; first_name: string; last_name: string } };
export default async function Page({ searchParams }: { searchParams: Promise<{ type?: string; q?: string; masques?: string }> }) {
  await requireStaff();
  const { type, q = '', masques } = await searchParams, listing = type === 'annonces', sb = await db();
  let r = listing ? sb.from('listings').select('id,text:title,hidden_at,created_at,author:profiles!seller_id(id,first_name,last_name)') : sb.from('posts').select('id,text:body,hidden_at,created_at,author:profiles!author_id(id,first_name,last_name)');
  for (const w of searchWords(q)) r = r.like('search_text', w);
  if (masques) r = r.not('hidden_at', 'is', null);
  const { data } = await r.order('created_at', { ascending: false }).limit(60);
  const rows = (data ?? []) as unknown as Row[];
  return <>
    <form className="flex flex-wrap items-center gap-2 px-3 sm:px-0"><select name="type" defaultValue={listing ? 'annonces' : 'publications'} aria-label="Type" className="input !w-auto"><option value="publications">Publications</option><option value="annonces">Annonces</option></select><input type="search" name="q" defaultValue={q} className="input min-w-0 flex-1" aria-label="Mot recherché" placeholder="Mot recherché" /><label className="flex min-h-11 items-center gap-2"><input type="checkbox" name="masques" value="1" defaultChecked={!!masques} className="size-5 accent-pousse" />Masqués</label><button className="btn-primary">Afficher</button></form>
    {!rows.length ? <Empty>Aucun contenu dans cette liste.</Empty> : <ul className="panel divide-y divide-trait !py-1">{rows.map((p) => <li key={p.id} className="flex items-center gap-3 py-3"><div className="min-w-0 flex-1"><Link className="line-clamp-2 break-words font-medium hover:underline" href={(listing ? '/marketplace/' : '/p/') + p.id}>{p.text || 'Publication sans texte'}</Link><p className="text-sm text-gris">{p.author.first_name} {p.author.last_name}, {ago(p.created_at)}{p.hidden_at && <strong className="ml-2 text-rouille">Masqué</strong>}</p></div>
      <ActionForm action={setHidden} submit={p.hidden_at ? 'Rétablir' : 'Masquer'} button={p.hidden_at ? 'btn-soft' : 'btn-danger'} className="space-y-2"><input type="hidden" name="id" value={p.id} /><input type="hidden" name="type" value={listing ? 'listing' : 'post'} /><input type="hidden" name="value" value={String(!p.hidden_at)} /></ActionForm></li>)}</ul>}
  </>;
}
