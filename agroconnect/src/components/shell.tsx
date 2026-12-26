'use client';
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Bell, GraduationCap, House, Menu, MessageCircle, Search, Shield, Store, Tractor, User, Users, WifiOff } from 'lucide-react';
import { listen, supabase } from '@/lib/supabase/client';
import { useApp } from './app-context';
import { Avatar, Badge, Logo } from './ui';

type Counts = { notifications: number; conversations: number };
const LiveContext = createContext<{ counts: Counts; refresh: () => void }>({ counts: { notifications: 0, conversations: 0 }, refresh: () => {} });
export const useLive = () => useContext(LiveContext);

/** Une seule connexion temps réel pour les compteurs, plus un battement de présence toutes les 2 min. */
export function LiveProvider({ children }: { children: ReactNode }) {
  const { meId } = useApp();
  const [counts, setCounts] = useState<Counts>({ notifications: 0, conversations: 0 });
  const refresh = useCallback(() => {
    if (!meId) return;
    void supabase().rpc('unread_counts').then(({ data }) => { if (data) setCounts(data as Counts); });
  }, [meId]);
  useEffect(() => {
    if (!meId) return;
    const sb = supabase();
    const beat = () => { if (document.visibilityState === 'visible') { void sb.rpc('heartbeat').then(() => {}); refresh(); } };
    beat();
    const timer = setInterval(beat, 120_000);
    document.addEventListener('visibilitychange', beat);
    const close = listen(`notifications:${meId}`, (c) => c
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'notifications', filter: `user_id=eq.${meId}` }, refresh), refresh);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', beat); close(); };
  }, [meId, refresh]);
  return <LiveContext value={{ counts, refresh }}>{children}</LiveContext>;
}

const NAV = [
  { href: '/', label: 'Accueil', icon: House },
  { href: '/communaute', label: 'Communauté', icon: Users },
  { href: '/marketplace', label: 'Marketplace', icon: Store },
  { href: '/formations', label: 'Formations', icon: GraduationCap },
  { href: '/messages', label: 'Messages', icon: MessageCircle },
  { href: '/exploitation', label: 'Mon exploitation', icon: Tractor },
  { href: '/profil', label: 'Mon profil', icon: User },
];
const isOn = (path: string, href: string) => (href === '/' ? path === '/' || path.startsWith('/p/') : path === href || path.startsWith(`${href}/`));

function Offline() {
  const [off, setOff] = useState(false);
  useEffect(() => {
    const f = () => setOff(!navigator.onLine);
    f();
    addEventListener('online', f); addEventListener('offline', f);
    return () => { removeEventListener('online', f); removeEventListener('offline', f); };
  }, []);
  return off ? <p role="status" className="flex items-center justify-center gap-2 bg-mais text-[#17231c] px-4 py-2 text-sm font-semibold"><WifiOff className="size-4" /> Hors connexion : vos actions ne seront pas envoyées.</p> : null;
}

