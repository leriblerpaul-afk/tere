/** Web : l'app est-elle en réserve, et le navigateur s'engage-t-il à la garder ? */
export async function appHorsLigne(): Promise<{ pret: boolean; conseil: string | null }> {
  const reg = await navigator.serviceWorker?.getRegistration().catch(() => undefined);
  await navigator.storage?.persist?.().catch(() => false);
  const installee = window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true;
  return {
    pret: !!reg?.active,
    conseil: installee ? null : 'Ouvre Tere depuis l’écran d’accueil (Partager, puis « Sur l’écran d’accueil »). Dans Safari, l’iPhone peut effacer la réserve après quelques jours sans visite.',
  };
}
