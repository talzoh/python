import type { Metadata } from 'next';
import { cache } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { MapPin, Phone } from 'lucide-react';
import { db, getMe } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n.server';
import { listingSelect, PERSON, type ListingCard, type Person } from '@/lib/queries';
import { date, isUuid, mediaUrl, qty, xof } from '@/lib/format';
import { ACCOUNT_TYPES, LISTING_STATUS } from '@/lib/labels';
import { startConversation } from '@/actions/messages';
import { deleteListing, updateStock } from '@/actions/market';
import { sponsor, setHidden } from '@/actions/admin';
import { ActionForm, ConfirmButton } from '@/components/forms';
import { Avatar, Field, Input, Name, PageTitle, Select } from '@/components/ui';
import { Gallery } from '@/components/media';
import { FavButton } from '@/components/feeds';
import { ReportButton } from '@/components/social-actions';

type Detail = ListingCard & { description: string; updated_at: string; department: { name: string } | null; seller: Person };
const load = cache(async (id: string) => {
  if (!isUuid(id)) return null;
  const { data, error } = await (await db()).from('listings').select(`${listingSelect(!!(await getMe()))},description,updated_at,department:departments!listings_department_id_region_id_fkey(name),seller:profiles!seller_id(${PERSON})`)
    .eq('id', id).order('position', { referencedTable: 'media' }).maybeSingle();
  if (error) throw error;
  return data as unknown as Detail | null;
});
type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const l = await load((await params).id);
  if (!l) return { title: 'Introuvable' };
  const img = l.media[0] && (l.media[0].thumb_path ?? l.media[0].path);
  return { title: `${l.title}, ${xof(l.price_xof)}`, description: l.description.slice(0, 160), openGraph: { images: img ? [mediaUrl(img)] : undefined } };
}

export default async function Page({ params }: Props) {
  const { id } = await params;
  const [l, me, t] = await Promise.all([load(id), getMe(), getT()]);
  if (!l) notFound();
  const mine = me?.id === l.seller_id, staff = me && me.role !== 'member';
  const { data: phone } = me && !mine ? await (await db()).rpc('listing_phone', { p_listing_id: id }) : { data: null };
  const available = l.status === 'active' && l.quantity > 0;
  return <>
    <PageTitle back="/marketplace" action={<FavButton id={l.id} faved={!!l.faved?.length} />}>{l.title}</PageTitle>
    <div className="gap-6 lg:grid lg:grid-cols-[1.3fr_1fr]">
      <div className="space-y-3">
        {l.hidden_at && <p className="panel !bg-terre-2 text-rouille">Annonce masquée par la modération.</p>}
        <div className="overflow-hidden sm:rounded-xl"><Gallery media={l.media} alt={l.title} /></div>
        <div className="panel space-y-3"><h2 className="text-lg font-bold">Description</h2><p className="whitespace-pre-wrap break-words">{l.description || 'Le vendeur n’a pas ajouté de description.'}</p>
          <p className="text-sm text-gris">{l.category.name_fr}, publiée le {date(l.created_at)}</p></div>
      </div>
      <div className="space-y-3 max-lg:mt-3">
        <div className="panel space-y-4">
          <p className="font-display text-3xl font-extrabold text-vert">{xof(l.price_xof)}<span className="text-lg font-semibold text-gris"> / {l.unit}</span></p>
          <ul className="space-y-1">
            <li>{l.negotiable ? 'Prix négociable' : 'Prix ferme'}</li>
            <li className={available ? '' : 'font-semibold text-rouille'}>{l.status !== 'active' ? `Annonce ${LISTING_STATUS[l.status].toLowerCase()}` : l.quantity > 0 ? `En stock : ${qty(l.quantity, l.unit)}` : 'Rupture de stock'}</li>
            <li className="flex items-center gap-1"><MapPin className="size-4" />{[l.commune, l.department?.name, l.region?.name].filter(Boolean).join(', ')}</li>
          </ul>
          <div className="flex items-center gap-3 border-t border-trait pt-4"><Avatar p={l.seller} size={48} /><div><Name p={l.seller} /><p className="text-sm text-gris">{ACCOUNT_TYPES[l.seller.account_type]}</p></div></div>
          {!mine && <>
            {available && !l.hidden_at && <Link href={`/marketplace/${l.id}/commander`} className="btn-mais w-full">{t('Commander')}</Link>}
            <ActionForm action={startConversation} submit={t('Écrire au vendeur')} button="btn-primary w-full"><input type="hidden" name="other" value={l.seller_id} /><input type="hidden" name="listing" value={l.id} /></ActionForm>
            {phone && <a href={`tel:${phone}`} className="btn-soft w-full"><Phone className="size-4" /> {t('Appeler')} {phone}</a>}
            <p className="rounded-lg bg-mais-2 p-3 text-sm">N’envoyez pas d’argent avant d’avoir vu le produit. AgroLink n’encaisse aucun paiement et ne vous demandera jamais votre code Wave ou Orange Money.</p>
            <ReportButton type="listing" id={l.id} />
          </>}
        </div>
        {mine && (
          <div className="panel space-y-4"><h2 className="text-lg font-bold">Gérer l’annonce</h2>
            <ActionForm action={updateStock} submit="Mettre à jour" button="btn-soft w-full"><input type="hidden" name="id" value={l.id} />
              <div className="grid grid-cols-2 gap-3"><Field label={`Stock (${l.unit})`}><Input name="quantity" inputMode="decimal" defaultValue={l.quantity} required /></Field><Field label="Statut"><Select name="status" defaultValue={l.status} options={LISTING_STATUS} /></Field></div>
            </ActionForm>
            <div className="flex flex-wrap gap-2"><Link className="btn-line" href={`/marketplace/${l.id}/modifier`}>Modifier</Link><ConfirmButton label="Supprimer" confirm="Supprimer l’annonce ?" action={deleteListing.bind(null, l.id)} to="/marketplace/mes-annonces" /></div>
          </div>
        )}
        {staff && (
          <div className="panel space-y-4"><h2 className="text-lg font-bold">Modération</h2>
            <ActionForm action={setHidden} submit={l.hidden_at ? 'Rétablir l’annonce' : 'Masquer l’annonce'} button="btn-danger"><input type="hidden" name="id" value={l.id} /><input type="hidden" name="type" value="listing" /><input type="hidden" name="value" value={String(!l.hidden_at)} /></ActionForm>
            {me.role === 'admin' && <ActionForm action={sponsor} submit="Sponsoriser" button="btn-soft"><input type="hidden" name="id" value={l.id} /><Field label="Durée en jours" hint={l.sponsored_until ? `Actuellement jusqu’au ${date(l.sponsored_until)}. 0 pour arrêter.` : undefined}><Input name="days" type="number" min={0} max={365} defaultValue={7} /></Field></ActionForm>}
          </div>
        )}
      </div>
    </div>
  </>;
}
