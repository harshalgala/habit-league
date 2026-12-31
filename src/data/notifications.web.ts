import type { Reminder } from '@/domain/reminders';

/** A closed web page can't remind anyone, so reminders set here arrive on the phone app instead. */
export const setUpNotifications = async () => {};
export const mayNotify = async () => true;
export const askToNotify = async () => true;
export const syncReminders = async (_plan: Reminder[]) => {};
