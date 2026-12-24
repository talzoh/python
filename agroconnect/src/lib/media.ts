'use client';
import { supabase } from './supabase/client';
import type { Media } from './queries';

const MB = 1024 * 1024;
export const MAX_VIDEO_S = 180;
export class MediaError extends Error {}

const uid = () => crypto.randomUUID();
const toBlob = (c: HTMLCanvasElement, q: number) =>
  new Promise<Blob>((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new MediaError('Image illisible.'))), 'image/webp', q));

function draw(src: CanvasImageSource, w: number, h: number, max: number) {
  const r = Math.min(1, max / Math.max(w, h));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * r));
  c.height = Math.max(1, Math.round(h * r));
  c.getContext('2d')!.drawImage(src, 0, 0, c.width, c.height);
  return c;
}

/** Redessine l'image : réduit son poids et supprime les métadonnées (dont la position GPS). */
export async function compressImage(file: File, max = 1280) {
  let bmp: ImageBitmap;
  try {
    bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  } catch {
    throw new MediaError(`« ${file.name} » n’est pas une image lisible.`);
  }
  const full = draw(bmp, bmp.width, bmp.height, max);
  const small = draw(bmp, bmp.width, bmp.height, 480);
  bmp.close();
  return { full: await toBlob(full, 0.75), thumb: await toBlob(small, 0.65), width: full.width, height: full.height };
}

