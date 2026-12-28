import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

/** Vibrations légères, sur Android seulement. */
export function tick() {
  if (Platform.OS === 'android') Haptics.selectionAsync().catch(() => {});
}
export function success() {
  if (Platform.OS === 'android') Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
}
