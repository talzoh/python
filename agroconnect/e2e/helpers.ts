import { execSync } from 'node:child_process';
import { test as base, type Browser, type Page, expect } from '@playwright/test';
import { createClient } from '@supabase/supabase-js';
import type { Database } from '../src/lib/database.types';

const env = Object.fromEntries(execSync('npx supabase status -o env', { stdio: ['ignore', 'pipe', 'ignore'], env: { ...process.env, DO_NOT_TRACK: '1' } }).toString()
  .split('\n').flatMap((l) => { const m = l.match(/^(\w+)="?(.*?)"?$/); return m ? [[m[1]!, m[2]!]] : []; })) as Record<string, string>;
if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(env.API_URL ?? '')) throw new Error('Tests réservés à la base locale');

/** Clé d'administration LOCALE : sert uniquement à préparer les comptes de test. */
export const root = createClient<Database>(env.API_URL!, env.SECRET_KEY ?? env.SERVICE_ROLE_KEY!, { auth: { persistSession: false } });
export const PASSWORD = 'Arachide2026';
export const uniq = () => Math.random().toString(36).slice(2, 8);
export type User = { id: string; email: string; name: string };

export async function makeUser(first: string, type = 'agriculteur', extra: Record<string, string> = {}): Promise<User> {
  const last = `T${uniq()}`, email = `${first.toLowerCase()}.${last.toLowerCase()}@exemple.test`;
  const { data, error } = await root.auth.admin.createUser({ email, password: PASSWORD, email_confirm: true, user_metadata: { first_name: first, last_name: last, account_type: type, region_id: '5', ...extra } });
  if (error) throw error;
  return { id: data.user.id, email, name: `${first} ${last}` };
}

/** Next diffuse la page en flux : attendre que la copie masquée du contenu soit mise en place. */
function settled(page: Page) {
  const wait = () => page.waitForFunction(() => document.readyState !== 'loading' && !document.querySelector('body > div[hidden][id^="S:"]'), undefined, { timeout: 3000 })
    .catch(() => {}); // une page « introuvable » conserve ce fragment masqué
  const [goto, reload] = [page.goto.bind(page), page.reload.bind(page)];
  page.goto = async (...a) => { const r = await goto(...a); await wait(); return r; };
  page.reload = async (...a) => { const r = await reload(...a); await wait(); return r; };
  return page;
}
export const test = base.extend({ page: async ({ page }, use) => { await use(settled(page)); } });
export { expect };

export async function login(page: Page, u: User, to = '/') {
  await page.goto(`/connexion?suite=${encodeURIComponent(to)}`);
  await page.getByLabel('Adresse e-mail').fill(u.email);
  await page.getByLabel('Mot de passe').fill(PASSWORD);
  await page.getByRole('button', { name: 'Se connecter' }).click();
  await expect(page).not.toHaveURL(/connexion/);
}

/** Session isolée, comme un deuxième téléphone. */
export async function phone(browser: Browser, u: User, to = '/') {
  const page = settled(await (await browser.newContext()).newPage());
  await login(page, u, to);
  return page;
}

export async function mailLink(email: string): Promise<string> {
  for (let i = 0; i < 20; i++) {
    const { messages } = await (await fetch(`${env.MAILPIT_URL}/api/v1/search?query=${encodeURIComponent(`to:${email}`)}`)).json();
    if (messages?.length) {
      const { HTML } = await (await fetch(`${env.MAILPIT_URL}/api/v1/message/${messages[0].ID}`)).json();
      await fetch(`${env.MAILPIT_URL}/api/v1/messages`, { method: 'DELETE', body: JSON.stringify({ IDs: [messages[0].ID] }) });
      return HTML.match(/href="([^"]+)"/)[1].replaceAll('&amp;', '&');
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('E-mail non reçu');
}
