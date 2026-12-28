import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/** L'instant présent, rafraîchi chaque minute et au retour dans l'app. */
export function useNow(): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setNow(new Date()));
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);
  return now;
}
