import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { db, requireStaff } from '@/lib/supabase/server';
import { AdminTabs } from '@/components/farm-tabs';
export const metadata: Metadata = { title: 'Administration', robots: { index: false } };
export default async function Layout({ children }: { children: ReactNode }) {
  const me = await requireStaff();
  const { data } = await (await db()).rpc('admin_stats');
  const s = data as { signalements_ouverts: number; verifications_en_attente: number } | null;
  return <div className="space-y-3"><h1 className="px-4 pt-3 text-2xl font-bold sm:px-0">Administration</h1><AdminTabs admin={me.role === 'admin'} reports={s?.signalements_ouverts ?? 0} checks={s?.verifications_en_attente ?? 0} />{children}</div>;
}
