import type { Metadata } from 'next';
import Link from 'next/link';
import { db, getCategories, getMe, getRegions } from '@/lib/supabase/server';
import { getLang } from '@/lib/i18n.server';
import { catName, translate } from '@/lib/i18n';
import { fetchPosts, PERSON, type Person } from '@/lib/queries';
import { ACCOUNT_TYPES } from '@/lib/labels';
import { searchWords } from '@/lib/format';
import type { Enums } from '@/lib/database.types';
import { joinCommunity } from '@/actions/messages';
import { ActionForm } from '@/components/forms';
import { Avatar, Empty, Field, Input, Name, PageTitle, Select, Tabs } from '@/components/ui';
import { FollowButton } from '@/components/social-actions';
import { PostFeed } from '@/components/feeds';

export const metadata: Metadata = { title: 'Communauté' };
type Q = { vue?: string; categorie?: string; q?: string; region?: string; type?: string };

export default async function Page({ searchParams }: { searchParams: Promise<Q> }) {
  const [q, me, lang] = await Promise.all([searchParams, getMe(), getLang()]);
  const t = translate(lang);
  const view = q.vue === 'groupes' || q.vue === 'membres' || q.vue === 'questions' ? q.vue : 'fil';
  return (
    <div className="space-y-3">
      <PageTitle action={me && view === 'questions' && <Link href="/publier?type=question" className="btn-mais">Poser une question</Link>}>{t('Communauté')}</PageTitle>
      <Tabs label="Communauté" current={view} items={[
        { key: 'fil', href: '/communaute', label: 'Par thème' }, { key: 'questions', href: '/communaute?vue=questions', label: t('Questions') },
        { key: 'groupes', href: '/communaute?vue=groupes', label: t('Groupes') }, { key: 'membres', href: '/communaute?vue=membres', label: t('Membres') }]} />
      {view === 'groupes' ? <Groups meId={me?.id} /> : view === 'membres' ? <Members q={q} meId={me?.id} /> : <Topics q={q} view={view} auth={!!me} lang={lang} />}
    </div>
  );
}

async function Topics({ q, view, auth, lang }: { q: Q; view: string; auth: boolean; lang: 'fr' | 'wo' }) {
  const cats = await getCategories('social');
  const category = Number(q.categorie) || undefined;
  const filter = { category, kind: view === 'questions' ? ('question' as const) : undefined };
  const posts = await fetchPosts(await db(), auth, filter);
  const href = (id?: number) => { const p = new URLSearchParams(); if (view === 'questions') p.set('vue', 'questions'); if (id) p.set('categorie', String(id)); return `/communaute?${p}`; };
  return <>
    <nav aria-label="Catégories" className="no-bar flex gap-2 overflow-x-auto px-3 py-1 sm:flex-wrap sm:px-0">
      <Link href={href()} className={`chip ${category ? '' : 'chip-on'}`}>Tout</Link>
      {cats.map((c) => <Link key={c.id} href={href(c.id)} className={`chip ${category === c.id ? 'chip-on' : ''}`}>{catName(c, lang)}</Link>)}
    </nav>
    {posts.length === 0 && <Empty action={<Link href={`/publier${view === 'questions' ? '?type=question' : ''}`} className="btn-primary">{view === 'questions' ? 'Poser une question' : 'Publier'}</Link>}>Rien ici pour le moment.</Empty>}
    <PostFeed key={`${view}-${category}`} initial={posts} filter={filter} />
  </>;
}

async function Groups({ meId }: { meId?: string }) {
  if (!meId) return <Empty action={<Link href="/connexion?suite=/communaute?vue=groupes" className="btn-primary">Se connecter</Link>}>Connectez-vous pour rejoindre le groupe de votre région ou de votre spécialité.</Empty>;
  const sb = await db();
  const [{ data: groups }, { data: mine }] = await Promise.all([
    sb.from('conversations').select('id,title,description,members_count,region_id').eq('kind', 'community').order('title'),
    sb.from('conversation_members').select('conversation_id').eq('user_id', meId),
  ]);
  const joined = new Set(mine?.map((m) => m.conversation_id));
  const list = (title: string, items: NonNullable<typeof groups>) => (
    <section className="panel"><h2 className="mb-2 text-lg font-bold">{title}</h2>
      <ul className="divide-y divide-trait">{items.map((g) => (
        <li key={g.id} className="flex items-center gap-3 py-3">
          <div className="min-w-0 flex-1"><p className="font-semibold">{g.title}</p><p className="text-sm text-gris">{g.members_count} membre{g.members_count > 1 ? 's' : ''}</p></div>
          {joined.has(g.id) ? <Link href={`/messages/${g.id}`} className="btn-line">Ouvrir</Link>
            : <ActionForm action={joinCommunity} submit="Rejoindre" button="btn-soft" className="space-y-2"><input type="hidden" name="conversation" value={g.id} /></ActionForm>}
        </li>
      ))}</ul>
    </section>
  );
  return <>{list('Par spécialité', (groups ?? []).filter((g) => !g.region_id))}{list('Par région', (groups ?? []).filter((g) => g.region_id))}</>;
}

async function Members({ q, meId }: { q: Q; meId?: string }) {
  const sb = await db();
  const regions = await getRegions();
  let r = sb.from('profiles').select(`${PERSON},activity,followers_count`).is('suspended_at', null).order('followers_count', { ascending: false }).limit(40);
  if (meId) r = r.neq('id', meId);
  for (const w of searchWords(q.q ?? '')) r = r.like('search_text', w);
  if (Number(q.region)) r = r.eq('region_id', Number(q.region));
  if (q.type && q.type in ACCOUNT_TYPES) r = r.eq('account_type', q.type as Enums<'account_type'>);
  const [{ data }, { data: follows }] = await Promise.all([r, meId ? sb.from('follows').select('followed_id').eq('follower_id', meId) : { data: [] }]);
  const members = (data ?? []) as unknown as (Person & { activity: string | null })[];
  const followed = new Set(follows?.map((f) => f.followed_id));
  return <>
    <form className="panel grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="vue" value="membres" />
      <Field label="Nom, activité ou commune"><Input name="q" type="search" defaultValue={q.q} /></Field>
      <Field label="Région"><Select name="region" defaultValue={q.region ?? ''} placeholder="Toutes" options={regions.map((x) => [String(x.id), x.name])} /></Field>
      <Field label="Profil"><Select name="type" defaultValue={q.type ?? ''} placeholder="Tous" options={ACCOUNT_TYPES} /></Field>
      <button className="btn-primary self-end">Rechercher</button>
    </form>
    {members.length === 0 ? <Empty>Aucun membre ne correspond. Élargissez la recherche.</Empty> : (
      <ul className="panel divide-y divide-trait !py-1">{members.map((p) => (
        <li key={p.id} className="flex items-center gap-3 py-3"><Avatar p={p} size={48} />
          <div className="min-w-0 flex-1"><Name p={p} /><p className="text-sm text-gris">{p.activity || ACCOUNT_TYPES[p.account_type]}{p.region && `, ${p.region.name}`}</p></div>
          <FollowButton id={p.id} following={followed.has(p.id)} /></li>
      ))}</ul>
    )}
  </>;
}
