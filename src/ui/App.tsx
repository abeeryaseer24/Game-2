import { Appointment } from './Appointment';
import { Desk } from './Desk';
import { useDesk } from './store';

export function App() {
  const hasGame = useDesk((s) => s.game !== null);
  return hasGame ? <Desk /> : <Appointment />;
}
