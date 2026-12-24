'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Bookmark, CircleCheck, Ellipsis, Heart, MessageCircle, Share2 } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { explain } from '@/lib/errors';
import type { Post, PostBase } from '@/lib/queries';
import { ago, count, xof } from '@/lib/format';
import { catName } from '@/lib/i18n';
import { POST_KINDS } from '@/lib/labels';
import { deletePost } from '@/actions/social';
import { setHidden } from '@/actions/admin';
import { useApp } from './app-context';
import { Avatar, Name } from './ui';
import { Gallery } from './media';
import { ConfirmButton } from './forms';
import { ReportButton, useAuthGate } from './social-actions';

const KIND_STYLE: Partial<Record<PostBase['kind'], string>> = {
  question: 'bg-mais-2 text-[#6b4a00]', recolte: 'bg-mais-2 text-[#6b4a00]', tutoriel: 'bg-pousse-2 text-foret', conseil: 'bg-pousse-2 text-foret', elevage: 'bg-terre-2 text-terre',
};

function Head({ p, children }: { p: PostBase; children?: React.ReactNode }) {
  const { lang } = useApp();
  const place = [p.author.commune, p.author.region?.name].filter(Boolean).join(', ');
  return (
    <div className="flex items-start gap-3">
      <Avatar p={p.author} size={44} />
      <div className="min-w-0 flex-1 leading-snug">
        <Name p={p.author} />
        <p className="text-sm text-gris">
          {place && `${place}, `}<Link href={`/p/${p.id}`} className="hover:underline"><time dateTime={p.created_at} suppressHydrationWarning>{ago(p.created_at)}</time></Link>{p.edited_at && ', modifiée'}
        </p>
        {(p.kind !== 'actualite' || p.category) && (
          <p className="mt-1 flex flex-wrap gap-1.5">
            {p.kind !== 'actualite' && <span className={`tag ${KIND_STYLE[p.kind]}`}>{POST_KINDS[p.kind]}</span>}
            {p.category && <Link href={`/communaute?categorie=${p.category.id}`} className="tag bg-fond text-gris hover:underline">{catName(p.category, lang)}</Link>}
          </p>
        )}
      </div>
      {children}
    </div>
  );
}

function Body({ p, full }: { p: PostBase; full?: boolean }) {
  const [open, setOpen] = useState(!!full);
  const long = p.body.length > 420;
  return <>
    {p.tutorial && !full && <h3 className="text-lg font-bold leading-snug"><Link href={`/p/${p.id}`} className="hover:underline">{p.tutorial.title}</Link></h3>}
    {p.body && (
      <p className="whitespace-pre-wrap break-words leading-relaxed">
        {open || !long ? p.body : `${p.body.slice(0, 380).trimEnd()}… `}
        {!open && long && <button type="button" className="font-semibold text-foret-2 underline" onClick={() => setOpen(true)}>Lire la suite</button>}
      </p>
    )}
    {p.tutorial && !full && (
      <p className="text-sm text-gris">{p.tutorial.steps.length} étape{p.tutorial.steps.length > 1 ? 's' : ''}{p.tutorial.cost_xof !== null && `, coût estimé ${xof(p.tutorial.cost_xof)}`}</p>
    )}
  </>;
}

