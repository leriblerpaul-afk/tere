import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react';
import { useColorScheme } from 'react-native';

import { Storage } from '@/lib/kv';

import { DEFAULT_CHOICE, isThemeChoice, THEMES, type Theme, type ThemeChoice } from './themes';

const STORAGE_KEY = 'tere.theme';

interface ThemeContextValue {
  theme: Theme;
  choice: ThemeChoice;
  setChoice: (c: ThemeChoice) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

function stored(cle: string, defaut: ThemeChoice): ThemeChoice {
  try {
    const v = Storage.getItemSync(cle);
    return isThemeChoice(v) ? v : defaut;
  } catch {
    return defaut;
  }
}

/** Thème propre à ce téléphone : il ne touche pas au thème choisi dans Tandem. La page des proches a sa clé, et s'ouvre en clair. */
export function ThemeProvider({ children, cle = STORAGE_KEY, defaut = DEFAULT_CHOICE }: { children: ReactNode; cle?: string; defaut?: ThemeChoice }) {
  const system = useColorScheme();
  const [choice, setState] = useState<ThemeChoice>(() => stored(cle, defaut));

  const setChoice = useCallback((c: ThemeChoice) => {
    setState(c);
    try {
      Storage.setItemSync(cle, c);
    } catch {
      // stockage indisponible : le choix vaut pour la session
    }
  }, [cle]);

  const id = choice === 'auto' ? (system === 'dark' ? 'nuit' : 'lagon') : choice;
  const value = useMemo(() => ({ theme: THEMES[id], choice, setChoice }), [id, choice, setChoice]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme doit être utilisé dans ThemeProvider');
  return ctx;
}

export const useColors = () => useTheme().theme.colors;
