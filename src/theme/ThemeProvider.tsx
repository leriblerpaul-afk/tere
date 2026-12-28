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

function stored(): ThemeChoice {
  try {
    const v = Storage.getItemSync(STORAGE_KEY);
    return isThemeChoice(v) ? v : DEFAULT_CHOICE;
  } catch {
    return DEFAULT_CHOICE;
  }
}

/** Thème propre à ce téléphone : il ne touche pas au thème choisi dans Tandem. */
export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const [choice, setState] = useState<ThemeChoice>(stored);

  const setChoice = useCallback((c: ThemeChoice) => {
    setState(c);
    try {
      Storage.setItemSync(STORAGE_KEY, c);
    } catch {
      // stockage indisponible : le choix vaut pour la session
    }
  }, []);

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