export function PostCard({ post, full, onRemoved }: { post: Post; full?: boolean; onRemoved?: (id: string) => void }) {
  const { t, meId, staff } = useApp();
  const gate = useAuthGate();
  const router = useRouter();
  const [liked, setLiked] = useState(!!post.liked?.length);
  const [saved, setSaved] = useState(!!post.saved?.length);
  const [likes, setLikes] = useState(post.likes_count);
  const [menu, setMenu] = useState(false);
  const [share, setShare] = useState(false);
  const [note, setNote] = useState<string>();
  const mine = post.author_id === meId;

  async function toggle(table: 'post_likes' | 'post_saves', on: boolean) {
    if (!gate()) return;
    const apply = (v: boolean) => {
      if (table === 'post_likes') { setLiked(v); setLikes((n) => n + (v ? 1 : -1)); } else setSaved(v);
    };
    apply(!on); // affichage immédiat, annulé si l'envoi échoue
    const q = supabase().from(table);
    const { error } = on ? await q.delete().eq('post_id', post.id).eq('user_id', meId!) : await q.insert({ post_id: post.id });
    if (error && error.code !== '23505') { apply(on); setNote(explain(error)); }
  }
  async function external() {
    const url = `${location.origin}/p/${post.id}`;
    const text = post.tutorial?.title ?? (post.body.slice(0, 120) || 'Publication Agro’Connect');
    try {
      if (navigator.share) await navigator.share({ title: 'Agro’Connect', text, url });
      else { await navigator.clipboard.writeText(url); setNote('Lien copié.'); }
    } catch { /* partage annulé par l'utilisateur */ }
  }
  const action = 'flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg text-sm font-semibold text-gris hover:bg-fond';

  return (
    <article className="border-y border-trait bg-white sm:rounded-xl sm:border" aria-label={`Publication de ${post.author.first_name} ${post.author.last_name}`}>
      <div className="space-y-3 p-4">
        <Head p={post}>
          <button type="button" className="icon-btn -mr-2 -mt-1" aria-expanded={menu} aria-label="Options de la publication" onClick={() => setMenu(!menu)}><Ellipsis /></button>
        </Head>
        {menu && (
          <div className="flex flex-wrap gap-2 rounded-lg bg-fond p-2">
            {mine && !post.is_share && <Link href={`/p/${post.id}/modifier`} className="btn-line">Modifier</Link>}
            {mine && <ConfirmButton action={async () => { const r = await deletePost(post.id); if (!r?.error) onRemoved?.(post.id); return r; }} label={t('Supprimer')} confirm="Supprimer cette publication ?" to={full ? '/' : undefined} />}
            {!mine && <ReportButton type="post" id={post.id} />}
            {staff && <ConfirmButton label={post.hidden_at ? 'Rétablir' : 'Masquer (modération)'} confirm="Confirmer ?" action={async () => {
              const f = new FormData(); f.set('id', post.id); f.set('type', 'post'); f.set('value', String(!post.hidden_at));
              const r = await setHidden(null, f); router.refresh(); return r;
            }} />}
          </div>
        )}
        {post.hidden_at && <p className="rounded-lg bg-terre-2 p-2 text-sm text-terre">Masquée par la modération : visible seulement par son auteur et l’équipe.</p>}
        <Body p={post} full={full} />
        {post.is_share && (post.shared ? (
          <div className="overflow-hidden rounded-lg border border-trait">
            <div className="space-y-2 p-3"><Head p={post.shared} /><Body p={post.shared} /></div>
            <Gallery media={post.shared.media} />
          </div>
        ) : <p className="rounded-lg bg-fond p-3 text-gris">La publication d’origine n’est plus disponible.</p>)}
      </div>
      <Gallery media={post.media} alt={`Photo de ${post.author.first_name}`} />
      {post.kind === 'question' && post.accepted_comment_id && !full && (
        <Link href={`/p/${post.id}`} className="flex items-center gap-2 px-4 pt-3 text-sm font-semibold text-foret-2"><CircleCheck className="size-4" /> Une réponse a été retenue</Link>
      )}
      <div className="flex gap-1 px-2 py-1.5">
        <button type="button" className={`${action} ${liked ? 'text-terre' : ''}`} aria-pressed={liked} aria-label={`${t('J’aime')} (${likes})`} onClick={() => toggle('post_likes', liked)}>
          <Heart className={`size-5 ${liked ? 'fill-current' : ''}`} /> {count(likes)}
        </button>
        <Link href={`/p/${post.id}#commentaires`} className={action} aria-label={`${t('Commenter')} (${post.comments_count})`}><MessageCircle className="size-5" /> {count(post.comments_count)}</Link>
        <button type="button" className={action} aria-expanded={share} aria-label={`${t('Partager')} (${post.shares_count})`} onClick={() => setShare(!share)}><Share2 className="size-5" /> {count(post.shares_count)}</button>
        <button type="button" className={`${action} ${saved ? 'text-foret' : ''}`} aria-pressed={saved} aria-label={t('Enregistrer')} onClick={() => toggle('post_saves', saved)}><Bookmark className={`size-5 ${saved ? 'fill-current' : ''}`} /></button>
      </div>
      {share && (
        <div className="flex flex-wrap gap-2 border-t border-trait p-3">
          <Link href={`/publier?partage=${post.is_share && post.shared ? post.shared.id : post.id}`} className="btn-soft">Partager sur mon fil</Link>
          <button type="button" className="btn-line" onClick={external}>WhatsApp, SMS, lien…</button>
        </div>
      )}
      {note && <p role="status" className="px-4 pb-3 text-sm text-terre">{note}</p>}
    </article>
  );
}
