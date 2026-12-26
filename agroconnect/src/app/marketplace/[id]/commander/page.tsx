import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { db, requireMe } from '@/lib/supabase/server';
import { isUuid, xof } from '@/lib/format';
import { Empty, PageTitle } from '@/components/ui';
import { OrderForm } from '@/components/order-form';

export const metadata: Metadata = { title: 'Commander' };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireMe(`/marketplace/${id}/commander`);
  if (!isUuid(id)) notFound();
  const sb = await db();
  const [{ data: l, error }, { data: contact }] = await Promise.all([
    sb.from('listings').select('id,title,price_xof,unit,quantity,status,hidden_at,negotiable,seller_id').eq('id', id).maybeSingle(),
    sb.from('profile_contacts').select('phone').eq('user_id', me.id).maybeSingle()]);
  if (error) throw error;
  if (!l) notFound();
  if (l.seller_id === me.id) redirect(`/marketplace/${id}`);
  const open = l.status === 'active' && !l.hidden_at && l.quantity > 0;
  return <div className="mx-auto max-w-2xl"><PageTitle back={`/marketplace/${id}`}>Commander</PageTitle>
    {open ? <div className="panel space-y-5">
      <div><p className="text-lg font-semibold">{l.title}</p><p className="text-gris">{xof(l.price_xof)} / {l.unit}{l.negotiable && '. Prix négociable : écrivez au vendeur avant de commander, il pourra ajuster l’annonce.'}</p></div>
      <OrderForm listing={l} phone={contact?.phone ?? null} />
    </div> : <Empty action={<Link href="/marketplace" className="btn-primary">Voir le marché</Link>}>Ce produit n’est plus disponible.</Empty>}
  </div>;
}
