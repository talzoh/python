'use client';
import { useState } from 'react';
import { Trash2 } from 'lucide-react';
import { addRow, removeRow, type FarmTable } from '@/actions/farm';
import { ANIMAL_EVENTS, CROP_EVENTS, SPECIES } from '@/lib/labels';
import type { Region } from '@/lib/supabase/server';
import { ActionForm, ConfirmButton } from './forms';
import { Field, Input, Select, Textarea } from './ui';

const today = () => new Date().toISOString().slice(0, 10);
type Opt = [string, string][];

function Drawer({ title, open, children }: { title: string; open?: boolean; children: React.ReactNode }) {
  return <details open={open} className="panel group !p-0"><summary className="flex min-h-14 items-center justify-between px-4 font-semibold text-foret">{title}<span aria-hidden="true" className="text-2xl group-open:rotate-45">+</span></summary><div className="border-t border-trait p-4">{children}</div></details>;
}
const g2 = 'grid gap-4 sm:grid-cols-2';

export const DeleteRow = ({ table, id, label = 'Supprimer', to, icon = true }: { table: FarmTable; id: string; label?: string; to?: string; icon?: boolean }) =>
  <ConfirmButton action={() => removeRow(table, id)} label={label} confirm="Supprimer ?" to={to} className={icon ? 'icon-btn text-gris' : 'btn-danger'} icon={icon ? <Trash2 className="size-5" /> : undefined} />;

export const FarmForm = ({ regions, open }: { regions: Region[]; open?: boolean }) => <Drawer title="Ajouter une exploitation" open={open}><ActionForm action={addRow.bind(null, 'farms')} submit="Ajouter l’exploitation" resetOnOk>
  <Field label="Nom"><Input name="name" required maxLength={80} placeholder="Ferme de Keur Moussa" /></Field>
  <div className="grid gap-4 sm:grid-cols-3"><Field label="Région"><Select name="region_id" placeholder="Choisir" options={regions.map((r) => [String(r.id), r.name])} /></Field><Field label="Commune ou village"><Input name="commune" maxLength={80} /></Field><Field label="Superficie (ha)"><Input name="area_ha" inputMode="decimal" /></Field></div>
</ActionForm></Drawer>;

export const PlotForm = ({ farms, open }: { farms: Opt; open?: boolean }) => <Drawer title="Ajouter une parcelle" open={open}><ActionForm action={addRow.bind(null, 'plots')} submit="Ajouter la parcelle" resetOnOk>
  <div className={g2}><Field label="Exploitation"><Select name="farm_id" options={farms} /></Field><Field label="Nom de la parcelle"><Input name="name" required maxLength={80} placeholder="Champ du puits" /></Field><Field label="Superficie (ha)"><Input name="area_ha" inputMode="decimal" /></Field><Field label="Type de sol"><Input name="soil" maxLength={60} placeholder="Dior, deck, argileux…" /></Field></div>
</ActionForm></Drawer>;

export const CropForm = ({ plots, open }: { plots: Opt; open?: boolean }) => <Drawer title="Ajouter une culture" open={open}><ActionForm action={addRow.bind(null, 'crops')} submit="Ajouter la culture" resetOnOk>
  <div className={g2}><Field label="Parcelle"><Select name="plot_id" options={plots} /></Field><Field label="Culture"><Input name="name" required maxLength={80} placeholder="Mil, arachide, oignon…" /></Field><Field label="Variété"><Input name="variety" maxLength={80} /></Field><Field label="Statut"><Select name="status" defaultValue="en_cours" options={{ en_cours: 'En cours', planifiee: 'Planifiée' }} /></Field><Field label="Date de semis"><Input name="sown_on" type="date" /></Field><Field label="Récolte prévue"><Input name="expected_harvest_on" type="date" /></Field></div>
</ActionForm></Drawer>;

export function CropEventForm({ cropId }: { cropId: string }) {
  const [kind, setKind] = useState('irrigation');
  const harvest = kind === 'recolte';
  return <ActionForm action={addRow.bind(null, 'crop_events')} submit="Enregistrer l’opération" resetOnOk><input type="hidden" name="crop_id" value={cropId} />
    <div className={g2}><Field label="Opération"><Select name="kind" value={kind} onChange={(e) => setKind(e.target.value)} options={CROP_EVENTS} /></Field><Field label="Date"><Input name="happened_on" type="date" required defaultValue={today()} suppressHydrationWarning /></Field>
      <Field label={harvest ? 'Quantité récoltée' : 'Quantité (facultatif)'}><Input name="quantity" inputMode="decimal" required={harvest} /></Field><Field label="Unité"><Input name="unit" maxLength={30} required={harvest} placeholder={kind === 'irrigation' ? 'm³, heures…' : 'kg, sacs…'} /></Field>
      <Field label="Coût en FCFA (facultatif)" hint="Ajouté automatiquement à vos dépenses."><Input name="cost_xof" inputMode="numeric" /></Field></div>
    <Field label="Notes"><Textarea name="notes" rows={2} maxLength={1000} placeholder={kind === 'fertilisation' || kind === 'traitement' ? 'Produit utilisé, dose…' : ''} /></Field></ActionForm>;
}

