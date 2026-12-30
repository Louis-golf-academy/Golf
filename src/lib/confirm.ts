import { Alert, Platform } from 'react-native';
import { tr } from '../i18n/core.ts';

/** Hỏi lại trước khi làm việc không hoàn tác được */
export function confirmDestructive(title: string, message: string, action: string, onConfirm: () => void) {
  if (Platform.OS === 'web') {
    if (globalThis.confirm?.(message)) onConfirm();
    return;
  }
  Alert.alert(title, message, [
    { text: tr('Hủy'), style: 'cancel' },
    { text: action, style: 'destructive', onPress: onConfirm },
  ]);
}
