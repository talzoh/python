'use client';
import { useEffect } from 'react';
import { supabase } from '@/lib/supabase/client';
import { useApp } from './app-context';
import { useLive } from './shell';

/** Ouvrir la page marque les notifications comme lues. */
export function MarkAllRead({ unread }: { unread: boolean }) {
  const { meId } = useApp();
  const { refresh } = useLive();
  useEffect(() => {
    if (unread && meId) void supabase().from('notifications').update({ read_at: new Date().toISOString() }).eq('user_id', meId).is('read_at', null).then(refresh);
  }, [unread, meId, refresh]);
  return null;
}
