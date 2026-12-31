import * as Notifications from 'expo-notifications';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { useHabits } from './habits';
import { ACTIONS, clearShown } from './notifications';

/** Acts on a tapped reminder, or on one of its buttons. */
export function useReminderTaps(ready: boolean) {
  const response = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!ready || !response) return;
    Notifications.clearLastNotificationResponse();
    const { habitId, date } = (response.notification.request.content.data ?? {}) as { habitId?: string; date?: string };
    const { habits, mark, logs } = useHabits.getState();
    if (!habitId || !date || !habits.some((h) => h.id === habitId)) return;
    const action = response.actionIdentifier;
    if (action === ACTIONS.done) mark(habitId, date, { status: 'done', size: 'normal' });
    else if (action === ACTIONS.tiny) mark(habitId, date, { status: 'done', size: 'tiny' });
    else if (!logs[habitId]?.[date]) router.push({ pathname: '/log', params: { habit: habitId, date, ask: action === ACTIONS.skip ? '1' : '' } });
    void clearShown(habitId, date);
  }, [ready, response]);
}
