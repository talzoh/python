'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabase/client';
import { explain, type State } from '@/lib/errors';
import { useApp } from './app-context';
import { Avatar } from './ui';
import { Notice } from './forms';

export function AvatarPicker({ me }: { me: { first_name: string; last_name: string; avatar_path: string | null } }) {
  const { meId } = useApp();
  const router = useRouter();
  const [state, setState] = useState<State>(null);
  const [busy, setBusy] = useState(false);
  async function change(file: File) {
    setBusy(true); setState(null);
    const { compressImage, upload, MediaError } = await import('@/lib/media');
    try {
      const { thumb } = await compressImage(file, 480);
      const path = await upload('media', `${meId}/${crypto.randomUUID()}.webp`, thumb);
      const { data, error } = await supabase().from('profiles').update({ avatar_path: path }).eq('id', meId!).select('id');
      if (error || !data.length) throw error ?? { code: '42501' };
      if (me.avatar_path) void supabase().storage.from('media').remove([me.avatar_path]);
      setState({ ok: 'Photo mise à jour.' }); router.refresh();
    } catch (e) { setState({ error: e instanceof MediaError ? e.message : explain(e as Error) }); }
    setBusy(false);
  }
  return (
    <div className="space-y-3"><div className="flex items-center gap-4"><Avatar p={me} size={80} />
      <label className={`btn-line cursor-pointer focus-within:outline-3 focus-within:outline-mais ${busy ? 'opacity-60' : ''}`}>{busy ? 'Envoi…' : 'Changer la photo'}
        <input type="file" accept="image/*" className="sr-only" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void change(f); }} /></label></div><Notice state={state} /></div>
  );
}

export function DocumentPicker() {
  const { meId } = useApp();
  const [path, setPath] = useState('');
  const [state, setState] = useState<State>(null);
  const [busy, setBusy] = useState(false);
  async function pick(file: File) {
    setBusy(true); setState(null);
    const { compressImage, upload, MediaError } = await import('@/lib/media');
    try {
      const pdf = file.type === 'application/pdf';
      if (pdf && file.size > 10 * 1048576) throw new MediaError('Document trop lourd (10 Mo maximum).');
      const body = pdf ? file : (await compressImage(file, 1800)).full;
      setPath(await upload('verification', `${meId}/${crypto.randomUUID()}.${pdf ? 'pdf' : 'webp'}`, body));
      setState({ ok: 'Document joint.' });
    } catch (e) { setState({ error: e instanceof MediaError ? e.message : explain(e as Error) }); }
    setBusy(false);
  }
  return <div className="space-y-2"><input type="hidden" name="document_path" value={path} />
    <label className="btn-line cursor-pointer focus-within:outline-3 focus-within:outline-mais">{busy ? 'Envoi…' : path ? 'Remplacer le document' : 'Joindre un document (photo ou PDF)'}
      <input type="file" accept="image/*,application/pdf" className="sr-only" disabled={busy} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void pick(f); }} /></label>
    <Notice state={state} /></div>;
}
