/** Attend `p`, mais pas plus de `ms` : au-delà, `secours` (ou une erreur). Rien ne doit laisser l'écran vide. */
export function auPlus<T>(p: Promise<T>, ms: number, secours?: T): Promise<T> {
  let t: ReturnType<typeof setTimeout>;
  const limite = new Promise<T>((resolve, reject) => {
    t = setTimeout(() => (secours === undefined ? reject(new Error('timeout : trop long')) : resolve(secours)), ms);
  });
  return Promise.race([p, limite]).finally(() => clearTimeout(t));
}
