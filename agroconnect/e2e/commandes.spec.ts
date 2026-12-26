import { expect, login, makeUser, phone, root, test, uniq, type User } from './helpers';

async function makeListing(seller: User, title: string, quantity: number, unit = 'tête', price_xof = 350_000) {
  const { data: cat } = await root.from('categories').select('id').eq('scope', 'market').limit(1).single();
  const { data, error } = await root.from('listings').insert({ seller_id: seller.id, category_id: cat!.id, title, price_xof, unit, quantity, region_id: 5 }).select('id').single();
  if (error) throw error;
  return data.id;
}
const stock = async (id: string) => (await root.from('listings').select('quantity').eq('id', id).single()).data!.quantity;

test('commande : passer, confirmer, stock, remise, annulation', async ({ browser }) => {
  const [v, a] = await Promise.all([makeUser('Vendeuse', 'eleveur'), makeUser('Client', 'acheteur')]), name = `Bélier ${uniq()}`;
  const id = await makeListing(v, name, 5);
  const [pv, pa] = await Promise.all([phone(browser, v, '/marketplace/commandes?vue=ventes'), phone(browser, a, `/marketplace/${id}`)]);
  await expect(pv.getByText('Aucune commande reçue.')).toBeVisible();
  await pa.getByRole('link', { name: 'Commander' }).click();
  await pa.getByLabel('Quantité (tête)').fill('6');
  await pa.getByRole('button', { name: 'Envoyer la commande' }).click();
  await expect(pa.getByText('La quantité dépasse le stock disponible.')).toBeVisible();
  await pa.getByLabel('Quantité (tête)').fill('2');
  await expect(pa.getByText(/700.000 FCFA/)).toBeVisible();
  await pa.getByLabel('Livraison').check();
  await pa.getByLabel('Lieu de livraison').fill('Marché central, Kaolack');
  await pa.getByLabel('Votre téléphone').fill('77 123 45 67');
  await pa.getByRole('button', { name: 'Envoyer la commande' }).click();
  await expect(pa.getByText('Le vendeur doit encore confirmer.')).toBeVisible();
  expect(await stock(id)).toBe(5); // rien n'est bloqué avant l'accord du vendeur

  await pv.getByRole('link', { name: new RegExp(name) }).click(); // arrivée en direct, sans recharger
  await expect(pv.getByText('Livraison : Marché central, Kaolack')).toBeVisible();
  await expect(pv.getByRole('link', { name: 'Appeler +221771234567' })).toBeVisible();
  await pv.getByRole('button', { name: 'Confirmer la commande' }).click();
  await pv.getByRole('button', { name: 'Oui, confirmer' }).click();
  await expect(pv.getByRole('button', { name: 'Marquer comme remise' })).toBeVisible();
  expect(await stock(id)).toBe(3);
  await expect(pa.getByText('Le vendeur vous réserve ce produit.')).toBeVisible(); // en direct
  await pv.getByRole('button', { name: 'Marquer comme remise' }).click();
  await pv.getByRole('button', { name: 'Oui, terminé' }).click();
  await expect(pv.getByText('Vente terminée.')).toBeVisible();
  await pa.goto('/notifications');
  await expect(pa.getByText(`a confirmé votre commande « ${name} ».`)).toBeVisible();
  await pa.getByText(`a marqué comme remise la commande « ${name} ».`).click();
  await expect(pa.getByText('Commande terminée.')).toBeVisible();

  await pa.goto(`/marketplace/${id}/commander`);
  await pa.getByRole('button', { name: 'Envoyer la commande' }).click();
  await expect(pa.getByText('Le vendeur doit encore confirmer.')).toBeVisible();
  await pa.getByRole('button', { name: 'Annuler la commande' }).click();
  await pa.getByRole('button', { name: 'Oui' }).click();
  await expect(pa.getByText('Vous avez annulé cette commande.')).toBeVisible();
  await pv.goto(pa.url());
  await expect(pv.getByText('Commande annulée par l’acheteur.')).toBeVisible();
  // un tiers ne voit rien
  const pt = await phone(browser, await makeUser('Tiers'), new URL(pa.url()).pathname);
  await expect(pt.getByText(name)).toHaveCount(0);
  await pa.goto('/marketplace/commandes');
  await expect(pa.getByRole('listitem').filter({ hasText: name })).toHaveCount(2);
});

