'use client';
import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { translate, type Lang } from '@/lib/i18n';

type Ctx = { lang: Lang; meId: string | null; eco: boolean; staff: boolean };
const AppContext = createContext<Ctx>({ lang: 'fr', meId: null, eco: false, staff: false });

export const AppProvider = ({ value, children }: { value: Ctx; children: ReactNode }) => <AppContext value={value}>{children}</AppContext>;
export function useApp() {
  const ctx = useContext(AppContext);
  return useMemo(() => ({ ...ctx, t: translate(ctx.lang) }), [ctx]);
}
