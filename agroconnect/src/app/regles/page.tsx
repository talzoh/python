import type { Metadata } from 'next';
import { PageTitle } from '@/components/ui';
export const metadata: Metadata = { title: 'Règles et données personnelles' };
export default function Page() {
  const h = 'text-xl font-bold';
  return <><PageTitle back="/">Règles et données personnelles</PageTitle><div className="panel space-y-4 leading-relaxed">
    <h2 className={h}>Règles de la communauté</h2>
    <ul className="list-disc space-y-1 pl-5"><li>Respectez chacun : ni insultes, ni harcèlement, ni discrimination.</li><li>Publiez des annonces vraies : produit disponible, prix réel, vos propres photos.</li><li>Un conseil n’est pas une ordonnance. Pour un produit phytosanitaire ou un animal malade, consultez un technicien ou un vétérinaire.</li><li>Il est interdit de vendre des produits prohibés, volés ou contrefaits.</li><li>Signalez les contenus suspects : la modération peut masquer un contenu ou suspendre un compte.</li></ul>
    <h2 className={h}>Paiements</h2><p>AgroLink n’encaisse aucun paiement. Une commande est une réservation, réglée en espèces à la remise du produit : vérifiez-le avant de payer. Ne commandez que ce que vous comptez acheter.</p>
    <h2 className={h}>Vos données</h2>
    <ul className="list-disc space-y-1 pl-5"><li>Votre profil, vos publications et vos annonces sont publics.</li><li>Vos coordonnées suivent le réglage que vous choisissez, privé par défaut.</li><li>Votre carnet d’exploitation n’est visible que par vous.</li><li>Vos commandes ne sont visibles que par l’acheteur et le vendeur. Le téléphone et le lieu de livraison sont effacés si la commande est refusée ou annulée.</li><li>Vos messages ne sont lisibles que par les participants. La modération ne voit que les messages signalés.</li><li>La position GPS est retirée de vos photos avant l’envoi.</li><li>Vous pouvez supprimer votre compte et vos données à tout moment dans Paramètres.</li></ul>
  </div></>;
}
