import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

const PRIVATE = /^\/(publier|messages|exploitation|notifications|parametres|enregistrements|profil$|profil\/modifier|menu|admin|marketplace\/(nouvelle|mes-annonces|favoris|commandes)|marketplace\/[^/]+\/(modifier|commander)|formations\/nouvelle)/;

function csp(nonce: string) {
  const api = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const dev = process.env.NODE_ENV === 'development';
  return [
    `default-src 'self'`,
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ''}`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' blob: data: ${api}`,
    `media-src 'self' blob: ${api}`,
    `connect-src 'self' ${api} ${api.replace(/^http/, 'ws')}`,
    `font-src 'self'`,
    `worker-src 'self' blob:`,
    `object-src 'none'`,
    `base-uri 'self'`,
    `form-action 'self'`,
    `frame-ancestors 'none'`,
  ].join('; ');
}

export async function proxy(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const policy = csp(nonce);
  const respond = () => {
    const headers = new Headers(request.headers);
    headers.set('x-nonce', nonce);
    headers.set('content-security-policy', policy);
    return NextResponse.next({ request: { headers } });
  };
  let response = respond();

  // Rafraîchit la session et propage les cookies à la requête comme à la réponse
  const sb = createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => request.cookies.set(name, value));
        response = respond();
        list.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await sb.auth.getClaims();

  // Confort de navigation uniquement : l'autorisation réelle est appliquée par la RLS
  const { pathname, search } = request.nextUrl;
  if (!data?.claims && PRIVATE.test(pathname)) {
    const url = new URL('/connexion', request.url);
    url.searchParams.set('suite', pathname + search);
    return NextResponse.redirect(url);
  }
  response.headers.set('content-security-policy', policy);
  return response;
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|icons/|sw.js|manifest.webmanifest|favicon.ico|robots.txt).*)'],
};
