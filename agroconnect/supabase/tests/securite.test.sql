begin;
create extension if not exists pgtap with schema extensions;
set search_path = public, extensions;
select no_plan();

-- a : agriculteur, b : éleveuse, c : tiers curieux, m : modérateur, ad : admin
insert into auth.users (id, email, raw_user_meta_data, aud, role)
select ('00000000-0000-0000-0000-00000000000' || n)::uuid, n || '@test.sn',
  jsonb_build_object('first_name', f, 'last_name', 'Test', 'account_type', t, 'phone', '+22177000000' || ascii(n), 'role', 'admin'), 'authenticated', 'authenticated'
from (values ('a','Awa','agriculteur'), ('b','Binta','eleveur'), ('c','Cheikh','acheteur'), ('d','Modou','technicien'), ('e','Admin','technicien')) v(n,f,t);
select is((select count(*)::int from profiles where role <> 'member'), 0, 'role dans les métadonnées ignoré à l''inscription');
update profiles set role = 'moderator' where first_name = 'Modou';
update profiles set role = 'admin' where first_name = 'Admin';

create function pg_temp.login(n text) returns void language sql as $$
  select set_config('role', 'authenticated', true), set_config('request.jwt.claims',
    json_build_object('sub', '00000000-0000-0000-0000-00000000000' || n, 'role', 'authenticated')::text, true); $$;
create function pg_temp.u(n text) returns uuid language sql immutable as $$ select ('00000000-0000-0000-0000-00000000000' || n)::uuid $$;

-- ── Élévation de privilèges ──
select pg_temp.login('a');
select throws_ok($$ update profiles set role = 'admin' where id = pg_temp.u('a') $$, '42501', null, 'impossible de se nommer admin');
select throws_ok($$ update profiles set verified_at = now() where id = pg_temp.u('a') $$, '42501', null, 'impossible de se vérifier soi-même');
select throws_ok($$ update profiles set followers_count = 9999 where id = pg_temp.u('a') $$, '42501', null, 'compteurs protégés');
select throws_ok($$ select suspension_reason from profiles $$, '42501', null, 'motif de suspension non exposé');
select throws_ok($$ select admin_set_role(pg_temp.u('a'), 'admin') $$, 'P0001', 'FORBIDDEN', 'RPC admin refusée');
select throws_ok($$ select admin_stats() $$, 'P0001', 'FORBIDDEN', 'statistiques refusées');
select throws_ok($$ select private.notify(pg_temp.u('b'), null, 'alert', p_message => 'phishing') $$, '42501', null, 'notify() non appelable');
select is((select count(*)::int from profile_contacts), 1, 'coordonnées des autres privées par défaut');
update profiles set bio = 'pirate' where id = pg_temp.u('b');
select is((select bio from profiles where id = pg_temp.u('b')), null, 'profil d''autrui non modifiable');

-- ── Publications ──
select lives_ok($$ select create_post('question', 'Comment traiter le mil contre la mineuse ?', 1::smallint) $$, 'publier une question');
select throws_ok($$ insert into posts (author_id, body) values (pg_temp.u('b'), 'usurpation') $$, '42501', null, 'usurpation d''auteur refusée');
select throws_ok($$ insert into posts (body, likes_count) values ('x', 1000) $$, '42501', null, 'compteur de j''aime non falsifiable');
select throws_ok($$ select create_post('actualite', '  ') $$, 'P0001', 'EMPTY_POST', 'publication vide refusée');
select throws_ok($$ select create_post('actualite', 'x', null, '[{"kind":"image","path":"00000000-0000-0000-0000-00000000000b/x.webp"}]') $$, '42501', null, 'fichier d''autrui refusé');
select lives_ok($$ select create_post('tutoriel', 'Description', 11::smallint, '[]', '{"title":"Construire un poulailler","materials":["Bois"],"steps":["Choisir le terrain","Monter la structure"],"cost_xof":150000}') $$, 'publier un tutoriel');
create temp table ids as select (select id from posts where kind = 'question') post;
grant all on ids to authenticated, anon;

