import { useEffect } from 'react';
import { Appointment } from './Appointment';
import { Desk } from './Desk';
import { useDesk } from './store';

/** Paints the country's colours, by day or by night, onto the page. */
function useTheme(): void {
  const country = useDesk((s) => s.game?.meta.countryId ?? 'us');
  const mode = useDesk((s) => s.mode);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.country = country;
    root.dataset.mode = mode;
  }, [country, mode]);
}

export function App() {
  useTheme();
  const hasGame = useDesk((s) => s.game !== null);
  return hasGame ? <Desk /> : <Appointment />;
}
