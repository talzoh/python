# Mise en production

1. **Supabase** : créer un projet, choisir la région la plus proche (Europe de l’Ouest), puis :
   ```bash
   npx supabase login
   npx supabase link --project-ref <ref>
   npx supabase db push
   ```
2. **Auth** (tableau de bord) :
   - *Site URL* : l’adresse publique du site.
   - Confirmation d’e-mail activée ; mot de passe de 8 caractères avec lettres et chiffres.
   - Copier `supabase/templates/*.html` dans *Email Templates* (indispensable : les liens passent par `/auth/confirm`).
   - Configurer un **SMTP** : l’envoi intégré de Supabase est limité à quelques e-mails par heure.
   - Activer le CAPTCHA demande d’ajouter le widget au formulaire (non fait).
3. **Next.js** : sur un hébergeur Node, dossier racine `agroconnect`, commandes `npm run build` et `npm start`. Variables, **présentes au moment du build** :
   `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `NEXT_PUBLIC_SITE_URL`.
4. Nommer le premier administrateur (voir README).
5. Contrôler : inscription réelle, envoi d’une photo et d’une vidéo depuis un Android d’entrée de gamme, message entre deux téléphones.

À prévoir avant l’ouverture au public : sauvegardes Supabase, déclaration à la Commission de protection des Données Personnelles (CDP) du Sénégal, relecture juridique de `/regles`.
