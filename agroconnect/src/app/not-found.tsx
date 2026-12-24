import Link from 'next/link';
export default function NotFound() {
  return (
    <div className="panel mt-4 space-y-4">
      <h1 className="text-2xl font-bold">Contenu introuvable</h1>
      <p className="text-gris">Il a été supprimé, masqué, ou l’adresse est incomplète.</p>
      <Link href="/" className="btn-primary">Revenir à l’accueil</Link>
    </div>
  );
}
