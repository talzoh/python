const MESSAGES: Record<string, string> = {
  RATE_LIMIT: 'Trop d’actions en peu de temps. Patientez quelques minutes avant de réessayer.',
  FORBIDDEN: 'Action non autorisée.',
  NOT_FOUND: 'Ce contenu n’existe plus.',
  EMPTY_POST: 'Écrivez un texte ou ajoutez une photo.',
  TOO_MANY_MEDIA: 'Trop de fichiers.',
  INVALID_HEADCOUNT: 'Le nombre dépasse l’effectif actuel.',
  '23505': 'Déjà enregistré.',
  '42501': 'Action non autorisée. Votre compte est peut-être suspendu, ou cette personne vous a bloqué.',
};

type Err = { code?: string; message?: string } | null | undefined;
/** Traduit une erreur de la base en message compréhensible, sans divulguer de détail technique. */
export function explain(e: Err): string {
  if (e?.message && MESSAGES[e.message]) return MESSAGES[e.message]!;
  if (e?.code && MESSAGES[e.code]) return MESSAGES[e.code]!;
  if (e?.message && /fetch|network/i.test(e.message)) return 'Connexion impossible. Vérifiez votre réseau et réessayez.';
  console.error('Erreur non traduite', e);
  return 'Une erreur est survenue. Réessayez.';
}
export type State = { error?: string; ok?: string } | null;
