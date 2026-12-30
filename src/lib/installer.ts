import { useSyncExternalStore } from 'react';
import { Platform } from 'react-native';

interface Invite extends Event {
  prompt: () => Promise<unknown>;
}
let invite: Invite | null = null;
const abonnes = new Set<() => void>();
const poser = (i: Invite | null) => {
  invite = i;
  abonnes.forEach((f) => f());
};
if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location.pathname.startsWith('/suivre')) {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();
    poser(e as Invite);
  });
  window.addEventListener('appinstalled', () => poser(null));
}

export type Installation = 'faite' | 'bouton' | 'iphone' | 'menu';

/** Comment mettre la page sur l'écran d'accueil de ce téléphone. */
export function useInstallation(): { mode: Installation; installer: () => void } {
  const prete = useSyncExternalStore((f) => (abonnes.add(f), () => void abonnes.delete(f)), () => !!invite, () => false);
  const installee = Platform.OS === 'web' && (window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true);
  const iphone = Platform.OS === 'web' && /iPhone|iPad|iPod/.test(navigator.userAgent);
  return {
    mode: installee ? 'faite' : prete ? 'bouton' : iphone ? 'iphone' : 'menu',
    installer: () => {
      void invite?.prompt().catch(() => {});
      poser(null);
    },
  };
}