export const AnimalForm = ({ farms, mothers, open }: { farms: Opt; mothers: Opt; open?: boolean }) => <Drawer title="Ajouter un animal ou un lot" open={open}><ActionForm action={addRow.bind(null, 'animals')} submit="Ajouter au troupeau" resetOnOk>
  <div className={g2}><Field label="Exploitation"><Select name="farm_id" options={farms} /></Field><Field label="Identifiant" hint="Numéro de boucle, marque ou nom du lot"><Input name="tag" required maxLength={40} placeholder="SN-0012" /></Field><Field label="Espèce"><Select name="species" options={SPECIES} /></Field><Field label="Race"><Input name="breed" maxLength={60} placeholder="Ladoum, Gobra, Goliath…" /></Field>
    <Field label="Nom (facultatif)"><Input name="name" maxLength={60} /></Field><Field label="Sexe"><Select name="sex" placeholder="Non précisé" options={{ F: 'Femelle', M: 'Mâle' }} /></Field><Field label="Nombre de têtes" hint="1 pour un animal, plus pour un lot"><Input name="headcount" inputMode="numeric" defaultValue={1} required /></Field><Field label="Date de naissance"><Input name="born_on" type="date" /></Field>
    {mothers.length > 0 && <Field label="Mère (facultatif)"><Select name="mother_id" placeholder="Non précisée" options={mothers} /></Field>}</div>
</ActionForm></Drawer>;

export function AnimalEventForm({ animalId, headcount }: { animalId: string; headcount: number }) {
  const [kind, setKind] = useState('vaccination');
  const heads = ['vente', 'mortalite', 'mise_bas'].includes(kind), weight = kind === 'pesee', feed = kind === 'alimentation';
  return <ActionForm action={addRow.bind(null, 'animal_events')} submit="Enregistrer l’événement" resetOnOk><input type="hidden" name="animal_id" value={animalId} />
    <div className={g2}><Field label="Événement"><Select name="kind" value={kind} onChange={(e) => setKind(e.target.value)} options={ANIMAL_EVENTS} /></Field><Field label="Date"><Input name="happened_on" type="date" required defaultValue={today()} suppressHydrationWarning /></Field>
      {(heads || weight || feed) && <Field key={kind} label={weight ? 'Poids (kg)' : feed ? 'Quantité (kg)' : kind === 'mise_bas' ? 'Nombre de petits' : `Nombre de têtes (sur ${headcount})`}><Input name="value" inputMode="decimal" required={heads || weight} defaultValue={heads ? 1 : undefined} /></Field>}
      {(weight || feed) && <input type="hidden" name="unit" value="kg" />}
      {kind !== 'mortalite' && !weight && <Field label={kind === 'vente' ? 'Montant de la vente (FCFA)' : 'Coût en FCFA (facultatif)'} hint={kind === 'vente' ? 'Ajouté à vos recettes.' : 'Ajouté à vos dépenses.'}><Input name="amount_xof" inputMode="numeric" /></Field>}
      {['vaccination', 'soin', 'saillie'].includes(kind) && <Field label={kind === 'saillie' ? 'Mise bas prévue' : 'Prochain rappel'}><Input name="next_due_on" type="date" /></Field>}</div>
    <Field label="Notes"><Textarea name="notes" rows={2} maxLength={1000} placeholder={kind === 'vaccination' ? 'Vaccin, lot, vétérinaire…' : ''} /></Field></ActionForm>;
}

export const TransactionForm = ({ farms, open }: { farms: Opt; open?: boolean }) => <Drawer title="Ajouter une dépense ou une recette" open={open}><ActionForm action={addRow.bind(null, 'farm_transactions')} submit="Enregistrer" resetOnOk>
  <div className={g2}><Field label="Type"><Select name="kind" options={{ depense: 'Dépense', recette: 'Recette' }} /></Field><Field label="Exploitation"><Select name="farm_id" options={farms} /></Field><Field label="Libellé"><Input name="label" required maxLength={120} placeholder="Gasoil, vente d’oignons…" /></Field><Field label="Montant en FCFA"><Input name="amount_xof" inputMode="numeric" required /></Field><Field label="Date"><Input name="happened_on" type="date" required defaultValue={today()} suppressHydrationWarning /></Field></div>
</ActionForm></Drawer>;
