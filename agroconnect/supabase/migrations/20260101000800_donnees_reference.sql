-- Données de référence : 14 régions et 46 départements du Sénégal, catégories, groupes communautaires
insert into public.regions (name) values
  ('Dakar'), ('Diourbel'), ('Fatick'), ('Kaffrine'), ('Kaolack'), ('Kédougou'), ('Kolda'), ('Louga'), ('Matam'), ('Saint-Louis'), ('Sédhiou'), ('Tambacounda'), ('Thiès'), ('Ziguinchor');
insert into public.departments (region_id, name)
select r.id, d.name from public.regions r join (values
  ('Dakar','Dakar'), ('Dakar','Pikine'), ('Dakar','Guédiawaye'), ('Dakar','Rufisque'), ('Dakar','Keur Massar'),
  ('Diourbel','Bambey'), ('Diourbel','Diourbel'), ('Diourbel','Mbacké'),
  ('Fatick','Fatick'), ('Fatick','Foundiougne'), ('Fatick','Gossas'),
  ('Kaffrine','Birkelane'), ('Kaffrine','Kaffrine'), ('Kaffrine','Koungheul'), ('Kaffrine','Malem Hodar'),
  ('Kaolack','Guinguinéo'), ('Kaolack','Kaolack'), ('Kaolack','Nioro du Rip'),
  ('Kédougou','Kédougou'), ('Kédougou','Salémata'), ('Kédougou','Saraya'),
  ('Kolda','Kolda'), ('Kolda','Médina Yoro Foulah'), ('Kolda','Vélingara'),
  ('Louga','Kébémer'), ('Louga','Linguère'), ('Louga','Louga'),
  ('Matam','Kanel'), ('Matam','Matam'), ('Matam','Ranérou'),
  ('Saint-Louis','Dagana'), ('Saint-Louis','Podor'), ('Saint-Louis','Saint-Louis'),
  ('Sédhiou','Bounkiling'), ('Sédhiou','Goudomp'), ('Sédhiou','Sédhiou'),
  ('Tambacounda','Bakel'), ('Tambacounda','Goudiry'), ('Tambacounda','Koumpentoum'), ('Tambacounda','Tambacounda'),
  ('Thiès','Mbour'), ('Thiès','Thiès'), ('Thiès','Tivaouane'),
  ('Ziguinchor','Bignona'), ('Ziguinchor','Oussouye'), ('Ziguinchor','Ziguinchor')
) as d(region, name) on d.region = r.name and r.country_code = 'SN';
insert into public.categories (scope, slug, name_fr, name_wo, position) values
  ('social','agriculture','Agriculture','Mbay',1),
  ('social','elevage','Élevage','Càmm',2),
  ('social','maraichage','Maraîchage',null,3),
  ('social','cereales','Céréales',null,4),
  ('social','arboriculture','Arboriculture',null,5),
  ('social','aviculture','Aviculture','Càmmu ginaar',6),
  ('social','bovin','Bovin','Nag',7),
  ('social','ovin-caprin','Ovin et caprin','Xar ak bëy',8),
  ('social','pisciculture','Pisciculture','Càmmu jën',9),
  ('social','techniques-innovations','Techniques et innovations',null,10),
  ('social','conseils-formations','Conseils et formations',null,11);
insert into public.categories (scope, slug, name_fr, name_wo, position) values
  ('market','cereales-recoltes','Céréales et récoltes',null,1),
  ('market','fruits-legumes','Fruits et légumes',null,2),
  ('market','betail','Bétail','Jur',3),
  ('market','volailles','Volailles','Ginaar',4),
  ('market','poissons','Poissons','Jën',5),
  ('market','semences','Semences','Jiwu',6),
  ('market','engrais','Engrais',null,7),
  ('market','phytosanitaires','Produits phytosanitaires',null,8),
  ('market','aliments-animaux','Aliments pour animaux',null,9),
  ('market','machines-equipements','Machines et équipements agricoles',null,10),
  ('market','materiel-elevage','Matériel d’élevage',null,11);
insert into public.conversations (kind, title, description, region_id)
select 'community', 'Producteurs — ' || name, 'Échanges entre membres de la région ' || name, id from public.regions order by name;
insert into public.conversations (kind, title, description, category_id)
select 'community', name_fr, 'Groupe de spécialité : ' || lower(name_fr), id from public.categories where scope = 'social' order by position;
