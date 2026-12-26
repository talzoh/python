'use client';
export default function ErrorPage({ reset }: { error: Error; reset: () => void }) {
  return (
    <div className="panel mt-4 space-y-4">
      <h1 className="text-2xl font-bold">La page n’a pas pu s’afficher</h1>
      <p className="text-gris">Votre connexion est peut-être instable. Rien de ce que vous avez déjà enregistré n’est perdu.</p>
      <button className="btn-primary" onClick={reset}>Réessayer</button>
    </div>
  );
}
