import { redirect } from 'next/navigation';
import { requireMe } from '@/lib/supabase/server';
export default async function Page() { redirect(`/profil/${(await requireMe('/profil')).id}`); }
