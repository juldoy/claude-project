// Parcours hebdomadaires au Hot 100, chargés une seule fois à la demande (fichier séparé, ~160 Ko gzip).
let cache: Promise<Record<string, number[]>> | null = null;

export function getRun(year: number, rank: number): Promise<number[] | null> {
  cache ??= fetch(`${import.meta.env.BASE_URL}runs.json`)
    .then((r) => (r.ok ? r.json() : {}))
    .catch(() => {
      cache = null;
      return {};
    });
  return cache.then((all) => all[`${year}:${rank}`] ?? null);
}
