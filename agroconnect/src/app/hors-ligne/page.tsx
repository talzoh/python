import type { Metadata } from 'next';
export const metadata: Metadata = { title: 'Hors connexion' };
export default function Offline() {
  return (
    <div className="panel mt-4 space-y-4">
      <h1 className="text-2xl font-bold">Vous êtes hors connexion</h1>
      <p className="text-gris">Cette page a besoin d’Internet. Rapprochez-vous d’une zone couverte, puis réessayez.</p>
      {/* lien simple : recharge complète, sans JavaScript */}
      {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
      <a href="/" className="btn-primary">Réessayer</a>
    </div>
  );
}
