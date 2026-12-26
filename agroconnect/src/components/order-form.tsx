'use client';
import { useState } from 'react';
import { placeOrder } from '@/actions/orders';
import { DELIVERY, WHOLE_UNITS } from '@/lib/labels';
import { qty, xof } from '@/lib/format';
import { ActionForm } from './forms';
import { Field, Input, Textarea } from './ui';

export function OrderForm({ listing: l, phone }: { listing: { id: string; price_xof: number; unit: string; quantity: number }; phone: string | null }) {
  const [amount, setAmount] = useState('1');
  const [delivery, setDelivery] = useState('retrait');
  const n = Number(amount.replace(/\s/g, '').replace(',', '.'));
  const valid = n > 0 && n <= l.quantity && (!WHOLE_UNITS.includes(l.unit) || Number.isInteger(n));
  return (
    <ActionForm action={placeOrder} submit="Envoyer la commande" button="btn-mais w-full">
      <input type="hidden" name="listing" value={l.id} /><input type="hidden" name="price" value={l.price_xof} />
      <Field label={`Quantité (${l.unit})`} hint={`Disponible : ${qty(l.quantity, l.unit)}`}><Input name="quantity" inputMode={WHOLE_UNITS.includes(l.unit) ? 'numeric' : 'decimal'} value={amount} onChange={(e) => setAmount(e.target.value)} required /></Field>
      <fieldset><legend className="mb-1 font-medium">Remise du produit</legend>
        {Object.entries(DELIVERY).map(([k, label]) => (
          <label key={k} className="flex min-h-11 cursor-pointer items-center gap-3"><input type="radio" name="delivery" value={k} checked={delivery === k} onChange={() => setDelivery(k)} className="size-5 accent-pousse" />{label}</label>
        ))}
      </fieldset>
      {delivery === 'livraison' && <Field label="Lieu de livraison" hint="Les frais éventuels se décident avec le vendeur."><Input name="place" maxLength={200} required placeholder="Quartier, village, marché…" /></Field>}
      <Field label="Votre téléphone (facultatif)" hint="Visible par ce vendeur seulement, pour cette commande."><Input name="phone" type="tel" autoComplete="tel" defaultValue={phone ?? ''} /></Field>
      <Field label="Précisions (facultatif)"><Textarea name="note" rows={2} maxLength={500} placeholder="Jour souhaité, calibre, emballage…" /></Field>
      <p className="flex items-baseline justify-between border-t border-trait pt-4" aria-live="polite"><span className="font-medium">Total</span>
        <span className="font-display text-2xl font-extrabold text-vert">{valid ? xof(Math.max(1, Math.round(n * l.price_xof))) : 'Quantité à vérifier'}</span></p>
      <p className="text-sm text-gris">Paiement en espèces, à la remise du produit. Aucun argent ne passe par AgroLink. Le vendeur doit d’abord confirmer votre commande.</p>
    </ActionForm>
  );
}
