import { useCallback, useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { resyncReminders } from '@/data/effects';
import { askForOnTime, onTime } from '@/data/notifications';
import { Row } from './layout';

/** Shown under a reminder until Android is allowed to deliver it on the minute. */
export function OnTimeRow() {
  const [late, setLate] = useState(false);
  const check = useCallback(() => void onTime().then((ok) => setLate(!ok)).catch(() => {}), []);
  useEffect(() => {
    check();
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => sub.remove();
  }, [check]);
  if (!late) return null;
  return (
    <Row
      title="Get reminders on time"
      detail="Android can deliver them up to an hour late. Allow alarms for Habit League to fix that."
      onPress={() =>
        void askForOnTime()
          .then((ok) => {
            setLate(!ok);
            if (ok) resyncReminders();
          })
          .catch(() => {})
      }
    />
  );
}
