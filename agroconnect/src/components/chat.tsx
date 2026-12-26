'use client';
import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, CheckCheck, ChevronLeft, FileText, Mic, Paperclip, Search, Send, Square, X } from 'lucide-react';
import { listen, supabase } from '@/lib/supabase/client';
import { explain } from '@/lib/errors';
import type { Tables } from '@/lib/database.types';
import { ago, bytes, date, dayKey, fullName, searchWords, time } from '@/lib/format';
import { useApp } from './app-context';
import { useLive } from './shell';
import { ReportButton } from './social-actions';
import { VideoPlayer } from './media';

export type Message = Pick<Tables<'messages'>, 'id' | 'sender_id' | 'kind' | 'body' | 'attachment_path' | 'attachment_name' | 'attachment_mime' | 'attachment_size' | 'duration_s' | 'deleted_at' | 'created_at'>;
export const MESSAGE_COLS = 'id,sender_id,kind,body,attachment_path,attachment_name,attachment_mime,attachment_size,duration_s,deleted_at,created_at';
export type Member = { user_id: string; last_read_at: string; is_owner: boolean; profile: { id: string; first_name: string; last_name: string; avatar_path: string | null } };
const PAGE = 40;

/** Pièce jointe privée : URL signée, valable une heure, demandée à l'affichage. */
function Attachment({ m }: { m: Message }) {
  const [url, setUrl] = useState<string>();
  const [failed, setFailed] = useState(false);
  const path = m.attachment_path!;
  useEffect(() => {
    let live = true;
    void supabase().storage.from('chat').createSignedUrl(path, 3600, m.kind === 'file' ? { download: m.attachment_name ?? true } : undefined)
      .then(({ data }) => { if (live) { if (data) setUrl(data.signedUrl); else setFailed(true); } });
    return () => { live = false; };
  }, [path, m.kind, m.attachment_name]);
  if (failed) return <p className="text-sm italic">Fichier indisponible.</p>;
  if (!url) return <div className="h-12 w-48 rounded bg-black/10" role="status" aria-label="Chargement du fichier" />;
  // eslint-disable-next-line @next/next/no-img-element
  if (m.kind === 'image') return <a href={url} target="_blank" rel="noreferrer"><img src={url} alt="Photo envoyée" loading="lazy" className="max-h-72 rounded-lg" /></a>;
  if (m.kind === 'video') return <VideoPlayer src={url} size={m.attachment_size} className="aspect-video w-64 max-w-full rounded-lg" />;
  if (m.kind === 'audio') return <audio src={url} controls preload="none" className="w-60 max-w-full" aria-label={`Note vocale${m.duration_s ? ` de ${m.duration_s} secondes` : ''}`} />;
  return <a href={url} className="flex items-center gap-2 underline"><FileText className="size-6 shrink-0" /><span className="min-w-0 break-all">{m.attachment_name}{m.attachment_size ? ` (${bytes(m.attachment_size)})` : ''}</span></a>;
}

