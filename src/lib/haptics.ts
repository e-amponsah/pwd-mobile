import { Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

/* Light touch feedback on phones (nothing on the web). It follows the phone's own vibration settings. */

const run = (fn: () => Promise<void>) => {
  if (Platform.OS !== 'web') void fn().catch(() => {});
};

export const haptic = {
  tap: () => run(() => Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  select: () => run(() => Haptics.selectionAsync()),
  success: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warning: () => run(() => Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
};