select pg_temp.login('b');
insert into post_likes (post_id) select post from ids;
insert into comments (post_id, body) select post, 'Récolte précoce et variétés tolérantes.' from ids;
insert into comments (post_id, parent_id, body) select post, (select id from comments limit 1), 'Précision' from ids;
insert into comments (post_id, parent_id, body) select post, (select id from comments where body = 'Précision'), 'Encore' from ids;
select is((select count(distinct parent_id)::int from comments where parent_id is not null), 1, 'réponses ramenées à un niveau');
select is((select likes_count || '/' || comments_count from posts where kind = 'question'), '1/3', 'compteurs exacts');
delete from posts where kind = 'question';
select is((select count(*)::int from posts where kind = 'question'), 1, 'publication d''autrui non supprimable');
select lives_ok($$ insert into follows (followed_id) values (pg_temp.u('a')) $$, 'suivre');
select lives_ok($$ select create_post('actualite', 'À lire', p_shared_post_id => (select post from ids)) $$, 'partager');
select is((select count(*)::int from feed_following()), 3, 'fil abonnements : A (2) + soi (1)');

select pg_temp.login('a');
select is((select count(*)::int from post_likes), 0, 'on ne voit pas qui a aimé');
select set_eq($$ select type::text from notifications $$, array['like','answer','follow'], 'notifications : aime, réponse, abonné');
select lives_ok($$ update posts set accepted_comment_id = (select id from comments where parent_id is null) where kind = 'question' $$, 'accepter une réponse');
select throws_ok($$ do $x$ begin update posts set accepted_comment_id = (select id from comments where parent_id is null) where kind = 'tutoriel'; set constraints all immediate; end $x$ $$, '23503', null, 'réponse d''une autre publication refusée');

-- ── Marketplace ──
select lives_ok($$ select save_listing(null, '{"category_id":12,"title":"Mil souna","price_xof":250,"unit":"kg","quantity":500,"negotiable":true,"show_phone":false,"region_id":5}') $$, 'publier une annonce');
select throws_ok($$ update listings set sponsored_until = now() + interval '1 year' $$, '42501', null, 'auto-sponsorisation refusée');
insert into ids select id from listings;
select pg_temp.login('b');
select is((select count(*)::int from notifications where type = 'listing'), 1, 'abonné prévenu de l''annonce');
select throws_ok($$ select save_listing((select id from listings), '{"category_id":12,"title":"Volé","price_xof":1,"unit":"kg","quantity":1,"negotiable":true,"show_phone":false,"region_id":5}') $$, 'P0001', 'NOT_FOUND', 'annonce d''autrui non modifiable');
select is(listing_phone((select id from listings)), null, 'téléphone masqué sans accord du vendeur');
select pg_temp.login('a');
update listings set show_phone = true;
select pg_temp.login('b');
select isnt(listing_phone((select id from listings)), null, 'téléphone visible si le vendeur l''accepte');

