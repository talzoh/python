# Architecture

```
Téléphone (PWA) ── Next.js ──┐
      │  pages rendues par le serveur, formulaires, CSP
      └── direct ────────────┴── Supabase
          j’aime, messages,       PostgreSQL + RLS, Auth, Storage, Realtime
          fichiers, temps réel
```

## Principe central : la base décide

Le navigateur parle directement à Supabase. Toute règle d’accès est donc dans PostgreSQL (RLS, privilèges par colonne, fonctions vérifiées), jamais seulement dans l’interface. L’application n’utilise **aucune clé d’administration**.

- **Privilèges par colonne** : rôle, vérification, suspension, compteurs, dates et sponsorisation ne sont pas modifiables par l’API.
- **Schéma `private`** : fonctions d’autorisation, non exposées.
- **Administration** : fonctions SQL `admin_*` qui revérifient le rôle et écrivent dans `audit_log`. La modération ne lit un message privé que s’il a été signalé.
- **Coordonnées** dans `profile_contacts`, séparées du profil ; privées par défaut, jamais visibles sans compte.
- **Carnet d’exploitation** : clés étrangères composites `(id, owner_id)`, impossible de rattacher une ligne à l’exploitation d’autrui.
- **Anti-spam** : `private.rate_limit()` limite publications, commentaires, messages, annonces, abonnements et signalements.
- **Fichiers** : types et tailles imposés par bucket, dossier propre à chaque membre ; `chat` et `verification` privés, par URL signée. Le type déclaré est contrôlé, pas le contenu : prévoir un antivirus si les documents se généralisent.
- **Navigateur** : CSP avec nonce, redirections internes uniquement, sessions en cookies.

## Modèle de données (`supabase/migrations`)

| Migration | Contenu |
|---|---|
| `…0100_socle` | régions, départements, catégories, profils, coordonnées, abonnements, blocages |
| `…0200_reseau_social` | publications, tutoriels, médias, j’aime, enregistrements, commentaires |
| `…0300_marketplace` | annonces, photos, favoris |
| `…0400_messagerie` | conversations (privées, groupes, communautés), messages, présence |
| `…0500_exploitation` | exploitations, parcelles, cultures, animaux, événements, comptabilité |
| `…0600_notifications_moderation` | notifications, préférences, signalements, vérification, journal |
| `…0700_stockage_temps_reel_droits` | buckets, temps réel, privilèges |
| `…0800_donnees_reference` | 14 régions, 46 départements, catégories, groupes communautaires |
| `…0900_commandes` | commandes en espèces, suivi, retrait et retour du stock |

Un **tutoriel est une publication enrichie** : il hérite sans code supplémentaire des commentaires, j’aime, partages, recherche et signalements.

**Commandes** : aucune écriture directe, tout passe par `place_order` et `set_order_status`. La base fige le prix, calcule le total et vérifie chaque étape. Le stock ne baisse qu’à la confirmation du vendeur (une fausse commande ne bloque rien) et revient si la vente est annulée. Téléphone et lieu de livraison sont effacés si elle n’aboutit pas.

## Connexions faibles

- Photos réduites à 1280 px et 480 px en WebP **sur le téléphone** ; les métadonnées, dont la position GPS, disparaissent.
- Vidéos compressées sur le téléphone (WebCodecs, 640 px) si l’appareil le permet, sinon envoi de l’original sous 50 Mo. Rien n’est téléchargé avant l’appui sur lecture ; le poids est affiché.
- Envoi reprenable au-delà de 6 Mo.
- Fil paginé, mode « Économie de données », textes système, une seule police (41 Ko).
- Service worker : fichiers statiques et photos publiques en cache, page de secours hors connexion. Aucune page personnelle n’est mise en cache, car les téléphones sont souvent partagés.
- Brouillon de publication conservé sur l’appareil.

## Ajouter Wave et Orange Money

1. La table `orders` existe déjà. Ajouter `payments` (fournisseur, référence externe unique, montant, état), reliée à la commande, sans aucun droit d’écriture pour les membres.
2. Une Edge Function par fournisseur crée le paiement ; une autre reçoit le webhook, vérifie la signature, puis fait avancer la commande de façon idempotente. Les clés restent dans les secrets Supabase.
3. La commission se calcule à la création de la commande, côté base.

## Ajouter un pays ou une langue

Pays : lignes dans `regions` (`country_code`) et `departments`, puis filtrer `getRegions()` par pays. Langue : un dictionnaire dans `src/lib/i18n.ts`.
