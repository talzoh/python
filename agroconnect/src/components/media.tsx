'use client';
import { useState } from 'react';
import { ImagePlus, Play, X } from 'lucide-react';
import type { Media } from '@/lib/queries';
import { bytes, mediaUrl } from '@/lib/format';
import { supabase } from '@/lib/supabase/client';
import { useApp } from './app-context';

type Item = { key: string; name: string; status: string; ratio?: number; error?: string; media?: Media };

/** Sélection, compression et envoi des fichiers ; le résultat part dans un champ caché « media ». */
export function MediaPicker({ max, initial = [], onBusy }: { max: number; initial?: Media[]; onBusy?: (b: boolean) => void }) {
  const { meId } = useApp();
  const [items, setItems] = useState<Item[]>(initial.map((m) => ({ key: m.path, name: '', status: '', media: m })));
  const patch = (key: string, p: Partial<Item>) => setItems((l) => l.map((i) => (i.key === key ? { ...i, ...p } : i)));

  async function add(files: File[]) {
    const { processMedia, MediaError } = await import('@/lib/media');
    const batch = files.slice(0, max - items.length).map((file) => ({ file, key: crypto.randomUUID() }));
    setItems((l) => [...l, ...batch.map(({ file, key }) => ({ key, name: file.name, status: 'En attente' }))]);
    onBusy?.(true);
    // Un fichier à la fois : ménage la mémoire et la connexion des téléphones modestes
    for (const { file, key } of batch) {
      try {
        const media = await processMedia(file, 'media', meId!, (status, ratio) => patch(key, { status, ratio }));
        patch(key, { media, status: '' });
      } catch (e) {
        patch(key, { error: e instanceof MediaError ? e.message : 'Envoi impossible. Vérifiez votre connexion.' });
      }
    }
    onBusy?.(false);
  }
  function remove(i: Item) {
    setItems((l) => l.filter((x) => x.key !== i.key));
    // Les fichiers déjà rattachés à une annonce sont nettoyés par le serveur à l'enregistrement
    if (i.media && !initial.includes(i.media)) void supabase().storage.from('media').remove([i.media.path, i.media.thumb_path].filter((p): p is string => !!p));
  }
  const ready = items.flatMap((i) => (i.media ? [{ kind: i.media.kind, path: i.media.path, thumb_path: i.media.thumb_path, width: i.media.width, height: i.media.height, size_bytes: i.media.size_bytes }] : []));
  return (
    <div>
      <input type="hidden" name="media" value={JSON.stringify(ready)} />
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-4">
        {items.map((i) => (
          <li key={i.key} className="relative aspect-square overflow-hidden rounded-lg border border-trait bg-fond">
            {i.media ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={mediaUrl(i.media.thumb_path ?? i.media.path)} alt="" className="size-full object-cover" />
            ) : (
              <div className={`flex size-full flex-col justify-end p-2 text-xs ${i.error ? 'text-rouille' : 'text-gris'}`} role="status">
                {i.error ?? <>{i.status}{i.ratio !== undefined && ` ${Math.round(i.ratio * 100)} %`}<progress className="mt-1 h-1.5 w-full accent-pousse" value={i.ratio} /></>}
              </div>
            )}
            {i.media?.kind === 'video' && <Play className="absolute bottom-1 left-1 size-6 rounded-full bg-black/60 p-1 text-white" />}
            {(i.media || i.error) && <button type="button" onClick={() => remove(i)} aria-label="Retirer ce fichier" className="absolute right-1 top-1 rounded-full bg-black/60 p-2 text-white"><X className="size-4" /></button>}
          </li>
        ))}
        {items.length < max && (
          <li className="aspect-square">
            <label className="flex size-full cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-champ p-1 text-center text-sm font-medium text-vert focus-within:outline-3 focus-within:outline-mais hover:bg-pousse-2">
              <ImagePlus /> Photo ou vidéo
              <input type="file" multiple accept="image/*,video/*" className="sr-only" onChange={(e) => { void add([...(e.target.files ?? [])]); e.target.value = ''; }} />
            </label>
          </li>
        )}
      </ul>
      <p className="mt-2 text-sm text-gris">{max} fichiers maximum, vidéos de 3 minutes. Tout est allégé sur votre téléphone avant l’envoi.</p>
    </div>
  );
}

export function Photo({ m, className = '', full = false, alt = '' }: { m: Media; className?: string; full?: boolean; alt?: string }) {
  const { eco } = useApp();
  const thumb = m.thumb_path ? mediaUrl(m.thumb_path) : undefined;
  const useThumb = (eco || !full) && thumb;
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={useThumb ? thumb : mediaUrl(m.path)} srcSet={!useThumb && thumb ? `${thumb} 480w, ${mediaUrl(m.path)} ${m.width ?? 1280}w` : undefined}
      sizes="(max-width: 640px) 100vw, 640px" width={m.width ?? undefined} height={m.height ?? undefined} loading="lazy" decoding="async" alt={alt} className={className} />
  );
}

/** Rien n'est téléchargé avant l'appui sur lecture ; le poids est annoncé. */
export function VideoPlayer({ src, poster, size, className = '' }: { src: string; poster?: string; size?: number | null; className?: string }) {
  const [on, setOn] = useState(false);
  if (on) return <video src={src} poster={poster} controls autoPlay playsInline className={`bg-black object-contain ${className}`} />;
  return (
    <button type="button" onClick={() => setOn(true)} className={`relative block bg-foret ${className}`} aria-label={`Lire la vidéo${size ? ` (${bytes(size)})` : ''}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {poster && <img src={poster} alt="" loading="lazy" className="size-full object-cover opacity-90" />}
      <span className="absolute inset-0 m-auto flex size-16 items-center justify-center rounded-full bg-mais text-[#17231c]"><Play className="ml-1 size-7 fill-current" /></span>
      {!!size && <span className="absolute bottom-2 right-2 rounded bg-black/70 px-2 py-0.5 text-sm text-white">{bytes(size)}</span>}
    </button>
  );
}

export function Gallery({ media, alt = '' }: { media: Media[]; alt?: string }) {
  if (!media.length) return null;
  const first = media[0]!;
  // Ratio réservé d'avance : pas de saut de mise en page pendant le chargement
  const ratio = Math.min(1.8, Math.max(0.8, (first.width ?? 4) / (first.height ?? 3)));
  return (
    <div className="no-bar flex snap-x snap-mandatory gap-1 overflow-x-auto bg-fond" role={media.length > 1 ? 'group' : undefined} aria-label={media.length > 1 ? `${media.length} fichiers, faites défiler` : undefined} tabIndex={media.length > 1 ? 0 : undefined}>
      {media.map((m, i) => (
        <div key={m.path} className={`relative shrink-0 snap-center ${media.length > 1 ? 'w-[92%]' : 'w-full'}`} style={{ aspectRatio: ratio }}>
          {m.kind === 'image'
            ? <Photo m={m} full alt={alt ? `${alt} (${i + 1})` : ''} className="size-full object-cover" />
            : <VideoPlayer src={mediaUrl(m.path)} poster={m.thumb_path ? mediaUrl(m.thumb_path) : undefined} size={m.size_bytes} className="size-full" />}
          {media.length > 1 && <span className="absolute right-2 top-2 rounded bg-black/60 px-2 py-0.5 text-sm text-white">{i + 1}/{media.length}</span>}
        </div>
      ))}
    </div>
  );
}
