import type { Metadata } from 'next';
import Link from 'next/link';
import { db, requireMe } from '@/lib/supabase/server';
import { ago, fullName, qty, xof } from '@/lib/format';
import { InboxRefresh } from '@/components/inbox-refresh';
import { Empty, OrderTag, PageTitle, Tabs } from '@/components/ui';

export const metadata: Metadata = { title: 'Mes commandes' };
const PAGE = 30;
export default async function Page({ searchParams }: { searchParams: Promise<{ vue?: string; page?: string }> }) {
  const me = await requireMe('/marketplace/commandes');
  const { vue, page } = await searchParams;
  const sales = vue === 'ventes', n = Math.min(1000, Math.max(1, Math.trunc(Number(page)) || 1)), sb = await db();
  const [{ data, error }, { count }] = await Promise.all([
    sb.from('orders').select('id,title,unit,quantity,total_xof,status,created_at,buyer:profiles!buyer_id(first_name,last_name),seller:profiles!seller_id(first_name,last_name)')
      .eq(sales ? 'seller_id' : 'buyer_id', me.id).order('created_at', { ascending: false }).range((n - 1) * PAGE, n * PAGE),
    sb.from('orders').select('id', { count: 'exact', head: true }).eq('seller_id', me.id).eq('status', 'en_attente')]);
  if (error) throw error;
  const href = (p: number) => `/marketplace/commandes?vue=${sales ? 'ventes' : 'achats'}&page=${p}`;
  return <div className="space-y-3">
    <InboxRefresh />
    <PageTitle back="/marketplace">Mes commandes</PageTitle>
    <Tabs label="Commandes" current={sales ? 'ventes' : 'achats'} items={[{ key: 'achats', href: '/marketplace/commandes', label: 'Mes achats' }, { key: 'ventes', href: '/marketplace/commandes?vue=ventes', label: 'Mes ventes', badge: count ?? 0 }]} />
    {data.length === 0 ? (sales
      ? <Empty action={<Link href="/marketplace/nouvelle" className="btn-primary">Publier une annonce</Link>}>Aucune commande reçue. Une annonce avec photo et stock à jour attire plus d’acheteurs.</Empty>
      : <Empty action={<Link href="/marketplace" className="btn-primary">Voir le marché</Link>}>Vous n’avez encore rien commandé.</Empty>) : (
      <ul className="panel divide-y divide-trait !px-0 !py-0">{data.slice(0, PAGE).map((o) => {
        const other = sales ? o.buyer : o.seller;
        return <li key={o.id}><Link href={`/marketplace/commandes/${o.id}`} className="flex items-start justify-between gap-3 px-4 py-3 hover:bg-fond">
          <span className="min-w-0"><span className="block break-words font-semibold">{o.title}</span><span className="block text-sm text-gris">{qty(o.quantity, o.unit)}, {other ? fullName(other) : 'membre'}, {ago(o.created_at)}</span></span>
          <span className="shrink-0 text-right"><span className="block font-semibold">{xof(o.total_xof)}</span><OrderTag status={o.status} /></span>
        </Link></li>;
      })}</ul>)}
    {(n > 1 || data.length > PAGE) && <nav aria-label="Pages" className="flex justify-between px-4 sm:px-0">{n > 1 ? <Link className="btn-line" href={href(n - 1)}>Plus récentes</Link> : <span />}{data.length > PAGE && <Link className="btn-line" href={href(n + 1)}>Plus anciennes</Link>}</nav>}
  </div>;
}
