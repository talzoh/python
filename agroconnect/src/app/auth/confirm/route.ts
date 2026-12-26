import { NextResponse, type NextRequest } from 'next/server';
import type { EmailOtpType } from '@supabase/supabase-js';
import { db } from '@/lib/supabase/server';

/** Lien reçu par e-mail. Le jeton est autonome : il fonctionne même ouvert dans un autre navigateur. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const token_hash = searchParams.get('token_hash');
  const type = searchParams.get('type') as EmailOtpType | null;
  const to = (path: string) => NextResponse.redirect(new URL(path, process.env.NEXT_PUBLIC_SITE_URL ?? request.url));
  if (token_hash && type) {
    const { error } = await (await db()).auth.verifyOtp({ type, token_hash });
    if (!error) return to(type === 'recovery' ? '/parametres?motdepasse=1#mot-de-passe' : '/');
  }
  return to('/connexion?erreur=lien');
}
