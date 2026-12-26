import Link from 'next/link';
import { Check, ChevronRight } from 'lucide-react';
import { db, type Me } from '@/lib/supabase/server';
import { hideStartList } from '@/actions/account';

/** Premiers pas d'un nouveau membre. Disparaît une fois tout fait, ou à sa demande. */
export async function StartList({ me }: { me: Me }) {
  const sb = await db();
  const one = { count: 'exact', head: true } as const;
  const third = me.account_type === 'acheteur'
    ? { label: 'Ajouter une annonce à vos favoris', href: '/marketplace', q: sb.from('listing_favorites').select('listing_id', one).eq('user_id', me.id) }
    : me.account_type === 'technicien'
      ? { label: 'Publier un tutoriel', href: '/formations/nouvelle', q: sb.from('posts').select('id', one).eq('author_id', me.id).eq('kind', 'tutoriel') }
      : { label: 'Mettre un produit en vente', href: '/marketplace/nouvelle', q: sb.from('listings').select('id', one).eq('seller_id', me.id) };
  const { count, error } = await third.q;
  if (error) return null; // une aide, jamais un obstacle au fil
  const steps = [
    { label: 'Compléter votre profil', href: '/profil/modifier', done: !!(me.region_id && (me.bio || me.activity)) },
    { label: 'Suivre un autre membre', href: '/communaute?vue=membres', done: me.following_count > 0 },
    { label: 'Publier pour la première fois', href: '/publier', done: me.posts_count > 0 },
    { label: third.label, href: third.href, done: !!count },
  ];
  const done = steps.filter((s) => s.done).length;
  if (done === steps.length) return null;
  return (
    <section className="panel" aria-labelledby="demarrage">
      <div className="flex items-center justify-between gap-2"><h2 id="demarrage" className="text-lg font-bold">Bien démarrer <span className="text-base font-medium text-gris">{done} sur {steps.length}</span></h2>
        <form action={hideStartList}><button className="min-h-11 px-2 text-sm font-medium text-gris underline">Masquer</button></form></div>
      <progress value={done} max={steps.length} aria-label="Étapes terminées" className="barre mt-1 block h-2 w-full" />
      <ul className="mt-2">{steps.map((s) => (
        <li key={s.href}>{s.done
          ? <span className="flex min-h-11 items-center gap-3 text-gris"><span className="flex size-6 items-center justify-center rounded-full bg-foret-2 text-white"><Check className="size-4" aria-label="Fait :" /></span>{s.label}</span>
          : <Link href={s.href} className="flex min-h-11 items-center gap-3 font-medium hover:underline"><span className="size-6 rounded-full border-2 border-trait" /><span className="flex-1">{s.label}</span><ChevronRight className="size-5 text-gris" /></Link>}</li>
      ))}</ul>
    </section>
  );
}
