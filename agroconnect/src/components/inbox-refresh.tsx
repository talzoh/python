'use client';
import { useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useLive } from './shell';

/** Actualise la liste quand le compteur de messages non lus change. */
export function InboxRefresh() {
  const router = useRouter();
  const { counts } = useLive();
  const last = useRef(counts);
  useEffect(() => { if (last.current !== counts) { last.current = counts; router.refresh(); } }, [counts, router]);
  return null;
}
