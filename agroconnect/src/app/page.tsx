import { Suspense } from 'react';
import { cookies } from 'next/headers';
import Link from 'next/link';
import { GraduationCap, ImagePlus, Store, Tractor } from 'lucide-react';
import { db, getMe } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n.server';
import { fetchListings, fetchPosts } from '@/lib/queries';
import { Avatar, Empty, Tabs } from '@/components/ui';
import { StartList } from '@/components/start-list';
import { ListingGrid, PostFeed } from '@/components/feeds';

export default async function Home({ searchParams }: { searchParams: Promise<{ fil?: string }> }) {
  const [me, sb, t, { fil }] = await Promise.all([getMe(), db(), getT(), searchParams]);
  if (!me) return <Landing />;
  const following = fil === 'abonnements';
  const [posts, jar] = await Promise.all([fetchPosts(sb, true, { following }), cookies()]);
  return (
    <div className="space-y-3">
      <h1 className="sr-only">Fil d’actualité</h1>
      <Tabs label="Choix du fil" current={following ? 'abo' : 'tous'} items={[{ key: 'tous', href: '/', label: t('Pour vous') }, { key: 'abo', href: '/?fil=abonnements', label: t('Abonnements') }]} />
      <Link href="/publier" className="panel flex items-center gap-3 !py-3 text-gris hover:bg-fond">
        <Avatar p={me} /> <span className="flex-1">Montrez votre champ, posez une question…</span> <ImagePlus className="text-vert" />
      </Link>
      {jar.get('demarrage')?.value !== me.id && !me.suspended_at && <Suspense fallback={null}><StartList me={me} /></Suspense>}
      {posts.length === 0 && (following
        ? <Empty action={<Link href="/communaute?vue=membres" className="btn-primary">Trouver des membres</Link>}>Suivez des producteurs pour voir leurs publications ici.</Empty>
        : <Empty action={<Link href="/publier" className="btn-primary">Publier</Link>}>Aucune publication pour le moment. Présentez votre exploitation : la première photo lance la conversation.</Empty>)}
      <PostFeed key={String(following)} initial={posts} filter={{ following }} />
    </div>
  );
}

async function Landing() {
  const sb = await db();
  const [posts, listings] = await Promise.all([fetchPosts(sb, false, {}), fetchListings(sb, false, {})]);
  return (
    <div className="space-y-8">
      <section className="sillons px-5 pb-12 pt-12 text-white sm:mt-2 sm:rounded-2xl sm:px-10">
        <h1 className="max-w-[14ch] text-4xl font-extrabold leading-[1.05] sm:text-5xl">Connecter les producteurs, partager le savoir, développer l’agriculture.</h1>
        <p className="mt-5 max-w-[42ch] text-lg text-white/90">Agriculteurs, éleveurs et commerçants du Sénégal échangent, apprennent et vendent ici. L’inscription et la communauté sont gratuites.</p>
        <div className="mt-7 flex flex-wrap gap-3"><Link href="/inscription" className="btn-mais">Créer un compte</Link><Link href="/marketplace" className="btn border border-white/60 text-white hover:bg-white/10">Voir le marché</Link></div>
      </section>
      <ul className="grid gap-5 px-4 sm:grid-cols-3 sm:px-0">
        {[[Store, 'Vendre au bon prix', 'Publiez votre récolte ou votre bétail, l’acheteur vous écrit directement.'],
          [GraduationCap, 'Apprendre des autres', 'Des tutoriels pas à pas avec matériel, étapes et coût en FCFA.'],
          [Tractor, 'Suivre son exploitation', 'Parcelles, animaux, vaccins, dépenses et recettes dans un carnet privé.']].map(([Icon, title, body]) => {
          const I = Icon as typeof Store;
          return <li key={title as string} className="border-t-3 border-mais pt-3"><I className="text-vert" /><h2 className="mt-2 text-lg font-bold">{title as string}</h2><p className="text-gris">{body as string}</p></li>;
        })}
      </ul>
      {listings.length > 0 && <section className="space-y-3"><h2 className="px-4 text-2xl font-bold sm:px-0">Sur le marché</h2><ListingGrid initial={listings.slice(0, 6)} paged={false} /></section>}
      {posts.length > 0 && <section className="space-y-3"><h2 className="px-4 text-2xl font-bold sm:px-0">Dans la communauté</h2><PostFeed initial={posts} filter={{}} /></section>}
    </div>
  );
}