export function Chat({ id, title, subtitle, listing, titleHref, initial, members, isDirect, presence, canWrite }: {
  id: string; title: string; subtitle?: string; listing?: { id: string; title: string } | null; titleHref: string; initial: Message[]; members: Member[]; isDirect: boolean; presence?: string | null; canWrite: boolean;
}) {
  const { meId } = useApp();
  const { refresh } = useLive();
  const [messages, setMessages] = useState(initial); // du plus ancien au plus récent
  const [older, setOlder] = useState(initial.length === PAGE);
  const [reads, setReads] = useState(() => Object.fromEntries(members.map((m) => [m.user_id, m.last_read_at])));
  const [online, setOnline] = useState(presence);
  const [text, setText] = useState('');
  const [status, setStatus] = useState<string>();
  const [error, setError] = useState<string>();
  const [find, setFind] = useState<string | null>(null);
  const [results, setResults] = useState<Message[]>([]);
  const [rec, setRec] = useState<{ stop: () => void; cancel: () => void }>();
  const [seconds, setSeconds] = useState(0);
  const [selected, setSelected] = useState<string>();
  const end = useRef<HTMLDivElement>(null);
  const names = Object.fromEntries(members.map((m) => [m.user_id, m.profile]));
  const others = members.filter((m) => m.user_id !== meId);

  const merge = useCallback((list: Message[]) => setMessages((old) => {
    const map = new Map(old.map((m) => [m.id, m]));
    list.forEach((m) => map.set(m.id, m));
    return [...map.values()].sort((a, b) => a.created_at.localeCompare(b.created_at));
  }), []);
  const markRead = useCallback(() => {
    if (document.visibilityState === 'visible') void supabase().rpc('mark_conversation_read', { p_conversation_id: id }).then(refresh);
  }, [id, refresh]);

  useEffect(() => {
    const sb = supabase();
    const catchUp = async () => {
      const { data } = await sb.from('messages').select(MESSAGE_COLS).eq('conversation_id', id).order('created_at', { ascending: false }).limit(PAGE);
      if (data) merge(data);
      markRead();
    };
    const close = listen(`conversation:${id}`, (c) => c
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages', filter: `conversation_id=eq.${id}` }, (p) => {
        if (p.eventType !== 'DELETE') merge([p.new as Message]);
        if (p.eventType === 'INSERT' && (p.new as Message).sender_id !== meId) markRead();
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'conversation_members', filter: `conversation_id=eq.${id}` }, (p) => {
        const r = p.new as { user_id: string; last_read_at: string };
        setReads((x) => ({ ...x, [r.user_id]: r.last_read_at }));
      }),
      // à chaque (re)connexion, on rattrape les messages manqués pendant une coupure
    () => void catchUp());
    const onVisible = () => { if (document.visibilityState === 'visible') void catchUp(); };
    document.addEventListener('visibilitychange', onVisible);
    markRead();
    return () => { document.removeEventListener('visibilitychange', onVisible); close(); };
  }, [id, meId, merge, markRead]);

  const otherId = isDirect ? others[0]?.user_id : undefined;
  useEffect(() => {
    if (!otherId) return;
    const timer = setInterval(() => void supabase().from('presence').select('last_seen_at').eq('user_id', otherId).maybeSingle().then(({ data }) => setOnline(data?.last_seen_at)), 60_000);
    return () => clearInterval(timer);
  }, [otherId]);

  const lastId = messages.at(-1)?.id;
  useEffect(() => { end.current?.scrollIntoView({ block: 'end' }); }, [lastId]);
  useEffect(() => {
    if (find === null || find.trim().length < 2) return;
    const timer = setTimeout(async () => {
      let q = supabase().from('messages').select(MESSAGE_COLS).eq('conversation_id', id).is('deleted_at', null);
      for (const w of searchWords(find)) q = q.like('search_text', w);
      setResults((await q.order('created_at', { ascending: false }).limit(30)).data ?? []);
    }, 350);
    return () => clearTimeout(timer);
  }, [find, id]);

  async function insert(row: Omit<Partial<Message>, 'id'>) {
    const { data, error } = await supabase().from('messages').insert({ conversation_id: id, ...row }).select(MESSAGE_COLS).single();
    if (error) throw error;
    merge([data]);
  }
  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body) return;
    setText(''); setError(undefined);
    try { await insert({ body }); } catch (e) { setText(body); setError(explain(e as Error)); }
  }
  async function sendFile(file: File, kind?: 'audio', duration?: number) {
    setError(undefined);
    const { processMedia, upload, MediaError } = await import('@/lib/media');
    const prefix = `${id}/${meId}`;
    try {
      if (!kind && /^(image|video)\//.test(file.type)) {
        const m = await processMedia(file, 'chat', prefix, (s, r) => setStatus(`${s}${r !== undefined ? ` ${Math.round(r * 100)} %` : '…'}`));
        await insert({ kind: m.kind, attachment_path: m.path, attachment_mime: m.kind === 'image' ? 'image/webp' : m.path.endsWith('webm') ? 'video/webm' : 'video/mp4', attachment_size: m.size_bytes });
      } else {
        if (file.size > 25 * 1048576) throw new MediaError('Fichier trop lourd (25 Mo maximum).');
        setStatus('Envoi…');
        const type = file.type.split(';')[0]!;
        const ext = file.name.match(/\.(\w{1,5})$/)?.[1]?.toLowerCase() ?? 'bin';
        const path = await upload('chat', `${prefix}/${crypto.randomUUID()}.${ext}`, new Blob([file], { type }), (r) => setStatus(`Envoi ${Math.round(r * 100)} %`));
        await insert({ kind: kind ?? 'file', attachment_path: path, attachment_name: file.name.slice(0, 200), attachment_mime: type, attachment_size: file.size, duration_s: duration });
      }
    } catch (e) {
      setError(e instanceof MediaError ? e.message : explain(e as Error));
    }
    setStatus(undefined);
  }
  async function record() {
    setError(undefined);
    let stream: MediaStream;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch { setError('Micro indisponible. Autorisez-le dans les réglages du navigateur.'); return; }
    const mime = ['audio/webm;codecs=opus', 'audio/mp4'].find((m) => MediaRecorder.isTypeSupported(m));
    const r = new MediaRecorder(stream, { mimeType: mime, audioBitsPerSecond: 24_000 }); // voix claire, environ 180 Ko/min
    const parts: Blob[] = [], start = Date.now();
    let keep = true;
    const timer = setInterval(() => { const s = Math.floor((Date.now() - start) / 1000); setSeconds(s); if (s >= 300) r.stop(); }, 500);
    r.ondataavailable = (e) => parts.push(e.data);
    r.onstop = () => {
      clearInterval(timer); stream.getTracks().forEach((t) => t.stop()); setRec(undefined); setSeconds(0);
      const type = r.mimeType.split(';')[0]!;
      if (keep) void sendFile(new File(parts, `note-vocale.${type.includes('mp4') ? 'm4a' : 'webm'}`, { type }), 'audio', Math.max(1, Math.round((Date.now() - start) / 1000)));
    };
    r.start();
    setRec({ stop: () => r.stop(), cancel: () => { keep = false; r.stop(); } });
  }
  async function remove(m: Message) {
    const { data: path, error } = await supabase().rpc('delete_message', { p_message_id: m.id });
    if (error) { setError(explain(error)); return; }
    if (path) await supabase().storage.from('chat').remove([path, path.replace(/\.\w+$/, '-s.webp')]);
    merge([{ ...m, deleted_at: new Date().toISOString(), body: '', attachment_path: null }]);
  }
  async function loadOlder() {
    const { data } = await supabase().from('messages').select(MESSAGE_COLS).eq('conversation_id', id).lt('created_at', messages[0]!.created_at).order('created_at', { ascending: false }).limit(PAGE);
    if (data) { merge(data); setOlder(data.length === PAGE); }
  }

  const isOnline = online && Date.now() - new Date(online).getTime() < 180_000;
  const lastMine = messages.findLast((m) => m.sender_id === meId && !m.deleted_at)?.id;
  const readBy = (m: Message) => others.filter((o) => (reads[o.user_id] ?? '') >= m.created_at).length;

  const bubble = (m: Message) => {
    const mine = m.sender_id === meId, who = names[m.sender_id];
    return (
      <div className={`flex ${mine ? 'justify-end' : ''}`}>
        <div className={`max-w-[85%] rounded-2xl px-3 py-2 ${mine ? 'rounded-br-sm bg-foret text-white' : 'rounded-bl-sm border border-trait bg-carte'}`}>
          {!mine && !isDirect && <p className="text-sm font-bold text-vert-2">{who ? fullName(who) : 'Ancien membre'}</p>}
          {m.deleted_at ? <p className="italic opacity-75">Message supprimé</p> : <>
            {m.attachment_path && <Attachment m={m} />}
            {m.body && <p className="whitespace-pre-wrap break-words">{m.body}</p>}
          </>}
          <button type="button" disabled={!!m.deleted_at} onClick={() => setSelected(selected === m.id ? undefined : m.id)} aria-label={`Options du message de ${time(m.created_at)}`}
            className={`mt-0.5 flex w-full items-center justify-end gap-1 text-xs ${mine ? 'text-white/80' : 'text-gris'}`}>
            {time(m.created_at)}
            {mine && !m.deleted_at && (readBy(m) >= others.length && others.length > 0 ? <CheckCheck className="size-4 text-mais" aria-label="Lu" /> : <Check className="size-4" aria-label="Envoyé" />)}
          </button>
          {m.id === lastMine && !isDirect && readBy(m) > 0 && <p className="text-right text-xs text-white/80">Lu par {readBy(m)}</p>}
          {selected === m.id && !m.deleted_at && (
            <div className="pt-1">{mine
              ? <button type="button" className="btn-danger" onClick={() => { setSelected(undefined); void remove(m); }}>Supprimer pour tous</button>
              : <ReportButton type="message" id={m.id} />}</div>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="flex h-dvh flex-col lg:h-[calc(100dvh-3.6rem)]">
      <header className="flex items-center gap-1 border-b border-trait bg-carte px-1 py-1.5">
        <Link href="/messages" className="icon-btn" aria-label="Retour aux messages"><ChevronLeft /></Link>
        <Link href={titleHref} className="min-w-0 flex-1">
          <h1 className="truncate text-lg font-bold leading-tight">{title}</h1>
          <p className="truncate text-sm text-gris" suppressHydrationWarning>
            {isOnline ? <span className="font-semibold text-vert-2">En ligne</span> : online ? `Vu(e) ${ago(online)}` : subtitle}
          </p>
        </Link>
        <button type="button" className="icon-btn" aria-label={find === null ? 'Rechercher dans la conversation' : 'Fermer la recherche'} onClick={() => { setFind(find === null ? '' : null); setResults([]); }}>{find === null ? <Search /> : <X />}</button>
      </header>
      {listing && <Link href={`/marketplace/${listing.id}`} className="truncate border-b border-trait bg-mais-2 px-4 py-2 text-sm font-medium">Annonce : {listing.title}</Link>}
      {find !== null && <div className="border-b border-trait bg-carte p-2"><input type="search" autoFocus className="input" placeholder="Rechercher un mot" aria-label="Rechercher un mot" value={find} onChange={(e) => setFind(e.target.value)} /></div>}
      <div className="flex-1 overflow-y-auto overscroll-contain px-3 py-4">
        {find !== null && find.trim().length >= 2 ? (
          <ul className="space-y-3">{results.length === 0 && <li className="text-gris">Aucun message trouvé.</li>}{results.map((m) => <li key={m.id}><p className="text-center text-xs text-gris">{date(m.created_at)}</p>{bubble(m)}</li>)}</ul>
        ) : <>
          {older && <button type="button" className="btn-line mb-4 w-full" onClick={loadOlder}>Messages précédents</button>}
          {messages.length === 0 && <p className="py-10 text-center text-gris">Écrivez le premier message.</p>}
          <ol className="space-y-2" aria-live="polite">
            {messages.map((m, i) => (
              <li key={m.id}>
                {dayKey(m.created_at) !== dayKey(messages[i - 1]?.created_at ?? '') && <p className="py-2 text-center text-xs font-semibold text-gris">{date(m.created_at)}</p>}
                {bubble(m)}
              </li>
            ))}
          </ol>
          <div ref={end} />
        </>}
      </div>
      {error && <p role="alert" className="bg-terre-2 px-4 py-2 text-rouille">{error}</p>}
      {status && <p role="status" className="bg-mais-2 px-4 py-2 text-sm">{status}</p>}
      {!canWrite ? <p className="border-t border-trait bg-carte p-4 text-center text-gris">Vous ne pouvez pas écrire dans cette conversation.</p> : (
        <form onSubmit={send} className="flex items-end gap-1 border-t border-trait bg-carte p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          {rec ? <>
            <button type="button" className="icon-btn" onClick={rec.cancel} aria-label="Annuler l’enregistrement"><X /></button>
            <p role="status" className="flex min-h-11 flex-1 items-center gap-2 font-semibold text-rouille"><span className="size-3 animate-pulse rounded-full bg-terre" /> Enregistrement {Math.floor(seconds / 60)}:{String(seconds % 60).padStart(2, '0')}</p>
            <button type="button" className="btn-primary" onClick={rec.stop}><Square className="size-4 fill-current" /> Envoyer</button>
          </> : <>
            <label className="icon-btn cursor-pointer focus-within:outline-3 focus-within:outline-mais" aria-label="Joindre une photo, une vidéo ou un document">
              <Paperclip />
              <input type="file" className="sr-only" accept="image/*,video/*,.pdf,.doc,.docx,.xls,.xlsx,.txt,.csv" disabled={!!status} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void sendFile(f); }} />
            </label>
            <textarea rows={1} value={text} maxLength={4000} onChange={(e) => setText(e.target.value)} aria-label="Votre message" placeholder="Votre message" className="input field-sizing-content max-h-32 flex-1 resize-none"
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && matchMedia('(pointer: fine)').matches) { e.preventDefault(); void send(e); } }} />
            {text.trim()
              ? <button className="icon-btn bg-foret text-white hover:bg-foret-2" aria-label="Envoyer"><Send className="size-5" /></button>
              : <button type="button" className="icon-btn" aria-label="Enregistrer une note vocale" disabled={!!status} onClick={record}><Mic /></button>}
          </>}
        </form>
      )}
    </div>
  );
}
