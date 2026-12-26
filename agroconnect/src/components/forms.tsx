'use client';
import { startTransition, useActionState, useEffect, useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { CircleCheck, TriangleAlert } from 'lucide-react';
import type { State } from '@/lib/errors';
import type { Region } from '@/lib/supabase/server';
import { Field, Input, Select } from './ui';

export function Notice({ state }: { state: State }) {
  if (!state?.error && !state?.ok) return null;
  return state.error
    ? <p role="alert" className="flex gap-2 rounded-lg bg-terre-2 p-3 text-rouille"><TriangleAlert className="size-5 shrink-0" />{state.error}</p>
    : <p role="status" className="flex gap-2 rounded-lg bg-pousse-2 p-3 text-vert"><CircleCheck className="size-5 shrink-0" />{state.ok}</p>;
}

/**
 * Formulaire relié à une action serveur. La saisie est conservée en cas d'erreur
 * (réseau faible) ; `resetOnOk` vide le formulaire après succès.
 */
export function ActionForm({ action, submit, children, className = 'space-y-4', resetOnOk, button = 'btn-primary w-full sm:w-auto', disabled }: {
  action: (s: State, f: FormData) => Promise<State>; submit: ReactNode; children?: ReactNode; className?: string; resetOnOk?: boolean; button?: string; disabled?: boolean;
}) {
  const [state, dispatch, pending] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok && resetOnOk) ref.current?.reset(); }, [state, resetOnOk]);
  return (
    <form ref={ref} action={dispatch} className={className}
      onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); startTransition(() => dispatch(f)); }}>
      {children}
      <Notice state={state} />
      <button className={button} disabled={pending || disabled}>{pending ? 'Envoi…' : submit}</button>
    </form>
  );
}

/** Action définitive en deux temps, sans boîte de dialogue bloquante. */
export function ConfirmButton({ action, label, confirm, yes = 'Oui', className = 'btn-danger', to, icon }: {
  action: () => Promise<State>; label: string; confirm: string; yes?: string; className?: string; to?: string; icon?: ReactNode;
}) {
  const [step, setStep] = useState<'idle' | 'ask' | 'run'>('idle');
  const [error, setError] = useState<string>();
  const router = useRouter();
  async function run() {
    setStep('run');
    try {
      const r = await action();
      if (r?.error) { setError(r.error); setStep('idle'); return; }
      if (to) router.push(to); else { setStep('idle'); router.refresh(); }
    } catch { setError('Connexion impossible. Réessayez.'); setStep('idle'); }
  }
  if (step === 'idle') return <>
    <button type="button" className={className} onClick={() => setStep('ask')} aria-label={icon ? label : undefined}>{icon ?? label}</button>
    {error && <span role="alert" className="text-sm text-rouille">{error}</span>}
  </>;
  return (
    <span className="inline-flex flex-wrap items-center gap-2" role="group" aria-label={confirm}>
      <span className="text-sm font-medium">{confirm}</span>
      <button type="button" className="btn-danger" disabled={step === 'run'} onClick={run}>{step === 'run' ? 'Un instant…' : yes}</button>
      <button type="button" className="btn-line" disabled={step === 'run'} onClick={() => setStep('idle')}>Non</button>
    </span>
  );
}

export function RegionFields({ regions, region, department, commune, required = true }: {
  regions: Region[]; region?: number | null; department?: number | null; commune?: string | null; required?: boolean;
}) {
  const [r, setR] = useState(String(region ?? ''));
  const departments = regions.find((x) => String(x.id) === r)?.departments ?? [];
  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <Field label="Région"><Select name="region_id" required={required} value={r} onChange={(e) => setR(e.target.value)} placeholder="Choisir" options={regions.map((x) => [String(x.id), x.name])} /></Field>
      <Field label="Département"><Select key={r} name="department_id" defaultValue={department ?? ''} disabled={!r} placeholder="Choisir" options={departments.map((d) => [String(d.id), d.name])} /></Field>
      <Field label="Commune ou village"><Input name="commune" maxLength={80} defaultValue={commune ?? ''} /></Field>
    </div>
  );
}

/** Liste de lignes de texte (étapes, matériel) */
export function LinesField({ name, label, placeholder, ordered }: { name: string; label: string; placeholder: string; ordered?: boolean }) {
  const [rows, setRows] = useState([0]);
  return (
    <fieldset>
      <legend className="mb-1 font-medium">{label}</legend>
      <div className="space-y-2">
        {rows.map((id, i) => (
          <div key={id} className="flex items-start gap-2">
            {ordered && <span className="mt-2 w-6 shrink-0 text-right font-display font-bold text-rouille">{i + 1}</span>}
            {ordered
              ? <textarea name={name} rows={2} maxLength={1000} className="input" placeholder={placeholder} aria-label={`${label} ${i + 1}`} />
              : <Input name={name} maxLength={200} placeholder={placeholder} aria-label={`${label} ${i + 1}`} />}
            {rows.length > 1 && <button type="button" className="icon-btn" aria-label={`Retirer la ligne ${i + 1}`} onClick={() => setRows(rows.filter((x) => x !== id))}>×</button>}
          </div>
        ))}
      </div>
      {rows.length < 40 && <button type="button" className="btn-soft mt-2" onClick={() => setRows([...rows, Math.max(...rows) + 1])}>Ajouter une ligne</button>}
    </fieldset>
  );
}
