import { expect, login, makeUser, phone, root, uniq, test } from './helpers';

test('annonce : publier, filtrer, favori, contacter, stock, supprimer', async ({ browser }) => {
  const [v, a] = await Promise.all([makeUser('Vendeur', 'eleveur', { phone: '+221770001122' }), makeUser('Acheteur', 'acheteur')]), name = `Bélier Ladoum ${uniq()}`;
  const pv = await phone(browser, v, '/marketplace/nouvelle');
  await pv.locator('input[type=file]').setInputFiles('e2e/fixtures/photo.jpg');
  await expect(pv.getByRole('button', { name: 'Retirer ce fichier' })).toBeVisible();
  await pv.getByLabel('Nom du produit').fill(name);
  await pv.locator('[name=category_id]').selectOption({ label: 'Bétail' });
  await pv.getByLabel('Prix en FCFA').fill('350 000');
  await pv.locator('[name=unit]').selectOption('tête');
  await pv.getByLabel('Quantité disponible').fill('3');
  await pv.locator('[name=region_id],select[name=region]').selectOption({ label: 'Thiès' });
  await pv.getByLabel(/Prix négociable/).check();
  await pv.getByLabel(/Afficher mon téléphone/).check();
  await pv.getByRole('button', { name: 'Publier l’annonce' }).click();
  await expect(pv.getByRole('heading', { name })).toBeVisible();
  const url = pv.url();

  const pa = await phone(browser, a, `/marketplace?q=${encodeURIComponent(name.replace('é', 'e').toLowerCase())}`);
  await expect(pa.getByRole('heading', { name })).toBeVisible();
  await pa.getByText('Filtrer et trier').click();
  await pa.getByLabel('Prix maximum').fill('300000');
  await pa.getByRole('button', { name: 'Appliquer les filtres' }).click();
  await expect(pa.locator('#contenu').getByText('Aucune annonce ne correspond')).toBeVisible();
  await pa.locator('#contenu').getByLabel('Prix maximum').filter({ visible: true }).fill('400000');
  await pa.locator('select[name=region]').filter({ visible: true }).selectOption({ label: 'Thiès' });
  await pa.getByRole('button', { name: 'Appliquer les filtres' }).click();
  await pa.getByRole('button', { name: 'Ajouter aux favoris' }).click();
  await expect(pa.getByRole('button', { name: 'Retirer des favoris' })).toBeVisible();
  await pa.waitForLoadState('networkidle');
  await pa.goto('/marketplace/favoris');
  await pa.getByRole('link', { name: new RegExp(name) }).click();
  await expect(pa.getByRole('link', { name: /Appeler \+221770001122/ })).toBeVisible();
  await pa.getByRole('button', { name: 'Écrire au vendeur' }).click();
  await expect(pa.getByText(`Annonce : ${name}`)).toBeVisible();
  await pa.getByLabel('Votre message').fill('Toujours disponible ?');
  await pa.getByRole('button', { name: 'Envoyer' }).click();
  await expect(pa.getByText('Toujours disponible ?')).toBeVisible();

  await pv.goto('/messages');
  await expect(pv.getByText(`Annonce : ${name}`)).toBeVisible();
  await pv.goto(url);
  await pv.getByLabel(/Stock/).fill('0');
  await pv.getByRole('button', { name: 'Mettre à jour' }).click();
  await expect(pv.getByText('Mis à jour.')).toBeVisible();
  await pa.goto(`/marketplace?q=${encodeURIComponent(name)}`);
  await expect(pa.locator('#contenu').getByText('Aucune annonce ne correspond')).toBeVisible();
  await pv.goto(`${url}/modifier`);
  await pv.getByLabel('Prix en FCFA').fill('320000');
  await pv.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(pv.getByText(/320.000 FCFA/).first()).toBeVisible();
  await expect(pv.locator('img[alt^="Bélier"]')).toHaveCount(1); // la photo survit à la modification
  await pv.getByRole('button', { name: 'Supprimer' }).click();
  await pv.getByRole('button', { name: 'Oui' }).click();
  await expect(pv).toHaveURL(/mes-annonces/);
  expect((await root.storage.from('media').list(v.id)).data).toEqual([]);
});

