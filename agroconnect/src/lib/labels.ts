import type { Enums } from './database.types';

export const ACCOUNT_TYPES: Record<Enums<'account_type'>, string> = {
  agriculteur: 'Agriculteur', eleveur: 'Éleveur', agriculteur_eleveur: 'Agriculteur et éleveur', acheteur: 'Acheteur',
  vendeur_materiel: 'Vendeur de matériel agricole', fournisseur: 'Fournisseur de semences et d’aliments', technicien: 'Technicien ou conseiller agricole',
};
export const POST_KINDS: Record<Enums<'post_kind'>, string> = {
  actualite: 'Actualité', question: 'Question', conseil: 'Conseil', recolte: 'Récolte', elevage: 'Élevage', tutoriel: 'Tutoriel',
};
export const UNITS = ['kg', 'tonne', 'sac', 'pièce', 'tête', 'litre', 'bidon', 'caisse', 'botte', 'lot'];
export const LISTING_STATUS: Record<Enums<'listing_status'>, string> = { active: 'En ligne', paused: 'En pause', sold: 'Vendue' };
export const ORDER_STATUS: Record<Enums<'order_status'>, string> = { en_attente: 'En attente', confirmee: 'Confirmée', livree: 'Remise', refusee: 'Refusée', annulee: 'Annulée' };
export const DELIVERY: Record<Enums<'order_delivery'>, string> = { retrait: 'Retrait chez le vendeur', livraison: 'Livraison' };
export const WHOLE_UNITS = UNITS.filter((u) => !['kg', 'tonne', 'litre'].includes(u));
export const VISIBILITY: Record<Enums<'contact_visibility'>, string> = {
  private: 'Moi uniquement', mutual: 'Membres que je suis et qui me suivent', members: 'Tous les membres connectés',
};
export const REPORT_REASONS: Record<string, string> = {
  fraude: 'Fraude ou arnaque', contenu_inapproprie: 'Contenu inapproprié', spam: 'Spam', harcelement: 'Harcèlement',
  desinformation: 'Conseil dangereux ou fausse information', autre: 'Autre',
};
export const CROP_STATUS: Record<Enums<'crop_status'>, string> = { planifiee: 'Planifiée', en_cours: 'En cours', recoltee: 'Récoltée', abandonnee: 'Abandonnée' };
export const CROP_EVENTS: Record<Enums<'crop_event_kind'>, string> = {
  semis: 'Semis', irrigation: 'Irrigation', fertilisation: 'Fertilisation', traitement: 'Traitement', entretien: 'Entretien / désherbage', recolte: 'Récolte', autre: 'Autre',
};
export const SPECIES: Record<Enums<'animal_species'>, string> = {
  bovin: 'Bovin', ovin: 'Ovin (mouton)', caprin: 'Caprin (chèvre)', volaille: 'Volaille', porcin: 'Porcin', equin: 'Équin (cheval)',
  asin: 'Asin (âne)', camelin: 'Camelin (dromadaire)', lapin: 'Lapin', poisson: 'Poisson', autre: 'Autre',
};
export const ANIMAL_STATUS: Record<Enums<'animal_status'>, string> = { actif: 'Actif', vendu: 'Vendu', mort: 'Mort' };
export const ANIMAL_EVENTS: Record<Enums<'animal_event_kind'>, string> = {
  pesee: 'Pesée', alimentation: 'Alimentation', vaccination: 'Vaccination', soin: 'Soin / suivi sanitaire', saillie: 'Saillie / insémination',
  mise_bas: 'Naissance (mise bas)', vente: 'Vente', mortalite: 'Mortalité', autre: 'Autre',
};
export const MONTHS = ['Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.'];
