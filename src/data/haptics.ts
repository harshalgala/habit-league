import * as Haptics from 'expo-haptics';

const android = process.env.EXPO_OS === 'android';

/** Short physical confirmations. They follow the phone's own vibration settings. */
export const haptics = {
  tick: () =>
    void (android ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Context_Click) : Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)).catch(() => {}),
  success: () =>
    void (android ? Haptics.performAndroidHapticsAsync(Haptics.AndroidHaptics.Confirm) : Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)).catch(() => {}),
};
