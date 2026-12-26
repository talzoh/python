import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { BadgeCheck, ChevronLeft } from 'lucide-react';
import { fullName, mediaUrl } from '@/lib/format';
import { ORDER_STATUS } from '@/lib/labels';
import type { Enums } from '@/lib/database.types';

/** Marque AgroLink : une graine qui germe. */
export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className={`inline-flex items-center font-display text-xl font-extrabold tracking-tight ${light ? 'text-white' : 'text-vert'}`}>
      <svg viewBox="0 0 32 32" className="mr-2 size-8" aria-hidden="true">
        <rect width="32" height="32" rx="8" fill={light ? '#fff' : '#123c2a'} />
        <path d="M16 27V15" stroke="#f2b632" strokeWidth="2.6" strokeLinecap="round" />
        <path d="M16 17c0-6 3.500-10 10-10.500C26.500 13 22.500 17 16 17Z" fill="#8cc152" />
        <path d="M16 21c0-4.500-2.700-7.500-8.500-8C7.500 18 10.500 21 16 21Z" fill={light ? '#1d5a3f' : '#e6f2d6'} />
      </svg>
      <span>Agro<span className={light ? 'text-mais' : 'text-vert-2'}>Link</span></span>
    </span>
  );
}

type P = { first_name: string; last_name: string; avatar_path: string | null };
export function Avatar({ p, size = 40 }: { p: P; size?: number }) {
  const style = { width: size, height: size, fontSize: size * 0.38 };
  if (p.avatar_path) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={mediaUrl(p.avatar_path)} alt="" width={size} height={size} loading="lazy" style={style} className="shrink-0 rounded-full bg-pousse-2 object-cover" />;
  }
  return (
    <span aria-hidden="true" style={style} className="inline-flex shrink-0 items-center justify-center rounded-full bg-pousse-2 font-display font-bold text-vert">
      {(p.first_name[0] ?? '') + (p.last_name[0] ?? '')}
    </span>
  );
}

export function Name({ p, link = true }: { p: P & { id: string; verified_at: string | null }; link?: boolean }) {
  const inner = (
    <>
      <span className="break-words">{fullName(p)}</span>
      {p.verified_at && <BadgeCheck className="ml-1 inline size-4 shrink-0 align-[-2px] text-vert-2" aria-label="Compte vérifié" />}
    </>
  );
  return link ? <Link href={`/profil/${p.id}`} className="font-semibold hover:underline">{inner}</Link> : <span className="font-semibold">{inner}</span>;
}

export function PageTitle({ children, back, action }: { children: ReactNode; back?: string; action?: ReactNode }) {
  return (
    <div className="flex min-h-14 items-center gap-1 px-4 py-2 sm:px-0">
      {back && <Link href={back} className="icon-btn -ml-3" aria-label="Retour"><ChevronLeft /></Link>}
      <h1 className="min-w-0 flex-1 text-2xl font-bold">{children}</h1>
      {action}
    </div>
  );
}

export function Empty({ children, action }: { children: ReactNode; action?: ReactNode }) {
  return <div className="panel flex flex-col items-start gap-4 text-gris"><p className="max-w-prose">{children}</p>{action}</div>;
}

export function Tabs({ items, current, label }: { items: { href: string; label: string; key: string; badge?: number }[]; current: string; label: string }) {
  return (
    <nav aria-label={label} className="no-bar flex gap-1 overflow-x-auto border-b border-trait bg-carte px-2 sm:rounded-t-xl">
      {items.map((i) => (
        <Link key={i.key} href={i.href} aria-current={i.key === current ? 'page' : undefined}
          className="flex min-h-12 items-center gap-1.5 whitespace-nowrap border-b-3 border-transparent px-3 font-semibold text-gris aria-[current=page]:border-mais aria-[current=page]:text-vert">
          {i.label}{!!i.badge && <Badge n={i.badge} />}
        </Link>
      ))}
    </nav>
  );
}

const ORDER_TONE: Record<Enums<'order_status'>, string> = { en_attente: 'bg-mais-2 text-ocre', confirmee: 'bg-pousse-2 text-vert', livree: 'bg-foret-2 text-white', refusee: 'bg-terre-2 text-rouille', annulee: 'bg-terre-2 text-rouille' };
export const OrderTag = ({ status }: { status: Enums<'order_status'> }) => <span className={`tag shrink-0 ${ORDER_TONE[status]}`}>{ORDER_STATUS[status]}</span>;

export const Badge = ({ n }: { n: number }) => (
  <span className="inline-flex min-w-5 items-center justify-center rounded-full bg-terre px-1.5 text-xs font-bold leading-5 text-white">{n > 99 ? '99+' : n}</span>
);

export function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1 block font-medium">{label}</span>
      {children}
      {hint && <span className="mt-1 block text-sm text-gris">{hint}</span>}
    </label>
  );
}
export const Input = (p: ComponentProps<'input'>) => <input {...p} className={`input ${p.className ?? ''}`} />;
export const Textarea = (p: ComponentProps<'textarea'>) => <textarea rows={4} {...p} className={`input ${p.className ?? ''}`} />;
export function Select({ options, placeholder, ...p }: ComponentProps<'select'> & { options: Record<string, string> | [string, string][]; placeholder?: string }) {
  return (
    <select {...p} className={`input ${p.className ?? ''}`}>
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {(Array.isArray(options) ? options : Object.entries(options)).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );
}
export function Check({ label, hint, ...p }: ComponentProps<'input'> & { label: ReactNode; hint?: string }) {
  return (
    <label className="flex min-h-11 cursor-pointer items-start gap-3 py-2">
      <input type="checkbox" {...p} className="mt-0.5 size-5 shrink-0 accent-pousse" />
      <span>{label}{hint && <span className="block text-sm text-gris">{hint}</span>}</span>
    </label>
  );
}
