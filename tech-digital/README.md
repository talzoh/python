# TECH DIGITAL : boutique Shopify

Thème Shopify sur mesure (Online Store 2.0), entièrement modifiable dans l'éditeur de thème.

| Fichier | Rôle |
|---|---|
| `tech-digital-theme.zip` | Thème prêt à importer dans Shopify |
| `theme/` | Code source : Liquid, CSS, JavaScript |
| `visuels-produits/` | 13 rendus 3D provisoires, à remplacer par vos photos |
| `catalogue-exemple.json` | Contenu des 12 fiches de démonstration |
| `MARKETING-SEO.md` | Référencement, Meta Ads, e-mails, offres |
| `PAGES-LEGALES.md` | Trames à compléter et contrôles de conformité |
| `theme/DESIGN.md` | Règles visuelles de la marque |

## 1. Architecture du site

```
Accueil
├─ Boutique (toutes les références)
│  ├─ Écouteurs et audio
│  ├─ Chargeurs et câbles
│  ├─ Accessoires smartphone
│  ├─ Montres connectées
│  ├─ Gadgets intelligents
│  └─ Accessoires informatiques
│     └─ Fiche produit
├─ Nouveautés · Meilleures ventes · Promotions
├─ TECH CARE KIT (produit phare)
├─ Recherche · Panier · Paiement · Compte client
├─ Conseils (blog, à alimenter)
└─ À propos · Contact · FAQ · Livraison · Rétractation · Pages légales
```

Chaque produit est à trois clics au plus de l'accueil. Un produit peut appartenir à plusieurs collections, mais une seule catégorie principale.

## 2. Design de chaque page

| Page | Composition | Objectif |
|---|---|---|
| Accueil | Bannière immersive, 6 catégories, meilleures ventes, TECH CARE KIT, engagements, avis, newsletter | Faire comprendre la marque et envoyer vers un produit |
| Collection | Titre, filtres prix et disponibilité, tri, grille | Réduire le choix rapidement |
| Fiche produit | Galerie photo et vidéo, prix, variantes, stock, deux boutons d'achat, garanties, caractéristiques, contenu de la boîte, produits complémentaires, barre d'achat au défilement | Lever les doutes et vendre |
| Panier | Panneau latéral et page complète, quantités, progression vers la livraison offerte si vous en fixez une, suggestions | Mener au paiement et augmenter le panier |
| Recherche | Suggestions pendant la saisie, puis page de résultats filtrable | Trouver sans naviguer |
| Contact, FAQ | Formulaire par sujet ; questions groupées par étape d'achat | Réduire les hésitations |
| À propos | Deux récits en image | Donner une raison de faire confiance |
| Rétractation | Saisie, récapitulatif, confirmation | Répondre à l'obligation légale |
| 404, mot de passe, carte cadeau, blog | Même univers visuel | Ne jamais casser l'expérience |

## 3. Textes commerciaux

Tous les textes sont déjà en place et modifiables dans l'éditeur de thème ou dans les fiches. À valider en priorité :

- **TECH CARE KIT** : le texte suppose un coffret d'entretien. Composition, prix et photos restent à fournir ; l'achat est bloqué tant que le prix est à 0.
- **« Service client réactif… une personne vous répond »** et **« catalogue volontairement court »** : ce sont des engagements. Gardez-les s'ils sont vrais.
- **Newsletter** : aucune remise n'est promise. N'en ajoutez une que si le code promo existe.
- **Avis clients** : la section reste masquée tant qu'aucun avis réel n'est saisi.

## 4. Quel thème Shopify ?

**Recommandation : ce thème sur mesure.** L'identité ne ressemble pas à une boutique standard, il n'y a ni abonnement ni application obligatoire, et le code reste léger (environ 30 Ko de CSS et 12 Ko de JavaScript non compressés).

**Alternative : un thème gratuit de Shopify** (Horizon ou Dawn), si vous préférez des mises à jour assurées par Shopify à une identité unique. Le thème sur mesure, lui, ne se met pas à jour tout seul : prévoyez un contrôle une ou deux fois par an.

## 5. Sections disponibles

- **Accueil** : Bannière immersive, Catégories, Sélection de produits, Produit phare, Pourquoi nous choisir, Avis clients, Newsletter, Image et texte.
- **Structure** : Barre d'annonces, En-tête, Pied de page, Panier latéral, Suggestions du panier, Recherche.
- **Pages** : Fiche produit, Recommandations, Collection, Panier, Résultats de recherche, Contact, FAQ, Rétractation en ligne, Blog, Article, Page introuvable, Ouverture prochaine.
- **Extensions** : Applications, Liquid / app.

