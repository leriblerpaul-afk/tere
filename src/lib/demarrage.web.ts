/** Étape de démarrage en cours, lue par le garde-fou de public/index.html. Null : l'app est affichée. */
export function noterEtape(etape: string | null): void {
  (window as unknown as { tereEtape?: string | null }).tereEtape = etape;
}