-- ── Commandes ── (vendeur a, acheteuse b, tiers c)
create temp table o (k text, id uuid); grant all on o to authenticated;
create function pg_temp.stock() returns numeric language sql as $$ select quantity from listings where title = 'Mil souna' $$;
create function pg_temp.o(n text) returns uuid language sql as $$ select id from o where k = n $$;
select pg_temp.login('a');
select throws_ok($$ select place_order((select id from listings), 10, 250, 'retrait') $$, 'P0001', 'OWN_LISTING', 'on ne commande pas sa propre annonce');
select pg_temp.login('b');
select throws_ok($$ select place_order((select id from listings), 501, 250, 'retrait') $$, 'P0001', 'OUT_OF_STOCK', 'pas plus que le stock');
select throws_ok($$ select place_order((select id from listings), 10, 1, 'retrait') $$, 'P0001', 'PRICE_CHANGED', 'prix imposé par l''annonce');
select throws_ok($$ select place_order((select id from listings), -5, 250, 'retrait') $$, 'P0001', 'INVALID_QUANTITY', 'quantité négative refusée');
select throws_ok($$ select place_order((select id from listings), 'NaN', 250, 'retrait') $$, 'P0001', null, 'quantité NaN refusée');
select throws_ok($$ select place_order((select id from listings), 10, 250, 'livraison') $$, '23514', null, 'livraison : lieu obligatoire');
select throws_ok($$ insert into orders (buyer_id, seller_id, title, unit, price_xof, quantity, total_xof, delivery) values (pg_temp.u('b'), pg_temp.u('a'), 'x', 'kg', 1, 1, 1, 'retrait') $$, '42501', null, 'pas d''écriture directe');
insert into o select '1', place_order((select id from listings), 100.5, 250, 'livraison', 'Marché de Kaolack', '+221770000000');
select is((select total_xof || '/' || status from orders), '25125/en_attente', 'total calculé par la base');
select is(pg_temp.stock(), 500.00, 'une demande ne bloque pas le stock');
select throws_ok($$ select place_order((select id from listings), 1, 250, 'retrait') $$, '23505', null, 'une seule demande en attente par annonce');
select throws_ok($$ select set_order_status(pg_temp.o('1'), 'confirmee') $$, 'P0001', 'ORDER_CHANGED', 'l''acheteur ne confirme pas lui-même');
select throws_ok($$ update orders set total_xof = 1 $$, '42501', null, 'montant non modifiable');
select pg_temp.login('c');
select is((select count(*)::int from orders), 0, 'commande invisible pour un tiers');
select throws_ok($$ select set_order_status(pg_temp.o('1'), 'annulee') $$, 'P0001', 'NOT_FOUND', 'un tiers n''y touche pas');
select pg_temp.login('d');
select is((select count(*)::int from orders), 0, 'ni la modération');
select pg_temp.login('a');
select is((select count(*)::int from notifications where type::text = 'order'), 1, 'vendeur prévenu');
select throws_ok($$ select set_order_status(pg_temp.o('1'), 'livree') $$, 'P0001', 'ORDER_CHANGED', 'pas de remise avant confirmation');
select set_order_status(pg_temp.o('1'), 'confirmee');
select is(pg_temp.stock(), 399.50, 'confirmer retire du stock');
select throws_ok($$ select set_order_status(pg_temp.o('1'), 'confirmee') $$, 'P0001', 'ORDER_CHANGED', 'pas de double confirmation');
select pg_temp.login('b');
select set_order_status(pg_temp.o('1'), 'annulee');
select is(pg_temp.stock(), 500.00, 'annuler rétablit le stock');
select is((select coalesce(buyer_phone, '-') || coalesce(place, '-') from orders), '--', 'téléphone et lieu effacés après annulation');
insert into o select '2', place_order((select id from listings), 400, 250, 'retrait');
select pg_temp.login('c');
insert into o select '3', place_order((select id from listings), 400, 250, 'retrait');
select pg_temp.login('a');
select set_order_status(pg_temp.o('2'), 'confirmee');
select throws_ok($$ select set_order_status(pg_temp.o('3'), 'confirmee') $$, 'P0001', 'OUT_OF_STOCK', 'pas de survente');
select set_order_status(pg_temp.o('3'), 'refusee');
select set_order_status(pg_temp.o('2'), 'livree');
select throws_ok($$ select set_order_status(pg_temp.o('2'), 'annulee') $$, 'P0001', 'ORDER_CHANGED', 'commande remise : définitive');
select is(pg_temp.stock(), 100.00, 'stock final exact');
select pg_temp.login('b');
insert into o select '4', place_order((select id from listings), 50, 250, 'retrait');
select pg_temp.login('a');
select set_order_status(pg_temp.o('4'), 'confirmee');