export function Shell({ me, children }: { me: { first_name: string; last_name: string; avatar_path: string | null; suspended: boolean } | null; children: ReactNode }) {
  const path = usePathname();
  const { t, staff } = useApp();
  const { counts } = useLive();
  const inChat = /^\/messages\/(?!nouveau)[^/]+/.test(path);
  const badge = (href: string) => (href === '/messages' ? counts.conversations : 0);
  const wide = /^\/(marketplace|admin|exploitation)/.test(path);
  return (
    <div className="lg:grid lg:grid-cols-[16rem_1fr]">
      <a href="#contenu" className="btn-mais fixed left-2 top-2 z-50 -translate-y-24 focus:translate-y-0">Aller au contenu</a>
      <aside className="sticky top-0 hidden h-dvh flex-col border-r border-trait bg-carte p-4 lg:flex">
        <Link href="/" aria-label="AgroLink, accueil" className="mb-6 px-2"><Logo /></Link>
        <nav aria-label="Navigation principale" className="space-y-1">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} aria-current={isOn(path, href) ? 'page' : undefined}
              className="flex min-h-11 items-center gap-3 rounded-lg px-3 font-medium text-encre hover:bg-fond aria-[current=page]:bg-pousse-2 aria-[current=page]:font-bold aria-[current=page]:text-vert">
              <Icon className="size-5" /> {t(label)} {badge(href) > 0 && <Badge n={badge(href)} />}
            </Link>
          ))}
          {staff && <Link href="/admin" aria-current={path.startsWith('/admin') ? 'page' : undefined} className="flex min-h-11 items-center gap-3 rounded-lg px-3 font-medium hover:bg-fond aria-[current=page]:bg-pousse-2"><Shield className="size-5" /> Administration</Link>}
        </nav>
        {me && <Link href="/publier" className="btn-mais mt-6">{t('Publier')}</Link>}
      </aside>
      <div className="min-w-0">
        <header className={`sticky top-0 z-30 border-b border-trait bg-carte ${inChat ? 'hidden lg:block' : ''}`}>
          <Offline />
          <div className="mx-auto flex h-14 max-w-5xl items-center gap-1 px-3">
            <Link href="/" aria-label="AgroLink, accueil" className="lg:hidden"><Logo /></Link>
            <form action="/recherche" role="search" className="hidden flex-1 lg:block">
              <input name="q" type="search" aria-label="Rechercher" placeholder="Rechercher un producteur, un produit, un conseil" className="input max-w-lg" />
            </form>
            <span className="flex-1 lg:hidden" />
            <Link href="/recherche" className="icon-btn lg:hidden" aria-label={t('Rechercher')}><Search /></Link>
            {me ? <>
              <Link href="/notifications" className="icon-btn relative" aria-label={`Notifications${counts.notifications ? `, ${counts.notifications} non lues` : ''}`}>
                <Bell />{counts.notifications > 0 && <span className="absolute right-0 top-0"><Badge n={counts.notifications} /></span>}
              </Link>
              <Link href="/profil" aria-label="Mon profil" className="ml-1 hidden sm:block"><Avatar p={me} size={36} /></Link>
            </> : <Link href="/connexion" className="btn-primary whitespace-nowrap max-sm:px-3 max-sm:text-sm">{t('Se connecter')}</Link>}
          </div>
        </header>
        {me?.suspended && <p role="alert" className="bg-terre p-3 text-center font-medium text-white">Votre compte est suspendu : vous pouvez consulter, mais pas publier. Le motif figure dans vos notifications.</p>}
        <main id="contenu" className={`mx-auto ${wide ? 'max-w-5xl' : 'max-w-2xl'} ${inChat ? '' : 'pb-24 sm:px-4 sm:pt-2 lg:pb-10'}`}>{children}</main>
      </div>
      {!inChat && (
        <nav aria-label="Navigation principale" className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-trait bg-carte pb-[env(safe-area-inset-bottom)] lg:hidden">
          {[NAV[0]!, NAV[1]!, NAV[2]!, NAV[4]!, { href: '/menu', label: 'Menu', icon: Menu }].map(({ href, label, icon: Icon }) => (
            <Link key={href} href={href} aria-current={isOn(path, href) ? 'page' : undefined}
              className="relative flex min-h-15 flex-col items-center justify-center gap-0.5 text-[0.6875rem] font-semibold text-gris aria-[current=page]:text-vert">
              <span className={`flex h-7 w-12 items-center justify-center rounded-full ${isOn(path, href) ? 'bg-pousse-2' : ''}`}><Icon className="size-5.5" /></span>
              {t(label)}
              {badge(href) > 0 && <span className="absolute right-1/2 top-1 translate-x-6"><Badge n={badge(href)} /></span>}
            </Link>
          ))}
        </nav>
      )}
    </div>
  );
}

export function ServiceWorker() {
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) void navigator.serviceWorker.register('/sw.js').catch(() => {});
  }, []);
  return null;
}
