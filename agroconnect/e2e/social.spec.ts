import { expect, login, makeUser, phone, root, uniq, test } from './helpers';

test('photo et vidéo : compression, envoi, affichage', async ({ page }) => {
  const u = await makeUser('Ibrahima'), text = `Récolte de mil ${uniq()}`;
  await login(page, u, '/publier');
  await page.getByLabel('Votre texte').fill(text);
  await page.reload();
  await expect(page.getByLabel('Votre texte')).toHaveValue(text); // brouillon conservé
  await page.getByText('Récolte', { exact: true }).click();
  await page.locator('input[type=file]').setInputFiles(['e2e/fixtures/photo.jpg', 'e2e/fixtures/video.webm']);
  await expect(page.getByRole('button', { name: 'Retirer ce fichier' })).toHaveCount(2, { timeout: 30_000 });
  await page.getByRole('button', { name: 'Publier' }).click();
  const card = page.getByRole('article').filter({ hasText: text });
  await expect(card).toBeVisible();
  const img = card.locator('img[alt^="Photo de"]').first();
  await expect.poll(() => img.evaluate((i: HTMLImageElement) => i.naturalWidth)).toBeGreaterThan(300);
  const { data } = await root.from('post_media').select('kind,width,size_bytes,path').order('position').eq('post_id', (await root.from('posts').select('id').eq('body', text).single()).data!.id);
  expect(data![0]).toMatchObject({ kind: 'image', width: 1280 });
  expect(data![1]!.kind).toBe('video');
  expect(data![1]!.size_bytes!).toBeLessThan(1_500_000); // original : environ 2,5 Mo
  await card.getByRole('button', { name: /Lire la vidéo/ }).click();
  await expect.poll(() => card.locator('video').evaluate((v: HTMLVideoElement) => v.readyState)).toBeGreaterThan(1);
  await page.goto('/publier');
  await expect(page.getByLabel('Votre texte')).toHaveValue('');
});

test('question, réponses, notification en direct, réponse retenue', async ({ browser }) => {
  const [a, b] = await Promise.all([makeUser('Awa'), makeUser('Binta')]), q = `Mildiou sur oignon ${uniq()}`;
  const pa = await phone(browser, a, '/publier?type=question');
  await pa.getByLabel('Votre question').fill(q);
  await pa.getByRole('button', { name: 'Publier' }).click();
  await expect(pa.getByText(q)).toBeVisible();
  const { data: post } = await root.from('posts').select('id').eq('body', q).single();
  const pb = await phone(browser, b, `/p/${post!.id}`);
  await pb.getByRole('button', { name: /J’aime \(0\)/ }).click();
  await expect(pb.getByRole('button', { name: /J’aime \(1\)/ })).toBeVisible();
  await pb.getByLabel('Votre commentaire').fill('Espacez les arrosages.');
  await pb.getByRole('button', { name: 'Commenter' }).click();
  await expect(pb.getByText('Espacez les arrosages.')).toBeVisible();
  // sans recharger : le compteur de A bouge
  await expect(pa.getByRole('link', { name: /Notifications, 2 non lues/ })).toBeVisible();
  await pa.getByRole('link', { name: /Notifications/ }).click();
  await expect(pa.getByText('a répondu à votre question.')).toBeVisible();
  await pa.getByText('a répondu à votre question.').click();
  await pa.getByRole('button', { name: 'Retenir cette réponse' }).click();
  await expect(pa.getByText('Réponse retenue')).toBeVisible();
  await pa.getByRole('button', { name: 'Répondre' }).first().click();
  await pa.getByLabel('Votre réponse').fill('Merci !');
  await pa.locator('form').filter({ has: pa.getByLabel('Votre réponse') }).getByRole('button').click();
  await expect(pa.getByText('Merci !')).toBeVisible();
  await pb.reload();
  await pb.getByRole('button', { name: 'Supprimer' }).click();
  await pb.getByRole('button', { name: 'Oui' }).click();
  await expect(pb.getByText('Espacez les arrosages.')).toHaveCount(0);
});