async function videoInfo(file: Blob) {
  const url = URL.createObjectURL(file);
  try {
    const v = document.createElement('video');
    v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = url;
    await new Promise<void>((ok, ko) => { v.onloadeddata = () => ok(); v.onerror = () => ko(new MediaError('Vidéo illisible sur ce téléphone.')); });
    if (Number.isFinite(v.duration) && v.duration > 0.6) {
      await new Promise<void>((ok) => { v.onseeked = () => ok(); v.currentTime = Math.min(1, v.duration / 2); setTimeout(ok, 3000); });
    }
    return { poster: await toBlob(draw(v, v.videoWidth, v.videoHeight, 640), 0.65), duration: v.duration, width: v.videoWidth, height: v.videoHeight };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** Compression sur le téléphone (WebCodecs, accéléré matériellement). Chargée uniquement à la demande. */
async function compressVideo(file: File, onProgress: (p: number) => void): Promise<Blob> {
  if (!('VideoEncoder' in window)) return file;
  try {
    const m = await import('mediabunny');
    const input = new m.Input({ source: new m.BlobSource(file), formats: m.ALL_FORMATS });
    const track = await input.getPrimaryVideoTrack();
    if (!track) return file;
    const [dw, dh] = [await track.getDisplayWidth(), await track.getDisplayHeight()];
    const scale = Math.min(1, 640 / Math.max(dw, dh));
    const width = Math.round((dw * scale) / 2) * 2, height = Math.round((dh * scale) / 2) * 2;
    const h264 = await m.canEncodeVideo('avc', { width, height, bitrate: 900_000 });
    const output = new m.Output({ format: h264 ? new m.Mp4OutputFormat({ fastStart: 'in-memory' }) : new m.WebMOutputFormat(), target: new m.BufferTarget() });
    const conv = await m.Conversion.init({
      input, output,
      video: { width, height, fit: 'contain', bitrate: 900_000, frameRate: 30, codec: h264 ? 'avc' : 'vp8', forceTranscode: true },
      audio: { bitrate: 64_000 },
    });
    // On garde l'original plutôt que de perdre l'image ou le son en silence
    if (!conv.isValid || conv.discardedTracks.some((t) => t.track.type !== 'subtitle')) return file;
    conv.onProgress = onProgress;
    await conv.execute();
    const buf = (output.target as InstanceType<typeof m.BufferTarget>).buffer;
    if (!buf || buf.byteLength >= file.size) return file;
    return new Blob([buf], { type: h264 ? 'video/mp4' : 'video/webm' });
  } catch (e) {
    console.warn('Compression vidéo impossible, envoi de l’original', e);
    return file;
  }
}

/** Envoi reprenable (TUS) au-delà de 6 Mo : une coupure réseau ne fait pas tout recommencer. */
export async function upload(bucket: string, path: string, body: Blob, onProgress?: (p: number) => void) {
  const sb = supabase();
  if (body.size <= 6 * MB) {
    const { error } = await sb.storage.from(bucket).upload(path, body, { contentType: body.type, cacheControl: '31536000' });
    if (error) throw new MediaError(`Envoi impossible : ${/mime/i.test(error.message) ? 'type de fichier non accepté.' : /size/i.test(error.message) ? 'fichier trop lourd.' : 'vérifiez votre connexion.'}`);
    return path;
  }
  const { data } = await sb.auth.getSession();
  const tus = await import('tus-js-client');
  await new Promise<void>((ok, ko) => {
    new tus.Upload(body, {
      endpoint: `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/upload/resumable`,
      retryDelays: [0, 2000, 5000, 10000, 20000, 30000],
      headers: { authorization: `Bearer ${data.session?.access_token}`, apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! },
      uploadDataDuringCreation: true, removeFingerprintOnSuccess: true, chunkSize: 6 * MB,
      metadata: { bucketName: bucket, objectName: path, contentType: body.type, cacheControl: '31536000' },
      onProgress: (sent, total) => onProgress?.(sent / total),
      onSuccess: () => ok(),
      onError: () => ko(new MediaError('Envoi interrompu. Vérifiez votre connexion et réessayez.')),
    }).start();
  });
  return path;
}

export type Progress = (label: string, ratio?: number) => void;

/** Prépare puis envoie une photo ou une vidéo dans `prefix/`. */
export async function processMedia(file: File, bucket: string, prefix: string, onProgress: Progress = () => {}): Promise<Media> {
  const id = uid();
  if (file.type.startsWith('image/')) {
    if (file.size > 40 * MB) throw new MediaError('Photo trop lourde (40 Mo maximum).');
    onProgress('Préparation');
    const img = await compressImage(file);
    onProgress('Envoi');
    const [path, thumb_path] = await Promise.all([
      upload(bucket, `${prefix}/${id}.webp`, img.full),
      upload(bucket, `${prefix}/${id}-s.webp`, img.thumb),
    ]);
    return { kind: 'image', path, thumb_path, width: img.width, height: img.height, size_bytes: img.full.size };
  }
  if (file.type.startsWith('video/')) {
    if (file.size > 500 * MB) throw new MediaError('Vidéo trop lourde.');
    onProgress('Préparation');
    const info = await videoInfo(file);
    if (Number.isFinite(info.duration) && info.duration > MAX_VIDEO_S + 1) throw new MediaError('Vidéo trop longue : 3 minutes maximum.');
    const out = await compressVideo(file, (p) => onProgress('Compression', p));
    const limit = bucket === 'chat' ? 25 : 50;
    if (out.size > limit * MB) throw new MediaError(`Vidéo trop lourde : ${limit} Mo maximum après compression.`);
    const type = out.type.split(';')[0]!;
    if (type !== 'video/mp4' && type !== 'video/webm') throw new MediaError('Format vidéo non accepté sur ce téléphone. Utilisez une vidéo MP4.');
    const clean = new Blob([out], { type });
    onProgress('Envoi', 0);
    const thumb_path = await upload(bucket, `${prefix}/${id}-s.webp`, info.poster);
    const path = await upload(bucket, `${prefix}/${id}.${type === 'video/webm' ? 'webm' : 'mp4'}`, clean, (p) => onProgress('Envoi', p));
    return { kind: 'video', path, thumb_path, width: info.width, height: info.height, size_bytes: clean.size };
  }
  throw new MediaError('Choisissez une photo ou une vidéo.');
}
