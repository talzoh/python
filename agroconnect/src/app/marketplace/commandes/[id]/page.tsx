import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Phone } from 'lucide-react';
import { db, requireMe } from '@/lib/supabase/server';
import { PERSON, type Person } from '@/lib/queries';
import { date, isUuid, qty, time, xof } from '@/lib/format';
import { ACCOUNT_TYPES, DELIVERY } from '@/lib/labels';
import type { Tables } from '@/lib/database.types';
import { setOrderStatus } from '@/actions/orders';
import { startConversation } from '@/actions/messages';
import { ActionForm, ConfirmButton } from '@/components/forms';
import { InboxRefresh } from '@/components/inbox-refresh';
import { Avatar, Name, OrderTag, PageTitle } from '@/components/ui';

export const metadata: Metadata = { title: 'Commande' };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await requireMe(`/marketplace/commandes/${id}`);
  if (!isUuid(id)) notFound();
  const sb = await db();
  const { data, error } = await sb.from('orders').select(`*,buyer:profiles!buyer_id(${PERSON}),seller:profiles!seller_id(${PERSON})`).eq('id', id).maybeSingle();
  if (error) throw error;
  if (!data) notFound();
  const o = data as unknown as Tables<'orders'> & { buyer: Person | null; seller: Person | null };
  const sale = o.seller_id === me.id, other = sale ? o.buyer : o.seller, open = o.status === 'en_attente' || o.status === 'confirmee';
  const { data: sellerPhone } = !sale && open && o.listing_id ? await sb.rpc('listing_phone', { p_listing_id: o.listing_id }) : { data: null };
  const phone = open ? (sale ? o.buyer_phone : sellerPhone) : null;
  const next = {
    en_attente: sale ? 'Confirmez si vous pouvez fournir cette quantité : elle sera alors retirée de votre stock.' : 'Le vendeur doit encore confirmer. Ne payez rien pour le moment.',
    confirmee: sale ? 'Convenez du rendez-vous, puis marquez la commande comme remise une fois le produit donné et payé.' : 'Le vendeur vous réserve ce produit. Payez en espèces au moment de la remise, après l’avoir vérifié.',
    livree: sale ? 'Vente terminée.' : 'Commande terminée.',
    refusee: sale ? 'Vous avez refusé cette commande.' : 'Le vendeur ne peut pas honorer cette commande.',
    annulee: o.cancelled_by === me.id ? 'Vous avez annulé cette commande.' : `Commande annulée par ${sale ? 'l’acheteur' : 'le vendeur'}.`,
  }[o.status];
  const rows: [string, string | null][] = [['Quantité', qty(o.quantity, o.unit)], ['Prix', `${xof(o.price_xof)} / ${o.unit}`],
    ...(o.status === 'refusee' || o.status === 'annulee' ? [] : [['Remise', o.delivery === 'livraison' ? `Livraison : ${o.place}` : DELIVERY.retrait] as [string, string]]),
    ['Paiement', 'Espèces à la remise'], ['Précisions', o.note], ['Commandé le', `${date(o.created_at)} à ${time(o.created_at)}`]];
  return <div className="mx-auto max-w-2xl space-y-3">
    <InboxRefresh />
    <PageTitle back={`/marketplace/commandes${sale ? '?vue=ventes' : ''}`}>{sale ? 'Vente' : 'Achat'}</PageTitle>
    <section className="panel space-y-4">
      <div className="flex items-start justify-between gap-3"><h2 className="min-w-0 break-words text-xl font-bold">{o.listing_id ? <Link href={`/marketplace/${o.listing_id}`} className="underline">{o.title}</Link> : o.title}</h2><OrderTag status={o.status} /></div>
      <p className="font-display text-3xl font-extrabold text-vert">{xof(o.total_xof)}</p>
      <p className="rounded-lg bg-mais-2 p-3">{next}</p>
      <dl className="divide-y divide-trait">{rows.filter(([, v]) => v).map(([k, v]) => <div key={k} className="flex justify-between gap-4 py-2"><dt className="shrink-0 text-gris">{k}</dt><dd className="min-w-0 break-words text-right font-medium">{v}</dd></div>)}</dl>
      <div className="flex flex-wrap items-center gap-2 empty:hidden">
        {sale && o.status === 'en_attente' && <><ConfirmButton label="Confirmer la commande" confirm={`Réserver ${qty(o.quantity, o.unit)} ?`} yes="Oui, confirmer" className="btn-primary" action={setOrderStatus.bind(null, id, 'confirmee')} /><ConfirmButton label="Refuser" confirm="Refuser la commande ?" action={setOrderStatus.bind(null, id, 'refusee')} /></>}
        {sale && o.status === 'confirmee' && <ConfirmButton label="Marquer comme remise" confirm="Produit remis et payé ?" yes="Oui, terminé" className="btn-primary" action={setOrderStatus.bind(null, id, 'livree')} />}
        {(o.status === 'confirmee' || (!sale && o.status === 'en_attente')) && <ConfirmButton label="Annuler la commande" confirm="Annuler la commande ?" action={setOrderStatus.bind(null, id, 'annulee')} />}
      </div>
    </section>
    {other && <section className="panel space-y-4"><h2 className="text-lg font-bold">{sale ? 'Acheteur' : 'Vendeur'}</h2>
      <div className="flex items-center gap-3"><Avatar p={other} size={48} /><div><Name p={other} /><p className="text-sm text-gris">{ACCOUNT_TYPES[other.account_type]}</p></div></div>
      {phone && <a href={`tel:${phone}`} className="btn-soft w-full"><Phone className="size-4" /> Appeler {phone}</a>}
      <ActionForm action={startConversation} submit="Envoyer un message" button="btn-line w-full"><input type="hidden" name="other" value={other.id} />{o.listing_id && !sale && <input type="hidden" name="listing" value={o.listing_id} />}</ActionForm>
    </section>}
  </div>;
}