select pg_temp.login('b');
-- ── Messagerie ──
create temp table conv as select start_direct_conversation(pg_temp.u('a'), (select id from listings)) id;
select is(start_direct_conversation(pg_temp.u('a'), (select id from listings)), (select id from conv), 'conversation unique par annonce');
insert into messages (conversation_id, body) select id, 'Le mil est-il disponible ?' from conv;
insert into messages (conversation_id, body) select id, 'Bonjour ?' from conv;
select throws_ok($$ insert into messages (conversation_id, sender_id, body) select id, pg_temp.u('a'), 'faux' from conv $$, '42501', null, 'usurpation d''expéditeur refusée');
-- now() est figé dans une transaction : on recule la dernière lecture
reset role; update conversation_members set last_read_at = now() - interval '1 minute' where user_id = pg_temp.u('a');
select pg_temp.login('a');
select is((select unread from my_conversations()), 2, '2 messages non lus');
select is((select count(*)::int from notifications where type = 'message'), 1, 'une seule notification par conversation');
select is(unread_counts()->>'conversations', '1', 'badge messages');
select mark_conversation_read((select id from my_conversations()));
select is((select unread from my_conversations()), 0, 'marquée lue');
select pg_temp.login('c');
select is((select count(*)::int from messages), 0, 'un tiers ne lit pas les messages');
select is((select count(*)::int from conversation_members), 0, 'ni les participants');
select throws_ok($$ insert into messages (conversation_id, body) select id, 'intrus' from conv $$, '42501', null, 'ni n''écrit');
select throws_ok($$ insert into conversation_members (conversation_id, user_id) select id, pg_temp.u('c') from conv $$, '42501', null, 'ni ne s''ajoute');
select throws_ok($$ select join_community((select id from conv)) $$, 'P0001', 'FORBIDDEN', 'ni ne « rejoint » une conversation privée');
select lives_ok($$ select join_community((select id from conversations where title like '%Kaolack')) $$, 'rejoindre un groupe communautaire');
select is((select count(*)::int from presence), 0, 'présence non visible sans conversation commune');

-- ── Exploitation : isolation totale ──
select pg_temp.login('a');
insert into farms (id, name) values ('10000000-0000-0000-0000-000000000001', 'Champ A');
insert into animals (id, farm_id, tag, species, headcount) values ('20000000-0000-0000-0000-000000000001', '10000000-0000-0000-0000-000000000001', 'LOT1', 'volaille', 100);
insert into animal_events (animal_id, kind, value, amount_xof) values ('20000000-0000-0000-0000-000000000001', 'vente', 40, 120000);
insert into animal_events (animal_id, kind, value) values ('20000000-0000-0000-0000-000000000001', 'mortalite', 60);
select is((select status::text || headcount from animals), 'mort0', 'effectif à zéro : lot clôturé');
select throws_ok($$ insert into animal_events (animal_id, kind, value) values ('20000000-0000-0000-0000-000000000001', 'vente', 1) $$, 'P0001', 'INVALID_HEADCOUNT', 'pas de vente au-delà de l''effectif');
delete from animal_events where kind = 'vente';
select is((select status::text || headcount from animals), 'actif40', 'annuler une vente rétablit l''effectif');
select is((select count(*)::int from farm_transactions), 0, '… et retire la recette associée');
insert into animal_events (animal_id, kind, value, amount_xof) values ('20000000-0000-0000-0000-000000000001', 'vente', 10, 30000);
select is(farm_summary(extract(year from current_date)::int)->>'recettes', '30000', 'recettes dans la synthèse');
select pg_temp.login('b');
select is((select count(*)::int from farms) + (select count(*)::int from animals) + (select count(*)::int from farm_transactions), 0, 'exploitation d''autrui invisible');
select throws_ok($$ insert into plots (farm_id, name) values ('10000000-0000-0000-0000-000000000001', 'intrus') $$, '23503', null, 'rattachement à l''exploitation d''autrui refusé');

