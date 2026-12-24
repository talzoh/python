'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { createPost } from '@/actions/social';
import type { Post } from '@/lib/queries';
import { fullName } from '@/lib/format';
import { POST_KINDS } from '@/lib/labels';
import { ActionForm } from './forms';
import { MediaPicker } from './media';
import { Field, Select, Textarea } from './ui';

const DRAFT = 'agroconnect:brouillon';
const KINDS = (['actualite', 'question', 'conseil', 'recolte', 'elevage'] as const);

export function Composer({ categories, shared, kind: initialKind }: { categories: [string, string][]; shared: Post | null; kind: 'actualite' | 'question' }) {
  const [busy, setBusy] = useState(false);
  const [kind, setKind] = useState<string>(initialKind);
  const text = useRef<HTMLTextAreaElement>(null);
  // Brouillon conservé sur le téléphone : une coupure ne fait pas perdre le texte
  useEffect(() => {
    if (shared || !text.current) return;
    // Un texte tapé avant la fin du chargement (réseau lent) prime sur l'ancien brouillon
    if (text.current.value) localStorage.setItem(DRAFT, text.current.value);
    else text.current.value = localStorage.getItem(DRAFT) ?? '';
  }, [shared]);
  return (
    <div className="panel">
      <ActionForm disabled={busy} submit={busy ? 'Fichiers en cours d’envoi…' : 'Publier'} button="btn-primary w-full" action={async (s, f) => {
        // En cas de succès l'action redirige : on n'efface le brouillon qu'à ce moment
        try { return await createPost(s, f); } catch (e) { if (!shared && String((e as { digest?: string }).digest).startsWith('NEXT_REDIRECT')) localStorage.removeItem(DRAFT); throw e; }
      }}>
        {shared
          ? <><input type="hidden" name="shared_post_id" value={shared.id} /><input type="hidden" name="kind" value="actualite" /></>
          : <fieldset><legend className="mb-2 font-medium">Type de publication</legend>
              <div className="flex flex-wrap gap-2">{KINDS.map((k) => (
                <label key={k} className={`chip cursor-pointer focus-within:outline-3 focus-within:outline-mais ${kind === k ? 'chip-on' : ''}`}><input type="radio" name="kind" value={k} checked={kind === k} onChange={() => setKind(k)} className="sr-only" />{POST_KINDS[k]}</label>
              ))}
              <Link href="/formations/nouvelle" className="chip">Tutoriel</Link></div>
            </fieldset>}
        <Field label={shared ? 'Votre commentaire (facultatif)' : kind === 'question' ? 'Votre question' : 'Votre texte'}>
          <Textarea name="body" rows={5} maxLength={5000} ref={text} onChange={(e) => { if (!shared) localStorage.setItem(DRAFT, e.target.value); }}
            placeholder={kind === 'question' ? 'Décrivez la culture ou l’animal, les symptômes, et ce que vous avez déjà essayé.' : undefined} />
        </Field>
        {shared && <div className="rounded-lg border border-trait bg-fond p-3"><p className="font-semibold">{fullName(shared.author)}</p><p className="line-clamp-4 text-gris">{shared.tutorial?.title ?? shared.body}</p></div>}
        {!shared && <>
          <MediaPicker max={10} onBusy={setBusy} />
          <Field label="Catégorie (facultatif)"><Select name="category_id" placeholder="Aucune" options={categories} /></Field>
        </>}
      </ActionForm>
    </div>
  );
}