test('suivre, partager, enregistrer, modifier, supprimer, rechercher', async ({ page }) => {
  const [a, b] = await Promise.all([makeUser('Cheikh'), makeUser('Dieynaba')]), word = `sésame${uniq()}`;
  const { data: post } = await root.from('posts').insert({ author_id: a.id, body: `Semis de ${word}` }).select('id').single();
  await login(page, b, `/profil/${a.id}`);
  await page.getByRole('button', { name: 'Suivre' }).click();
  await expect(page.getByRole('button', { name: 'Abonné(e)' })).toBeVisible();
  await page.goto('/?fil=abonnements');
  const card = page.getByRole('article').filter({ hasText: word });
  await card.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(card.getByRole('button', { name: 'Enregistrer' })).toHaveAttribute('aria-pressed', 'true');
  await page.waitForLoadState('networkidle');
  await page.goto('/enregistrements');
  await expect(page.getByText(word)).toBeVisible();
  await page.getByRole('button', { name: /Partager/ }).click();
  await page.getByRole('link', { name: 'Partager sur mon fil' }).click();
  await page.getByLabel(/Votre commentaire/).fill(`Très utile ${word}`);
  await page.getByRole('button', { name: 'Publier' }).click();
  await expect(page.getByRole('article').filter({ hasText: `Très utile ${word}` })).toContainText(`Semis de ${word}`);
  expect((await root.from('posts').select('shares_count').eq('id', post!.id).single()).data!.shares_count).toBe(1);
  // recherche sans accent ni majuscule
  await page.goto(`/recherche?q=${word.replace('é', 'E').toUpperCase()}`);
  await expect(page.getByRole('article').filter({ hasText: `Semis de ${word}` }).first()).toBeVisible();

  const { data: mine } = await root.from('posts').insert({ author_id: b.id, body: 'Brouillon' }).select('id').single();
  await page.goto(`/p/${mine!.id}/modifier`);
  await page.getByLabel('Texte').fill('Texte corrigé');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByText('Texte corrigé')).toBeVisible();
  await page.getByRole('button', { name: 'Options de la publication' }).click();
  await page.getByRole('button', { name: 'Supprimer' }).click();
  await page.getByRole('button', { name: 'Oui' }).click();
  await expect(page).toHaveURL('/');
  expect((await root.from('posts').select('id').eq('id', mine!.id)).data).toEqual([]);
});

test('tutoriel : étapes, matériel, coût, recherche', async ({ page }) => {
  const t = uniq();
  await login(page, await makeUser('Samba', 'technicien'), '/formations/nouvelle');
  await page.getByLabel('Titre').fill(`Construire un poulailler ${t}`);
  await page.locator('[name=category_id]').selectOption({ label: 'Aviculture' });
  await page.getByLabel('Description').fill('Pour cinquante pondeuses en zone sahélienne.');
  await page.getByLabel('Matériel nécessaire 1').fill('Grillage');
  await page.getByLabel('Étapes 1').fill('Choisir un terrain ventilé');
  await page.getByRole('button', { name: 'Ajouter une ligne' }).last().click();
  await page.getByLabel('Étapes 2').fill('Monter la charpente');
  await page.getByLabel('Coût estimatif').fill('150 000');
  await page.getByRole('button', { name: 'Publier le tutoriel' }).click();
  await expect(page.getByRole('heading', { name: 'Étapes' })).toBeVisible();
  await expect(page.getByText(/150.000 FCFA/)).toBeVisible();
  await page.goto(`/formations?q=POULAILLER ${t}`);
  await expect(page.getByRole('heading', { name: `Construire un poulailler ${t}` })).toBeVisible();
});

test('pagination du fil', async ({ page }) => {
  const u = await makeUser('Pape');
  await root.from('posts').insert(Array.from({ length: 23 }, (_, i) => ({ author_id: u.id, body: `Série ${i}`, created_at: new Date(Date.now() - i * 60000).toISOString() })));
  await login(page, u, `/profil/${u.id}`);
  await expect(page.getByRole('article').first()).toBeVisible();
  await expect.poll(async () => { await page.mouse.wheel(0, 4000); return page.getByRole('article').count(); }, { timeout: 15_000 }).toBe(23);
  await expect(page.getByRole('button', { name: 'Voir plus' })).toHaveCount(0);
});
