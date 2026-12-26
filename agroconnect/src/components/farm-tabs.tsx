'use client';
import { usePathname } from 'next/navigation';
import { Tabs } from './ui';
export function FarmTabs() {
  const seg = usePathname().split('/')[2] ?? 'apercu';
  return <Tabs label="Exploitation" current={seg} items={[{ key: 'apercu', href: '/exploitation', label: 'Aperçu' }, { key: 'cultures', href: '/exploitation/cultures', label: 'Cultures' }, { key: 'animaux', href: '/exploitation/animaux', label: 'Animaux' }, { key: 'finances', href: '/exploitation/finances', label: 'Finances' }]} />;
}
export function AdminTabs({ admin, reports, checks }: { admin: boolean; reports: number; checks: number }) {
  const seg = usePathname().split('/')[2] ?? 'stats';
  return <Tabs label="Administration" current={seg} items={[{ key: 'stats', href: '/admin', label: 'Statistiques' }, { key: 'signalements', href: '/admin/signalements', label: 'Signalements', badge: reports }, { key: 'verifications', href: '/admin/verifications', label: 'Vérifications', badge: checks }, { key: 'utilisateurs', href: '/admin/utilisateurs', label: 'Utilisateurs' }, { key: 'contenus', href: '/admin/contenus', label: 'Contenus' },
    ...(admin ? [{ key: 'categories', href: '/admin/categories', label: 'Catégories' }, { key: 'journal', href: '/admin/journal', label: 'Journal' }] : [])]} />;
}
