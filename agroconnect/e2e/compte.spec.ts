import { expect, login, mailLink, makeUser, PASSWORD, phone, root, uniq, test } from './helpers';

test('inscription, e-mail de confirmation, déconnexion, reconnexion', async ({ page }) => {
  const email = `awa.${uniq()}@exemple.test`;
  await page.goto('/inscription');
  await page.getByLabel('Prénom').fill('Awa');
  await page.getByLabel('Nom', { exact: true }).fill('Ndiaye');
  await page.getByLabel('Vous êtes').selectOption('agriculteur_eleveur');
  await page.locator('[name=region_id],select[name=region]').selectOption({ label: 'Kaolack' });
  await page.getByLabel('Département').selectOption({ label: 'Nioro du Rip' });
  await page.getByLabel('Téléphone').fill('123');
  await page.getByLabel('Adresse e-mail').fill(email);
  await page.getByLabel('Mot de passe').fill(PASSWORD);
  await page.getByRole('checkbox').check();
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'téléphone invalide' })).toBeVisible();
  await expect(page.getByLabel('Prénom')).toHaveValue('Awa'); // la saisie survit à l'erreur
  await page.getByLabel('Téléphone').fill('77 123 45 67');
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await expect(page.getByText('Un lien de confirmation')).toBeVisible();

  await page.goto(await mailLink(email));
  await expect(page.getByText('Montrez votre champ')).toBeVisible();
  const { data } = await root.from('profiles').select('id,commune,department:departments!profiles_department_id_region_id_fkey(name),contact:profile_contacts(phone,visibility)').eq('last_name', 'Ndiaye').order('created_at', { ascending: false }).limit(1).single();
  expect(data).toMatchObject({ department: { name: 'Nioro du Rip' }, contact: { phone: '+221771234567', visibility: 'private' } });

  await page.goto('/menu');
  await page.getByRole('button', { name: 'Se déconnecter' }).click();
  await expect(page).toHaveURL(/connexion/);
  await page.goto('/exploitation');
  await expect(page).toHaveURL(/connexion\?suite=%2Fexploitation/);
  await page.getByLabel('Adresse e-mail').fill(email);
  await page.getByLabel('Mot de passe').fill('mauvais123');
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page.getByText('E-mail ou mot de passe incorrect.')).toBeVisible();
  await page.getByLabel('Mot de passe').fill(PASSWORD);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page).toHaveURL(/exploitation$/);
});

test('mot de passe oublié', async ({ page }) => {
  const u = await makeUser('Fatou');
  await page.goto('/mot-de-passe-oublie');
  await page.getByLabel(/Adresse e-mail/).fill(u.email);
  await page.getByRole('button', { name: 'Recevoir le lien' }).click();
  await expect(page.getByText('Si un compte existe')).toBeVisible();
  const link = await mailLink(u.email);
  await page.goto(link);
  await page.getByLabel('Nouveau mot de passe').fill('Mil2026souna');
  await page.getByRole('button', { name: 'Changer le mot de passe' }).click();
  await expect(page.getByText('Mot de passe modifié')).toBeVisible();
  await page.context().clearCookies();
  await page.goto(link);
  await expect(page.getByText('Ce lien a expiré')).toBeVisible(); // usage unique
});

test('redirection externe refusée après connexion', async ({ page }) => {
  await login(page, await makeUser('Omar'), '//exemple.org/piege');
  expect(new URL(page.url()).host).toBe('127.0.0.1:3000');
});

test('profil, photo, confidentialité, langue, suppression du compte', async ({ page, browser }) => {
  const u = await makeUser('Khady'), other = await makeUser('Moussa');
  await login(page, u, '/profil/modifier');
  await page.locator('input[type=file]').setInputFiles('e2e/fixtures/photo.jpg');
  await expect(page.getByText('Photo mise à jour')).toBeVisible();
  await page.getByLabel('Type d’activité').fill('Maraîchère, oignon');
  await page.getByLabel('Produits proposés').fill('Oignon, tomate');
  await page.getByLabel('Téléphone').fill('781112233');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page).toHaveURL(new RegExp(`/profil/${u.id}$`));
  await expect(page.getByText('Maraîchère, oignon')).toBeVisible();

  const p2 = await phone(browser, other, `/profil/${u.id}`);
  await expect(p2.getByText('Maraîchère, oignon')).toBeVisible();
  await expect(p2.getByText('+221781112233')).toHaveCount(0);
  await page.goto('/profil/modifier');
  await page.getByLabel('Qui peut voir').selectOption('members');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page).toHaveURL(new RegExp(`/profil/${u.id}$`));
  await p2.reload();
  await expect(p2.getByText('+221781112233')).toBeVisible();

  await page.goto('/parametres');
  await page.getByLabel(/Langue/).selectOption('wo');
  await page.getByRole('button', { name: 'Enregistrer l’affichage' }).click();
  await expect(page.getByRole('navigation', { name: 'Navigation principale' }).getByText('Mbooloo')).toBeVisible();

  await page.getByLabel('Tapez SUPPRIMER').fill('supprimer');
  await page.getByRole('button', { name: 'Supprimer définitivement' }).click();
  await expect(page.getByRole('link', { name: 'Bindu' }).or(page.getByRole('link', { name: 'Créer un compte' })).first()).toBeVisible();
  expect((await root.from('profiles').select('id').eq('id', u.id)).data).toEqual([]);
  expect((await root.storage.from('media').list(u.id)).data).toEqual([]);
});