## 6. Code

| Dossier | Contenu |
|---|---|
| `theme/layout` | Structure HTML commune |
| `theme/sections` | Sections et leurs réglages |
| `theme/snippets` | Éléments réutilisés : carte produit, prix, icônes, lignes de panier |
| `theme/templates` | Composition par défaut de chaque page |
| `theme/assets` | `theme.css`, `theme.js`, polices, images |
| `theme/locales` | Textes d'interface en français et en anglais |

Champs personnalisés à créer dans *Paramètres > Métachamps et métaobjets > Produits* :

| Nom | Espace de noms et clé | Type |
|---|---|---|
| Accroche | `custom.accroche` | Texte sur une ligne |
| Caractéristiques | `custom.caracteristiques` | Liste de textes, au format `Autonomie : 24 h` |
| Contenu de la boîte | `custom.contenu_boite` | Liste de textes |

## 7. Mise en ligne, étape par étape

1. **Importer le thème.** *Boutique en ligne > Thèmes > Importer un fichier ZIP*, choisir `tech-digital-theme.zip`, puis *Personnaliser*. Ne publiez pas encore.
2. **Langue et devise.** *Paramètres > Langues* : français par défaut. *Paramètres > Général* : euro, format `{{amount_with_comma_separator}} €`.
3. **Entreprise.** Raison sociale, adresse, SIREN, e-mail d'expédition vérifié avec votre domaine.
4. **Produits.** Remplacer les 11 fiches d'exemple (étiquette `exemple`) : vraies photos, prix, stock, poids, code-barres, caractéristiques. Activer le suivi de stock.
5. **Collections.** Créer les 6 catégories avec les identifiants `audio`, `chargeurs-cables`, `accessoires-smartphone`, `montres-connectees`, `gadgets-intelligents`, `accessoires-informatiques`, plus `nouveautes`, `meilleures-ventes` et `promotions`.
   - Promotions : collection automatique, condition « le prix comparé n'est pas vide ».
   - Meilleures ventes : trier par ventes dès que vous avez un historique.
6. **Menus et pages.** Menu principal : Accueil, Boutique et ses 6 catégories, Nouveautés, Meilleures ventes, Promotions, Contact. Créer les pages `a-propos`, `contact`, `faq`, `livraison`, `retractation`, `mentions-legales` et leur attribuer le modèle du même nom quand il existe.
7. **Filtres.** Installer l'application gratuite Search & Discovery de Shopify : filtres, synonymes de recherche, produits complémentaires.
8. **Paiement.** Activer Shopify Payments si le pays de votre entreprise est pris en charge (cartes, Apple Pay, Google Pay), puis PayPal. Les logos du pied de page suivent automatiquement les moyens activés.
9. **Livraison.** Créer les zones et tarifs réels. Si vous offrez la livraison à partir d'un montant, saisir le même seuil dans *Réglages du thème > Seuil de livraison offerte*.
10. **Taxes.** Régler la TVA et l'affichage TTC avec votre comptable, puis le guichet OSS avant de vendre dans d'autres pays de l'Union.
11. **Pages légales.** Compléter `PAGES-LEGALES.md`, faire relire, puis coller dans *Paramètres > Politiques*. Retirer tout « [À COMPLÉTER] ».
12. **Cookies et mesure.** Activer le bandeau de consentement dans *Paramètres > Confidentialité des clients*, puis connecter Meta et Google par leurs applications officielles.
13. **Relances.** Activer la relance des paniers abandonnés et l'e-mail de bienvenue.
14. **Domaine.** Connecter votre domaine et vérifier le certificat HTTPS.
15. **Test.** Passer une commande de bout en bout, puis tester remboursement, e-mails, formulaire de contact et rétractation, sur téléphone et ordinateur.
16. **Ouverture.** Choisir un forfait, publier le thème, retirer le mot de passe, envoyer le plan du site (`/sitemap.xml`) à Google Search Console.

## Contrôles effectués

- Theme Check, l'analyseur officiel de Shopify : aucune erreur, deux conseils mineurs sur le préchargement des polices.
- 20 contrôles d'interaction automatisés dans un navigateur, avec des données simulées : variantes, panier, stock insuffisant, achat direct, filtres, tri, recherche, menu mobile, rétractation.
- **Non testé** : paiement réel, envoi des e-mails, frais de port, score de vitesse sur votre domaine définitif, lecteurs d'écran.
