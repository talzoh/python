// Réunit les migrations en un seul fichier à coller dans l'éditeur SQL de Supabase.
// Usage : npm run db:bundle (à relancer après chaque nouvelle migration)
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
const dir = 'supabase/migrations/', files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
const rows = files.map((f) => { const [, v, n] = f.match(/^(\d+)_(.+)\.sql$/); return `('${v}','${n}')`; });
writeFileSync('supabase/installation.sql', `-- AgroLink : installation complète, pour un projet Supabase NEUF. À exécuter une seule fois.
-- Fichier généré par scripts/installation-sql.mjs : ne pas modifier à la main.
begin;
${files.map((f) => `\n-- ═════ ${f} ═════\n${readFileSync(dir + f, 'utf8')}`).join('')}
-- Historique, pour que la commande « supabase db push » sache que tout est déjà appliqué
create schema if not exists supabase_migrations;
create table if not exists supabase_migrations.schema_migrations (version text primary key, statements text[], name text);
insert into supabase_migrations.schema_migrations (version, name) values ${rows.join(',')} on conflict do nothing;
commit;
select 'AgroLink est installé' as resultat, (select count(*) from public.regions) as regions, (select count(*) from public.categories) as categories;
`);
