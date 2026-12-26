import type { Metadata } from 'next';
import Link from 'next/link';
import { Bookmark, ChevronRight, FileText, GraduationCap, Heart, Settings, Shield, ShoppingBasket, Store, Tractor } from 'lucide-react';
import { requireMe } from '@/lib/supabase/server';
import { getT } from '@/lib/i18n.server';
import { signOut } from '@/actions/auth';
import { fullName } from '@/lib/format';
import { Avatar } from '@/components/ui';

export const metadata: Metadata = { title: 'Menu' };
export default async function Page() {
  const [me, t] = await Promise.all([requireMe('/menu'), getT()]);
  const items: [string, string, typeof Store][] = [
    ['/exploitation', 'Mon exploitation', Tractor], ['/formations', 'Formations', GraduationCap], ['/marketplace/mes-annonces', 'Mes annonces', Store],
    ['/marketplace/commandes', 'Mes commandes', ShoppingBasket], ['/marketplace/favoris', 'Mes favoris', Heart], ['/enregistrements', 'Enregistrements', Bookmark], ['/parametres', 'Paramètres', Settings], ['/regles', 'Règles et données personnelles', FileText],
    ...(me.role !== 'member' ? [['/admin', 'Administration', Shield] as [string, string, typeof Store]] : [])];
  return (
    <div className="space-y-3 pt-3">
      <h1 className="sr-only">Menu</h1>
      <Link href={`/profil/${me.id}`} className="panel flex items-center gap-3 hover:bg-fond"><Avatar p={me} size={56} /><span className="flex-1"><span className="block text-lg font-bold">{fullName(me)}</span><span className="text-gris">{t('Mon profil')}</span></span><ChevronRight className="text-gris" /></Link>
      <ul className="panel divide-y divide-trait !px-0 !py-0">{items.map(([href, label, Icon]) => <li key={href}><Link href={href} className="flex min-h-14 items-center gap-3 px-4 font-medium hover:bg-fond"><Icon className="text-vert-2" /><span className="flex-1">{t(label)}</span><ChevronRight className="text-gris" /></Link></li>)}</ul>
      <form action={signOut} className="px-4 sm:px-0"><button className="btn-line w-full">{t('Se déconnecter')}</button></form>
    </div>
  );
}
