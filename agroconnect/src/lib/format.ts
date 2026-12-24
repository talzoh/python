export const xof = (n: number) => `${new Intl.NumberFormat('fr-FR').format(n)} FCFA`;
export const num = (n: number) => new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 }).format(n);
export const count = (n: number) => new Intl.NumberFormat('fr-FR', { notation: 'compact' }).format(n);
export const plural = (n: number, word: string) => `${count(n)} ${word}${n >= 2 ? 's' : ''}`;
/** « 2 têtes », « 500 kg » */
export const qty = (n: number, unit: string) => `${num(n)} ${unit}${n >= 2 && /^(tonne|sac|pièce|tête|litre|bidon|caisse|botte|lot)$/.test(unit) ? 's' : ''}`;

/** Heure du Sénégal (UTC) partout : même rendu sur le serveur et le téléphone. */
export const date = (d: string) => new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Africa/Dakar' });
export const time = (d: string) => new Date(d).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', timeZone: 'Africa/Dakar' });
export const dayKey = (d: string) => d.slice(0, 10);

export function ago(d: string) {
  const s = Math.max(0, (Date.now() - new Date(d).getTime()) / 1000);
  if (s < 60) return 'à l’instant';
  if (s < 3600) return `${Math.floor(s / 60)} min`;
  if (s < 86400) return `${Math.floor(s / 3600)} h`;
  if (s < 604800) return `${Math.floor(s / 86400)} j`;
  return date(d);
}
export const bytes = (n: number) => (n < 1048576 ? `${Math.max(1, Math.round(n / 1024))} Ko` : `${(n / 1048576).toFixed(1).replace('.', ',')} Mo`);
export const fullName = (p: { first_name: string; last_name: string }) => `${p.first_name} ${p.last_name}`;

const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const mediaUrl = (path: string) => `${base}/storage/v1/object/public/media/${path}`;

/** Même normalisation que private.norm() côté base, plus échappement des jokers LIKE. */
export const searchWords = (q: string) =>
  q.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/\s+/).filter(Boolean).slice(0, 6)
    .map((w) => `%${w.replace(/[\\%_]/g, (c) => `\\${c}`)}%`);

/** N'autorise que les redirections internes. */
export const safeNext = (v: unknown) => (typeof v === 'string' && /^\/(?![/\\])/.test(v) ? v : '/');
export const isUuid = (v: string) => /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
