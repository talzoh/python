'use client';
import { useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { Flag } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { explain, type State } from '@/lib/errors';
import { REPORT_REASONS } from '@/lib/labels';
import type { Enums } from '@/lib/database.types';
import { useApp } from './app-context';
import { Notice } from './forms';
import { Field, Select, Textarea } from './ui';

export function useAuthGate() {
  const { meId } = useApp();
  const router = useRouter();
  return () => {
    if (meId) return true;
    router.push(`/connexion?suite=${encodeURIComponent(location.pathname)}`);
    return false;
  };
}

export function FollowButton({ id, following, className }: { id: string; following: boolean; className?: string }) {
  const { t, meId } = useApp();
  const [on, setOn] = useState(following);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const gate = useAuthGate();
  const router = useRouter();
  async function toggle() {
    if (!gate()) return;
    setBusy(true); setOn(!on); setError(undefined);
    const q = supabase().from('follows');
    const { error } = on ? await q.delete().eq('followed_id', id).eq('follower_id', meId!) : await q.insert({ followed_id: id });
    if (error && error.code !== '23505') { setOn(on); setError(explain(error)); } else router.refresh();
    setBusy(false);
  }
  return <>
    <button type="button" className={`${on ? 'btn-line' : 'btn-primary'} ${className ?? ''}`} aria-pressed={on} disabled={busy} onClick={toggle}>{on ? t('Abonné(e)') : t('Suivre')}</button>
    {error && <p role="alert" className="text-sm text-rouille">{error}</p>}
  </>;
}

export function BlockButton({ id, blocked }: { id: string; blocked: boolean }) {
  const [error, setError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const { meId } = useApp();
  const router = useRouter();
  async function toggle() {
    setBusy(true);
    const q = supabase().from('blocks');
    const { error } = blocked ? await q.delete().eq('blocked_id', id).eq('blocker_id', meId!) : await q.insert({ blocked_id: id });
    setBusy(false);
    if (error) setError(explain(error)); else router.refresh();
  }
  return <>
    <button type="button" className="btn-line" disabled={busy} onClick={toggle}>{blocked ? 'Débloquer' : 'Bloquer'}</button>
    {error && <p role="alert" className="text-sm text-rouille">{error}</p>}
  </>;
}

export function ReportButton({ type, id, className = 'btn-line', children }: { type: Enums<'report_target'>; id: string; className?: string; children?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const [state, setState] = useState<State>(null);
  const [busy, setBusy] = useState(false);
  const gate = useAuthGate();
  async function send(form: FormData) {
    setBusy(true);
    const { error } = await supabase().from('reports').insert({ target_type: type, target_id: id, reason: String(form.get('reason')), details: String(form.get('details')).trim() || null });
    setBusy(false);
    setState(error ? { error: error.code === '23505' ? 'Vous avez déjà signalé ce contenu.' : explain(error) } : { ok: 'Merci. La modération va examiner ce signalement.' });
  }
  return <>
    <button type="button" className={className} onClick={() => gate() && ref.current?.showModal()}>{children ?? <><Flag className="size-4" /> Signaler</>}</button>
    <dialog ref={ref} className="w-[min(28rem,calc(100vw-2rem))] rounded-xl p-5 text-left" onClose={() => setState(null)}>
      <form className="space-y-4" onSubmit={(e) => { e.preventDefault(); void send(new FormData(e.currentTarget)); }}>
        <h2 className="text-xl font-bold">Signaler à la modération</h2>
        {!state?.ok && <>
          <Field label="Motif"><Select name="reason" required placeholder="Choisir" options={REPORT_REASONS} /></Field>
          <Field label="Précisions (facultatif)"><Textarea name="details" maxLength={1000} rows={3} /></Field>
        </>}
        <Notice state={state} />
        <div className="flex gap-2">
          {!state?.ok && <button className="btn-primary" disabled={busy}>Envoyer le signalement</button>}
          <button type="button" className="btn-line" onClick={() => ref.current?.close()}>Fermer</button>
        </div>
      </form>
    </dialog>
  </>;
}
