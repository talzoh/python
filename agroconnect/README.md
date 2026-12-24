# AGRO’CONNECT

« Connecter les producteurs, partager le savoir, développer l’agriculture. »

Réseau social agricole, marché et carnet d’exploitation pour le Sénégal. Application web mobile-first installable (PWA) : Next.js, TypeScript, Tailwind, Supabase.

- [Architecture et choix](docs/ARCHITECTURE.md)
- [Mise en production](docs/DEPLOIEMENT.md)
- [État des fonctionnalités et feuille de route](docs/FEUILLE-DE-ROUTE.md)

## Démarrer en local

Prérequis : Node 20.9 ou plus, Docker.

```bash
npm install
npm run db:start            # base, auth, stockage, temps réel, boîte mail de test
cp .env.example .env.local  # y coller PUBLISHABLE_KEY affichée par la commande précédente
npm run dev                 # http://127.0.0.1:3000
```

Les e-mails (confirmation, mot de passe) arrivent dans la boîte de test : http://127.0.0.1:54324

### Créer le premier administrateur

Inscrivez-vous dans l’application, puis exécutez dans l’éditeur SQL (en local : `npx supabase db query` ou `psql`) :

```sql
update public.profiles set role = 'admin'
where id = (select id from auth.users where email = 'vous@exemple.sn');
```

Les administrateurs suivants se nomment depuis `/admin/utilisateurs`.

## Vérifier

```bash
npm run typecheck
npm run test:db                    # sécurité et logique de la base (pgTAP)
npm run build && npm run test:e2e  # parcours complets dans un navigateur mobile
```

Les tests de bout en bout créent des comptes dans la base **locale** et refusent toute autre adresse. `npm run db:reset` remet la base à zéro.

Après une modification du schéma : nouvelle migration dans `supabase/migrations/`, `npm run db:reset`, puis `npm run db:types`.
