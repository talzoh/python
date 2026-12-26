import { expect, login, makeUser, root, test } from './helpers';

const PUBLIC = ['/', '/connexion', '/inscription', '/mot-de-passe-oublie', '/marketplace', '/formations', '/communaute', '/communaute?vue=membres', '/communaute?vue=groupes', '/recherche?q=mil', '/regles', '/hors-ligne', '/p/inexistant'];
const MEMBER = ['/', '/publier', '/communaute?vue=groupes', '/marketplace/nouvelle', '/marketplace/mes-annonces', '/marketplace/favoris', '/marketplace/commandes', '/marketplace/commandes?vue=ventes', '/formations/nouvelle', '/messages', '/messages/nouveau', '/notifications', '/menu', '/enregistrements', '/parametres', '/profil/modifier', '/profil', '/exploitation', '/exploitation/cultures', '/exploitation/animaux', '/exploitation/finances'];
const ADMIN = ['/admin', '/admin/signalements', '/admin/verifications', '/admin/utilisateurs', '/admin/contenus', '/admin/categories', '/admin/journal'];

for (const [who, list] of [['visiteur', PUBLIC], ['membre', MEMBER], ['admin', ADMIN]] as const) {
  test(`toutes les pages ${who} : ni erreur, ni débordement horizontal, ni bouton sans nom`, async ({ page }) => {
    test.setTimeout(90_000);
    const problems: string[] = [];
    page.on('pageerror', (e) => problems.push(`${page.url()} ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error' && !/404/.test(m.text())) problems.push(`${page.url()} ${m.text()}`); });
    if (who !== 'visiteur') {
      const u = await makeUser('Visite');
      if (who === 'admin') await root.from('profiles').update({ role: 'admin' }).eq('id', u.id);
      await login(page, u);
    }
    for (const path of list) {
      await page.setViewportSize({ width: 360, height: 740 });
      await page.goto(path);
      await expect(page.locator('h1').first()).toBeAttached();
      const r = await page.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - innerWidth,
        unnamed: [...document.querySelectorAll('button,a')].filter((e) => !(e.textContent?.trim() || e.getAttribute('aria-label') || e.querySelector('[aria-label]'))).length,
        dead: [...document.querySelectorAll('a')].filter((a) => !a.getAttribute('href') || a.getAttribute('href') === '#').length,
      }));
      if (r.overflow > 0 || r.unnamed || r.dead) problems.push(`${path} ${JSON.stringify(r)}`);
    }
    expect(problems).toEqual([]);
  });
}

test('hors connexion : page de secours', async ({ page, context }) => {
  await page.goto('/regles');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.reload();
  await context.setOffline(true);
  await page.goto('/marketplace');
  await expect(page.getByRole('heading', { name: 'Vous êtes hors connexion' })).toBeVisible();
});

test('en-têtes de sécurité', async ({ request }) => {
  const h = (await request.get('/')).headers();
  expect(h['content-security-policy']).toContain("'strict-dynamic'");
  expect(h['x-frame-options']).toBe('DENY');
  expect(h['x-powered-by']).toBeUndefined();
});
