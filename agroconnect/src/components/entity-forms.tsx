'use client';
import { useState } from 'react';
import { createTutorial } from '@/actions/social';
import { saveListing } from '@/actions/market';
import type { Region } from '@/lib/supabase/server';
import type { Tables } from '@/lib/database.types';
import type { Media } from '@/lib/queries';
import { UNITS } from '@/lib/labels';
import { ActionForm, LinesField, RegionFields } from './forms';
import { MediaPicker } from './media';
import { Check, Field, Input, Select, Textarea } from './ui';

export function TutorialForm({ categories }: { categories: [string, string][] }) {
  const [busy, setBusy] = useState(false);
  return (
    <div className="panel"><ActionForm action={createTutorial} disabled={busy} submit={busy ? 'Fichiers en cours d’envoi…' : 'Publier le tutoriel'} className="space-y-5">
      <Field label="Titre"><Input name="title" required minLength={5} maxLength={140} placeholder="Construire un poulailler pour 50 pondeuses" /></Field>
      <Field label="Catégorie"><Select name="category_id" placeholder="Choisir" options={categories} /></Field>
      <Field label="Description"><Textarea name="body" required minLength={10} maxLength={5000} placeholder="À qui s’adresse ce tutoriel, dans quel contexte ?" /></Field>
      <MediaPicker max={10} onBusy={setBusy} />
      <LinesField name="material" label="Matériel nécessaire" placeholder="10 planches, grillage…" />
      <LinesField name="step" label="Étapes" placeholder="Décrivez l’étape" ordered />
      <Field label="Coût estimatif en FCFA (facultatif)"><Input name="cost_xof" inputMode="numeric" placeholder="150 000" /></Field>
      <Field label="Résultats obtenus (facultatif)"><Textarea name="results" maxLength={2000} rows={3} /></Field>
    </ActionForm></div>
  );
}

export function ListingForm({ categories, regions, listing, defaults }: {
  categories: [string, string][]; regions: Region[]; listing?: Tables<'listings'> & { media: Media[] };
  defaults: { region_id: number | null; department_id: number | null; commune: string | null };
}) {
  const [busy, setBusy] = useState(false);
  const place = listing ?? defaults;
  return (
    <div className="panel"><ActionForm action={saveListing} disabled={busy} submit={busy ? 'Fichiers en cours d’envoi…' : listing ? 'Enregistrer' : 'Publier l’annonce'} className="space-y-5">
      <input type="hidden" name="id" value={listing?.id ?? ''} />
      <MediaPicker max={8} initial={listing?.media} onBusy={setBusy} />
      <Field label="Nom du produit"><Input name="title" required minLength={3} maxLength={120} defaultValue={listing?.title} placeholder="Oignon violet de Galmi" /></Field>
      <Field label="Catégorie"><Select name="category_id" required placeholder="Choisir" defaultValue={listing?.category_id ?? ''} options={categories} /></Field>
      <div className="grid gap-4 sm:grid-cols-3">
        <Field label="Prix en FCFA"><Input name="price_xof" required inputMode="numeric" defaultValue={listing?.price_xof} /></Field>
        <Field label="Par"><Select name="unit" required defaultValue={listing?.unit ?? 'kg'} options={UNITS.map((u) => [u, u])} /></Field>
        <Field label="Quantité disponible"><Input name="quantity" required inputMode="decimal" defaultValue={listing?.quantity} /></Field>
      </div>
      <Field label="Description"><Textarea name="description" maxLength={4000} defaultValue={listing?.description} placeholder="Qualité, date de récolte, race, âge, conditions de retrait…" /></Field>
      <RegionFields regions={regions} region={place.region_id} department={place.department_id} commune={place.commune} />
      <div><Check name="negotiable" defaultChecked={listing?.negotiable} label="Prix négociable" />
        <Check name="show_phone" defaultChecked={listing?.show_phone} label="Afficher mon téléphone sur cette annonce" hint="Visible seulement par les membres connectés. Sinon, on vous écrit par la messagerie." /></div>
    </ActionForm></div>
  );
}
