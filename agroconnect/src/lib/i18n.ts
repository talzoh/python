export type Lang = 'fr' | 'wo';

/**
 * Le texte français sert de clé. Un terme absent en wolof s'affiche en français.
 * Ajouter une langue = ajouter un dictionnaire ici.
 * NB : ces traductions doivent être relues par un locuteur natif avant le lancement.
 */
const wo: Record<string, string> = {
  Accueil: 'Dalal', Communauté: 'Mbooloo', Marketplace: 'Marse', Formations: 'Njàngale', Messages: 'Bataaxal',
  'Mon exploitation': 'Sama tool', 'Mon profil': 'Sama profil', Menu: 'Menu', Notifications: 'Yëgle yi', Paramètres: 'Paramètre yi',
  'Se connecter': 'Duggu', 'Créer un compte': 'Bindu', 'Se déconnecter': 'Génn', Publier: 'Siiwal', Commenter: 'Joxe xalaat',
  Partager: 'Séddoo', Enregistrer: 'Denc', Suivre: 'Topp', 'Abonné(e)': 'Yaa ngi topp', Rechercher: 'Seet', Envoyer: 'Yónnee',
  Vendre: 'Jaay', Acheter: 'Jënd', Commander: 'Jënd', Prix: 'Njëg', Région: 'Diiwaan', Supprimer: 'Far', Annuler: 'Bàyyi', Répondre: 'Tontu',
  'J’aime': 'Neex na ma', Questions: 'Laaj yi', Question: 'Laaj', Groupes: 'Mbooloo yi', Membres: 'Way-bokk yi', Récolte: 'Ngóob',
  Élevage: 'Càmm', Conseil: 'Digle', Enregistrements: 'Li nga denc', 'Écrire au vendeur': 'Bindal jaaykat bi', Appeler: 'Woo',
  'Rejoindre': 'Bokk ci', 'Pour vous': 'Ngir yow', Abonnements: 'Ñi ngay topp', 'Voir plus': 'Yokk',
};

export const translate = (lang: Lang) => (key: string) => (lang === 'wo' ? wo[key] ?? key : key);
export const catName = (c: { name_fr: string; name_wo: string | null }, lang: Lang) => (lang === 'wo' && c.name_wo) || c.name_fr;