-- ── Blocage ──
select pg_temp.login('a');
insert into blocks (blocked_id) values (pg_temp.u('b'));
select is((select count(*)::int from follows), 0, 'bloquer rompt l''abonnement');
select pg_temp.login('b');
select is((select count(*)::int from posts where author_id = pg_temp.u('a')), 0, 'bloqué : ne voit plus les publications');
select throws_ok($$ select place_order((select post from ids offset 1), 1, 250, 'retrait') $$, 'P0001', 'NOT_FOUND', 'bloqué : ne commande plus');
select throws_ok($$ insert into messages (conversation_id, body) select id, 'insiste' from conv $$, '42501', null, 'bloqué : ne peut plus écrire');
select throws_ok($$ insert into follows (followed_id) values (pg_temp.u('a')) $$, '42501', null, 'bloqué : ne peut plus suivre');

-- ── Modération ──
insert into reports (target_type, target_id, reason) select 'listing', post, 'fraude' from ids offset 1;
select pg_temp.login('d');
select is((select count(*)::int from admin_reports()), 1, 'modérateur voit le signalement');
select is((select count(*)::int from messages), 0, 'modérateur ne lit pas les messages privés');
select lives_ok($$ select admin_set_hidden('listing', (select target_id from admin_reports()), true) $$, 'masquer l''annonce');
select lives_ok($$ select admin_resolve_report((select id from admin_reports()), 'traite') $$, 'clore le signalement');
select throws_ok($$ select admin_set_role(pg_temp.u('d'), 'admin') $$, 'P0001', 'FORBIDDEN', 'modérateur ≠ admin');
select throws_ok($$ select admin_set_suspended(pg_temp.u('e'), true) $$, 'P0001', 'FORBIDDEN', 'modérateur ne suspend pas un admin');
select lives_ok($$ select admin_set_suspended(pg_temp.u('a'), true, 'Fraude') $$, 'suspendre un membre');
select is((select count(*)::int from audit_log), 0, 'journal réservé aux admins');
select pg_temp.login('c');
select is((select count(*)::int from listings), 0, 'annonce masquée invisible');
select is((select count(*)::int from posts where author_id = pg_temp.u('a')), 0, 'contenus du suspendu invisibles');
select pg_temp.login('a');
select throws_ok($$ select create_post('actualite', 'encore moi') $$, '42501', null, 'suspendu : ne publie plus');
select pg_temp.login('e');
select is((select count(*)::int from audit_log), 3, 'actions journalisées');

-- ── Anti-spam ──
select pg_temp.login('c');
select throws_ok($$ do $x$ begin for i in 1..21 loop perform create_post('actualite', 'spam ' || i); end loop; end $x$ $$, 'P0001', 'RATE_LIMIT', 'limite de publications');

-- ── Anonyme ──
reset role; select set_config('role', 'anon', true), set_config('request.jwt.claims', '{"role":"anon"}', true);
select lives_ok('select count(*) from ' || t, 'anonyme lit ' || t) from unnest(array['posts','profiles','comments','tutorials','post_media','listings','listing_media','categories','regions','departments']) t;
select throws_ok($$ select * from profile_contacts $$, '42501', null, 'anonyme : pas de coordonnées');
select throws_ok($$ select * from messages $$, '42501', null, 'anonyme : pas de messages');
select throws_ok($$ select * from orders $$, '42501', null, 'anonyme : pas de commandes');
select throws_ok($$ insert into posts (body) values ('x') $$, '42501', null, 'anonyme : pas d''écriture');
select throws_ok($$ select delete_my_account() $$, '42501', null, 'anonyme : aucune RPC');

-- ── Effacement ──
reset role; select pg_temp.login('b');
select lives_ok($$ select delete_my_account() $$, 'supprimer son compte');
reset role;
select is(pg_temp.stock(), 100.00, 'compte acheteur supprimé : stock rendu');
select is((select count(*)::int from profiles where id = pg_temp.u('b')) + (select count(*)::int from messages), 0, 'données effacées');
select is((select count(*)::int from pg_tables where schemaname = 'public' and not rowsecurity), 0, 'RLS active sur toutes les tables');
select * from finish();
rollback;
