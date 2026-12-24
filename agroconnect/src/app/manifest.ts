import type { MetadataRoute } from 'next';
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'AGRO’CONNECT', short_name: 'Agro’Connect', lang: 'fr', start_url: '/', display: 'standalone',
    description: 'Connecter les producteurs, partager le savoir, développer l’agriculture.',
    background_color: '#123c2a', theme_color: '#123c2a',
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
