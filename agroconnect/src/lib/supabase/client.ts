'use client';
import { createBrowserClient } from '@supabase/ssr';
import type { RealtimeChannel } from '@supabase/supabase-js';
import type { Database } from '../database.types';

export const supabase = () =>
  createBrowserClient<Database>(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!);

/**
 * Ouvre un canal temps réel une fois le jeton de session transmis. Sans cette attente,
 * le canal s'ouvre en anonyme et la RLS refuse l'abonnement. Renvoie la fonction de fermeture.
 */
export function listen(name: string, setup: (c: RealtimeChannel) => RealtimeChannel, onReady?: () => void) {
  const sb = supabase();
  let channel: RealtimeChannel | undefined, closed = false;
  void sb.auth.getSession().then(async ({ data }) => {
    if (closed || !data.session) return;
    await sb.realtime.setAuth(data.session.access_token);
    if (closed) return;
    channel = setup(sb.channel(name));
    channel.subscribe((s) => { if (s === 'SUBSCRIBED') onReady?.(); });
  });
  return () => { closed = true; if (channel) void sb.removeChannel(channel); };
}
