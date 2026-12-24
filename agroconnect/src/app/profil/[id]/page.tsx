import type { Metadata } from 'next';
import { cache } from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Mail, MapPin, MessageCircle, Phone } from 'lucide-react';
import { db, getMe } from '@/lib/supabase/server';
import { fetchListings, fetchPosts } from '@/lib/queries';
import { plural, date, fullName, isUuid } from '@/lib/format';
import { ACCOUNT_TYPES } from '@/lib/labels';
import { startConversation } from '@/actions/messages';
import { ActionForm } from '@/components/forms';
import { Avatar, Empty, Name, Tabs } from '@/components/ui';
import { BlockButton, FollowButton, ReportButton } from '@/components/social-actions';
import { ListingGrid, PostFeed } from '@/components/feeds';

const load = cache(async (id: string) => {
  if (!isUuid(id)) return null;
  const { data, error } = await (await db()).from('profiles').select('id,first_name,last_name,avatar_path,verified_at,suspended_at,account_type,commune,activity,bio,products,followers_count,following_count,posts_count,created_at,region:regions(name),department:departments!profiles_department_id_region_id_fkey(name)').eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
});
type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ vue?: string }> };
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).id);
  return { title: p ? fullName(p) : 'Introuvable', description: p?.bio?.slice(0, 160) };
}

export default async function Page({ params, searchParams }: Props) {
  const [{ id }, { vue }, me, sb] = await Promise.all([params, searchParams, getMe(), db()]);
  const p = await load(id);
  if (!p) notFound();
  const mine = me?.id === id, sells = vue === 'annonces';
  const [{ data: contact }, { data: follow }, { data: block }, posts, listings] = await Promise.all([
    me ? sb.from('profile_contacts').select('phone,whatsapp,contact_email').eq('user_id', id).maybeSingle() : { data: null },
    me && !mine ? sb.from('follows').select('followed_id').eq('follower_id', me.id).eq('followed_id', id).maybeSingle() : { data: null },
    me && !mine ? sb.from('blocks').select('blocked_id').eq('blocked_id', id).maybeSingle() : { data: null },
    sells ? [] : fetchPosts(sb, !!me, { author: id }), sells ? fetchListings(sb, !!me, { seller: id }) : []]);
  const place = [p.commune, (p.department as unknown as { name: string } | null)?.name, (p.region as unknown as { name: string } | null)?.name].filter(Boolean).join(', ');
  return (
    <div className="space-y-3">
      <section className="border-y border-trait bg-white sm:mt-2 sm:rounded-xl sm:border">
        <div className="sillons h-24 sm:rounded-t-xl" />
        <div className="-mt-12 space-y-4 px-4 pb-5">
          <div className="flex items-end justify-between gap-3"><span className="rounded-full border-4 border-white"><Avatar p={p} size={96} /></span>
            {mine ? <Link href="/profil/modifier" className="btn-line">Modifier mon profil</Link> : !block && <FollowButton id={id} following={!!follow} />}</div>
          <div><h1 className="text-2xl font-bold"><Name p={p} link={false} /></h1><p className="font-medium text-foret-2">{p.activity || ACCOUNT_TYPES[p.account_type]}</p>
            {place && <p className="flex items-center gap-1 text-gris"><MapPin className="size-4" />{place}</p>}</div>
          <ul className="flex flex-wrap gap-x-5 font-medium">
            <li>{plural(p.posts_count, 'publication')}</li><li>{plural(p.followers_count, 'abonné')}</li><li>{plural(p.following_count, 'abonnement')}</li>
          </ul>
          {p.suspended_at && <p className="rounded-lg bg-terre-2 p-3 text-terre">Compte suspendu.</p>}
          {p.bio && <p className="whitespace-pre-wrap break-words">{p.bio}</p>}
          {p.products.length > 0 && <ul aria-label="Produits proposés" className="flex flex-wrap gap-1.5">{p.products.map((x) => <li key={x} className="tag bg-mais-2 text-[#6b4a00]">{x}</li>)}</ul>}
          {contact && (contact.phone || contact.whatsapp || contact.contact_email) && (
            <div className="space-y-2">{mine && <p className="text-sm text-gris">Vos coordonnées, affichées selon votre réglage de confidentialité :</p>}
              <div className="flex flex-wrap gap-2">
                {contact.phone && <a className="btn-soft" href={`tel:${contact.phone}`}><Phone className="size-4" />{contact.phone}</a>}
                {contact.whatsapp && <a className="btn-soft" href={`https://wa.me/${contact.whatsapp.slice(1)}`} target="_blank" rel="noreferrer"><MessageCircle className="size-4" />WhatsApp</a>}
                {contact.contact_email && <a className="btn-soft" href={`mailto:${contact.contact_email}`}><Mail className="size-4" />E-mail</a>}
              </div></div>
          )}
          {!mine && me && <div className="flex flex-wrap gap-2">
            {!block && <ActionForm action={startConversation} submit="Envoyer un message" button="btn-primary" className="space-y-2"><input type="hidden" name="other" value={id} /></ActionForm>}
            <BlockButton id={id} blocked={!!block} /><ReportButton type="profile" id={id} /></div>}
          <p className="text-sm text-gris">Membre depuis le {date(p.created_at)}</p>
        </div>
      </section>
      {block ? <Empty>Vous avez bloqué ce membre. Ses contenus sont masqués.</Empty> : <>
        <Tabs label="Contenus du profil" current={sells ? 'annonces' : 'publications'} items={[{ key: 'publications', href: `/profil/${id}`, label: 'Publications' }, { key: 'annonces', href: `/profil/${id}?vue=annonces`, label: 'Annonces' }]} />
        {sells ? (listings.length ? <ListingGrid initial={listings} filter={{ seller: id }} /> : <Empty>Aucune annonce en ligne.</Empty>)
          : posts.length ? <PostFeed key={id} initial={posts} filter={{ author: id }} /> : <Empty>Aucune publication pour le moment.</Empty>}
      </>}
    </div>
  );
}