test('messagerie en temps réel : texte, lecture, photo, vocal, document, recherche, suppression', async ({ browser }) => {
  const [a, b] = await Promise.all([makeUser('Alioune'), makeUser('Bineta')]);
  const pa = await phone(browser, a, `/profil/${b.id}`);
  await pa.getByRole('button', { name: 'Envoyer un message' }).click();
  await pa.waitForURL(/messages\/[0-9a-f-]{36}/);
  const pb = await phone(browser, b, new URL(pa.url()).pathname);
  await expect(pb.getByText('Écrivez le premier message.')).toBeVisible();
  await pb.waitForTimeout(1500); // abonnement temps réel établi
  await pa.getByLabel('Votre message').fill('Bonjour Bineta');
  await pa.getByRole('button', { name: 'Envoyer' }).click();
  await expect(pb.getByText('Bonjour Bineta')).toBeVisible(); // sans rechargement
  await expect(pa.getByLabel('Lu', { exact: true })).toBeVisible();
  await expect(pa.getByText('En ligne')).toBeVisible({ timeout: 1000 }).catch(async () => { await pa.reload(); await expect(pa.getByText('En ligne')).toBeVisible(); });

  await pb.locator('input[type=file]').setInputFiles('e2e/fixtures/photo.jpg');
  await expect.poll(() => pa.getByAltText('Photo envoyée').evaluate((i: HTMLImageElement) => i.naturalWidth).catch(() => 0)).toBe(1280);
  await pb.locator('input[type=file]').setInputFiles('e2e/fixtures/fiche.pdf');
  await expect(pa.getByRole('link', { name: /fiche.pdf/ })).toBeVisible();
  await pb.getByRole('button', { name: 'Enregistrer une note vocale' }).click();
  await expect(pb.getByText('Enregistrement 0:02')).toBeVisible();
  await pb.getByRole('button', { name: 'Envoyer' }).click();
  await expect(pa.getByLabel(/Note vocale de/)).toBeVisible();

  await pa.getByRole('button', { name: 'Rechercher dans la conversation' }).click();
  await pa.getByLabel('Rechercher un mot').fill('BINETA');
  await expect(pa.getByText('Bonjour Bineta')).toBeVisible();
  await expect(pa.getByAltText('Photo envoyée')).toHaveCount(0);
  await pa.getByRole('button', { name: 'Fermer la recherche' }).click();
  await pa.getByRole('button', { name: /Options du message/ }).first().click();
  await pa.getByRole('button', { name: 'Supprimer pour tous' }).click();
  await expect(pb.getByText('Message supprimé')).toBeVisible();
  await expect(pb.getByText('Bonjour Bineta')).toHaveCount(0);
});

test('groupes : création, communauté régionale, départ', async ({ browser }) => {
  const [a, b] = await Promise.all([makeUser('Aissatou'), makeUser('Babacar')]), g = `Coopérative ${uniq()}`;
  const pa = await phone(browser, a, '/messages/nouveau');
  await pa.getByLabel('Nom du groupe').fill(g);
  await pa.getByLabel('Ajouter des membres').fill(b.name);
  await pa.getByRole('button', { name: new RegExp(b.name) }).click();
  await pa.getByRole('button', { name: 'Créer le groupe' }).click();
  await expect(pa.getByRole('heading', { name: g })).toBeVisible();
  await pa.getByLabel('Votre message').fill('Réunion jeudi');
  await pa.getByRole('button', { name: 'Envoyer' }).click();
  const pb = await phone(browser, b, '/messages');
  await pb.getByText(g).click();
  await expect(pb.getByText('Réunion jeudi')).toBeVisible();
  await pb.getByRole('heading', { name: g }).click();
  await pb.getByRole('button', { name: 'Quitter le groupe' }).click();
  await expect(pb).toHaveURL(/messages$/);
  await expect(pb.getByText(g)).toHaveCount(0);
  await pb.goto('/communaute?vue=groupes');
  await pb.getByRole('listitem').filter({ hasText: 'Producteurs — Kaolack' }).getByRole('button', { name: 'Rejoindre' }).click();
  await expect(pb.getByRole('heading', { name: 'Producteurs — Kaolack' })).toBeVisible();
});