test('liste de démarrage : progresse, se masque', async ({ page }) => {
  const [u, other] = await Promise.all([makeUser('Nouvelle'), makeUser('Voisine')]);
  await login(page, u);
  await expect(page.getByRole('heading', { name: /Bien démarrer 0 sur 4/ })).toBeVisible();
  await root.from('follows').insert({ follower_id: u.id, followed_id: other.id });
  await makeListing(u, `Niébé ${uniq()}`, 50, 'kg', 600);
  await page.reload();
  await expect(page.getByRole('heading', { name: /Bien démarrer 2 sur 4/ })).toBeVisible();
  await page.getByRole('button', { name: 'Masquer' }).click();
  await expect(page.getByRole('heading', { name: /Bien démarrer/ })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole('heading', { name: /Bien démarrer/ })).toHaveCount(0);
});

/** Contraste WCAG AA de chaque texte visible, sur le premier fond opaque derrière lui. */
const lowContrast = () => {
  const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  const rgba = (c: string) => { cv.clearRect(0, 0, 1, 1); cv.fillStyle = c; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data; return [d[0]!, d[1]!, d[2]!, d[3]! / 255]; };
  const lum = (c: number[]) => { const [r, g, b] = c.map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!; };
  const over = (top: number[], bottom: number[]) => [0, 1, 2].map((i) => top[i]! * top[3]! + bottom[i]! * (1 - top[3]!));
  const out: string[] = [];
  for (const e of document.querySelectorAll<HTMLElement>('body *')) {
    if (![...e.childNodes].some((n) => n.nodeType === 3 && n.textContent!.trim()) || !e.checkVisibility() || e.closest('script,style,:disabled,option')) continue;
    const layers: number[][] = [];
    for (let p: HTMLElement | null = e; p; p = p.parentElement) { const c = rgba(getComputedStyle(p).backgroundColor); if (c[3]! > 0) layers.push(c); if (c[3] === 1) break; }
    const bg = layers.reverse().reduce((b, l) => over(l, b), [255, 255, 255]), s = getComputedStyle(e), fg = over(rgba(s.color), bg);
    const [x, y] = [lum(fg), lum(bg)], ratio = (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05), size = parseFloat(s.fontSize);
    if (ratio < (size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700) ? 3 : 4.5)) out.push(`${ratio.toFixed(1)} « ${e.textContent!.trim().slice(0, 30)} »`);
  }
  return [...new Set(out)];
};
for (const theme of ['clair', 'sombre'] as const) {
  test(`thème ${theme} : réglage conservé et textes lisibles`, async ({ browser }) => {
    const [u, b] = await Promise.all([makeUser('Theme'), makeUser('Ami', 'eleveur')]);
    const id = await makeListing(b, `Chèvre ${uniq()}`, 4), page = await phone(browser, u, '/parametres');
    await page.getByLabel('Thème').selectOption(theme);
    await page.getByRole('button', { name: 'Enregistrer l’affichage' }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', theme);
    const card = await page.evaluate(() => getComputedStyle(document.querySelector('.panel')!).backgroundColor);
    expect(card).toBe(theme === 'sombre' ? 'rgb(23, 35, 28)' : 'rgb(255, 255, 255)');
    await page.goto(`/marketplace/${id}/commander`);
    await page.getByRole('button', { name: 'Envoyer la commande' }).click();
    await page.waitForURL(/commandes\/[0-9a-f-]{36}/);
    const order = new URL(page.url()).pathname, bad: string[] = [];
    for (const path of ['/', '/marketplace', `/marketplace/${id}`, `/marketplace/${id}/commander`, order, '/marketplace/commandes', '/notifications', '/messages', '/exploitation', '/menu', '/parametres', `/profil/${u.id}`, '/publier', '/marketplace/nouvelle', '/regles']) {
      await page.goto(path);
      for (const x of await page.evaluate(lowContrast)) bad.push(`${path} ${x}`);
    }
    expect(bad).toEqual([]);
  });
}
