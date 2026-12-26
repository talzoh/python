import type { NextConfig } from 'next';

// Sans NEXT_PUBLIC_SITE_URL, on prend l'adresse de production fournie par Vercel
const site = process.env.NEXT_PUBLIC_SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL && `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`);

const config: NextConfig = {
  ...(site && { env: { NEXT_PUBLIC_SITE_URL: site } }),
  poweredByHeader: false,
  async headers() {
    return [
      {
        // La politique de contenu (CSP) avec nonce est posée dans src/proxy.ts
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(self), microphone=(self), geolocation=()' },
          { key: 'Strict-Transport-Security', value: 'max-age=31536000; includeSubDomains' },
        ],
      },
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache' }] },
    ];
  },
};
export default config;
