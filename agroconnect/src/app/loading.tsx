export default function Loading() {
  return <div role="status" aria-label="Chargement" className="space-y-3 pt-3">{[0, 1, 2].map((i) => <div key={i} className="h-40 animate-pulse bg-carte sm:rounded-xl" />)}</div>;
}
