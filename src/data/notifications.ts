import * as Notifications from 'expo-notifications';
import type { Reminder } from '@/domain/reminders';

const CHANNEL = 'reminders';
const CATEGORY = 'habit';

export const ACTIONS = { done: 'done', tiny: 'tiny', skip: 'skip' } as const;

Notifications.setNotificationHandler({
  handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
});

export async function setUpNotifications() {
  if (process.env.EXPO_OS === 'android')
    await Notifications.setNotificationChannelAsync(CHANNEL, {
      name: 'Habit reminders',
      importance: Notifications.AndroidImportance.HIGH,
    });
  const opens = { opensAppToForeground: true };
  await Notifications.setNotificationCategoryAsync(CATEGORY, [
    { identifier: ACTIONS.done, buttonTitle: 'Done', options: opens },
    { identifier: ACTIONS.tiny, buttonTitle: 'Did the tiny one', options: opens },
    { identifier: ACTIONS.skip, buttonTitle: 'Not today', options: opens },
  ]);
}

export const mayNotify = async () => (await Notifications.getPermissionsAsync()).granted;

/** Asks the first time someone sets a reminder. False means the phone's settings are the only way left. */
export async function askToNotify() {
  if (await mayNotify()) return true;
  await setUpNotifications();
  return (await Notifications.requestPermissionsAsync()).granted;
}

/** Without this permission Android may deliver a reminder up to an hour late. Always true on iOS. */
export const onTime = async () => (await Notifications.getExactAlarmPermissionsAsync()).granted;
/** Opens the phone's own screen for it. */
export const askForOnTime = async () => (await Notifications.requestExactAlarmPermissionsAsync()).granted;

const signature = (r: Reminder, exact: boolean) => `${r.at.getTime()}|${r.title}|${r.body}|${exact}`;

async function sync(plan: Reminder[]) {
  if (!(await mayNotify())) return;
  // Part of the signature, so reminders are set again once exact times are allowed.
  const exact = await onTime();
  const wanted = new Map(plan.map((r) => [r.id, r]));
  // Only touch what changed: logging one habit shouldn't rebuild two weeks of alarms.
  for (const n of await Notifications.getAllScheduledNotificationsAsync()) {
    const r = wanted.get(n.identifier);
    if (r && n.content.data?.signature === signature(r, exact)) wanted.delete(n.identifier);
    else await Notifications.cancelScheduledNotificationAsync(n.identifier);
  }
  for (const r of wanted.values())
    await Notifications.scheduleNotificationAsync({
      identifier: r.id,
      content: {
        title: r.title,
        body: r.body,
        categoryIdentifier: r.habitId ? CATEGORY : undefined,
        data: { habitId: r.habitId, date: r.date, signature: signature(r, exact) },
      },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: r.at, channelId: CHANNEL },
    });
}

let queue: Promise<void> = Promise.resolve();
/** Runs one at a time, so two quick changes can't schedule the same reminder twice. */
export const syncReminders = (plan: Reminder[]) => {
  queue = queue.then(() => sync(plan)).catch((e) => console.warn('Reminders could not be scheduled', e));
  return queue;
};

/** Clears reminders already on screen for a habit that has just been logged. */
export async function clearShown(habitId: string, date: string) {
  await Notifications.dismissNotificationAsync(`habit-${habitId}-${date}`).catch(() => {});
}
