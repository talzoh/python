'use client';
import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { supabase } from '@/lib/supabase/client';
import { PERSON, type Person } from '@/lib/queries';
import { fullName, searchWords } from '@/lib/format';
import { ACCOUNT_TYPES } from '@/lib/labels';
import { useApp } from './app-context';
import { Avatar, Field, Input } from './ui';

export function MemberPicker({ exclude = [] }: { exclude?: string[] }) {
  const { meId } = useApp();
  const [q, setQ] = useState('');
  const [found, setFound] = useState<Person[]>([]);
  const [picked, setPicked] = useState<Person[]>([]);
  useEffect(() => {
    if (q.trim().length < 2) return;
    const timer = setTimeout(async () => {
      let r = supabase().from('profiles').select(PERSON).neq('id', meId!).limit(8);
      for (const w of searchWords(q)) r = r.like('search_text', w);
      setFound(((await r).data ?? []) as unknown as Person[]);
    }, 350);
    return () => clearTimeout(timer);
  }, [q, meId]);
  const hidden = new Set([...exclude, ...picked.map((p) => p.id)]);
  return (
    <div className="space-y-3">
      {picked.map((p) => <input key={p.id} type="hidden" name="member" value={p.id} />)}
      <Field label="Ajouter des membres" hint="Tapez au moins deux lettres d’un nom ou d’une commune."><Input type="search" value={q} onChange={(e) => setQ(e.target.value)} autoComplete="off" /></Field>
      {picked.length > 0 && (
        <ul className="flex flex-wrap gap-2">{picked.map((p) => (
          <li key={p.id}><button type="button" className="chip" onClick={() => setPicked(picked.filter((x) => x.id !== p.id))} aria-label={`Retirer ${fullName(p)}`}>{fullName(p)} <X className="size-4" /></button></li>
        ))}</ul>
      )}
      {q.trim().length >= 2 && (
        <ul className="divide-y divide-trait">{found.filter((p) => !hidden.has(p.id)).map((p) => (
          <li key={p.id}><button type="button" className="flex w-full items-center gap-3 py-2 text-left hover:bg-fond" onClick={() => { setPicked([...picked, p]); setQ(''); }}>
            <Avatar p={p} /><span><span className="block font-semibold">{fullName(p)}</span><span className="text-sm text-gris">{ACCOUNT_TYPES[p.account_type]}{p.region && `, ${p.region.name}`}</span></span>
          </button></li>
        ))}</ul>
      )}
    </div>
  );
}
