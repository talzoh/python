'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { CircleCheck } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { explain } from '@/lib/errors';
import { ago } from '@/lib/format';
import type { Person } from '@/lib/queries';
import { setHidden } from '@/actions/admin';
import { useApp } from './app-context';
import { ConfirmButton } from './forms';
import { ReportButton, useAuthGate } from './social-actions';
import { Avatar, Name } from './ui';

export type Comment = { id: string; parent_id: string | null; body: string; created_at: string; hidden_at: string | null; author: Person };

function Editor({ postId, parentId, onDone, autoFocus }: { postId: string; parentId?: string; onDone?: () => void; autoFocus?: boolean }) {
  const { t } = useApp();
  const gate = useAuthGate();
  const router = useRouter();
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  async function send(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim() || !gate()) return;
    setBusy(true);
    const { error } = await supabase().from('comments').insert({ post_id: postId, parent_id: parentId ?? null, body: body.trim() });
    setBusy(false);
    if (error) { setError(explain(error)); return; }
    setBody(''); setError(undefined); onDone?.(); router.refresh();
  }
  return (
    <form onSubmit={send} className="space-y-2">
      <textarea className="input" rows={2} maxLength={2000} value={body} onChange={(e) => setBody(e.target.value)} autoFocus={autoFocus}
        aria-label={parentId ? 'Votre réponse' : 'Votre commentaire'} placeholder={parentId ? 'Votre réponse' : 'Partagez votre expérience ou répondez'} />
      {error && <p role="alert" className="text-sm text-rouille">{error}</p>}
      <button className="btn-primary" disabled={busy || !body.trim()}>{busy ? 'Envoi…' : parentId ? t('Répondre') : t('Commenter')}</button>
    </form>
  );
}

export function Comments({ postId, comments, isQuestion, postAuthor, accepted }: {
  postId: string; comments: Comment[]; isQuestion: boolean; postAuthor: string; accepted: string | null;
}) {
  const { meId, staff, t } = useApp();
  const router = useRouter();
  const [replyTo, setReplyTo] = useState<string>();
  const [error, setError] = useState<string>();

  async function accept(id: string | null) {
    const { error } = await supabase().from('posts').update({ accepted_comment_id: id }).eq('id', postId);
    if (error) setError(explain(error)); else router.refresh();
  }
  const row = (c: Comment, reply: boolean) => {
    const best = c.id === accepted;
    const link = 'min-h-9 text-sm font-semibold text-gris hover:text-vert';
    return (
      <div className={`flex gap-3 ${best ? 'rounded-lg bg-pousse-2 p-3' : ''}`}>
        <Avatar p={c.author} size={reply ? 30 : 38} />
        <div className="min-w-0 flex-1">
          <p className="leading-snug"><Name p={c.author} /> <time className="text-sm text-gris" dateTime={c.created_at} suppressHydrationWarning>{ago(c.created_at)}</time></p>
          {best && <p className="flex items-center gap-1 text-sm font-semibold text-vert-2"><CircleCheck className="size-4" /> Réponse retenue</p>}
          {c.hidden_at && <p className="text-sm text-rouille">Masqué par la modération</p>}
          <p className="whitespace-pre-wrap break-words">{c.body}</p>
          <div className="flex flex-wrap items-center gap-x-4">
            <button type="button" className={link} onClick={() => setReplyTo(replyTo === c.id ? undefined : c.id)}>{t('Répondre')}</button>
            {isQuestion && postAuthor === meId && !reply && <button type="button" className={link} onClick={() => accept(best ? null : c.id)}>{best ? 'Ne plus retenir' : 'Retenir cette réponse'}</button>}
            {c.author.id === meId
              ? <ConfirmButton className={link} label={t('Supprimer')} confirm="Supprimer ?" action={async () => {
                  const { error } = await supabase().from('comments').delete().eq('id', c.id);
                  return error ? { error: explain(error) } : null;
                }} />
              : <ReportButton type="comment" id={c.id} className={link}>Signaler</ReportButton>}
            {staff && <ConfirmButton className={link} label={c.hidden_at ? 'Rétablir' : 'Masquer'} confirm="Confirmer ?" action={() => {
              const f = new FormData(); f.set('id', c.id); f.set('type', 'comment'); f.set('value', String(!c.hidden_at)); return setHidden(null, f);
            }} />}
          </div>
          {replyTo === c.id && <div className="mt-2"><Editor postId={postId} parentId={c.id} autoFocus onDone={() => setReplyTo(undefined)} /></div>}
        </div>
      </div>
    );
  };
  const roots = comments.filter((c) => !c.parent_id).sort((a, b) => Number(b.id === accepted) - Number(a.id === accepted));
  return (
    <section id="commentaires" className="panel mt-3 space-y-5">
      <h2 className="text-lg font-bold">{isQuestion ? 'Réponses' : 'Commentaires'}</h2>
      <Editor postId={postId} />
      {error && <p role="alert" className="text-rouille">{error}</p>}
      {roots.length === 0 && <p className="text-gris">{isQuestion ? 'Personne n’a encore répondu. Votre expérience peut aider.' : 'Aucun commentaire pour le moment.'}</p>}
      <ul className="space-y-5">
        {roots.map((c) => (
          <li key={c.id}>
            {row(c, false)}
            {comments.some((r) => r.parent_id === c.id) && (
              <ul className="ml-5 mt-3 space-y-3 border-l-2 border-trait pl-4">
                {comments.filter((r) => r.parent_id === c.id).map((r) => <li key={r.id}>{row(r, true)}</li>)}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </section>
  );
}
