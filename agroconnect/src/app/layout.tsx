import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import localFont from 'next/font/local';
import { cookies } from 'next/headers';
import './globals.css';
import { AppProvider } from '@/components/app-context';
import { LiveProvider, ServiceWorker, Shell } from '@/components/shell';
import { getLang } from '@/lib/i18n.server';
import { getMe } from '@/lib/supabase/server';

const bricolage = localFont({ src: './fonts/bricolage.woff2', variable: '--font-bricolage', weight: '200 800', display: 'swap' });
const description = 'Connecter les producteurs, partager le savoir, développer l’agriculture. Réseau social, conseils et marché agricole au Sénégal.';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3000'),
  title: { default: 'AgroLink', template: '%s | AgroLink' },
  description,
  openGraph: { siteName: 'AgroLink', locale: 'fr_SN', type: 'website', description },
  icons: { icon: '/icons/icon-192.png', apple: '/icons/icon-192.png' },
};
export const viewport: Viewport = { themeColor: '#123c2a', width: 'device-width', initialScale: 1, viewportFit: 'cover' };

export default async function RootLayout({ children }: { children: ReactNode }) {
  const [lang, me, jar] = await Promise.all([getLang(), getMe(), cookies()]);
  return (
    <html lang={lang} data-theme={['clair', 'sombre'].find((v) => v === jar.get('theme')?.value) ?? 'auto'} className={bricolage.variable}>
      <body>
        <AppProvider value={{ lang, meId: me?.id ?? null, eco: jar.get('eco')?.value === '1', staff: !!me && me.role !== 'member' && !me.suspended_at }}>
          <LiveProvider>
            <Shell me={me && { first_name: me.first_name, last_name: me.last_name, avatar_path: me.avatar_path, suspended: !!me.suspended_at }}>{children}</Shell>
          </LiveProvider>
        </AppProvider>
        <ServiceWorker />
      </body>
    </html>
  );
}
