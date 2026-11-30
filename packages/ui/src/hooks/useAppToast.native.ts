import { AccessibilityInfo, Alert, Platform, ToastAndroid } from 'react-native';
import type { AppToastOptions } from './useAppToast';

function join(title: string, message?: string) {
  return message ? `${title}. ${message}` : title;
}

function announce(text: string) {
  if (Platform.OS === 'android') {
    ToastAndroid.show(text, ToastAndroid.SHORT);
    return;
  }
  AccessibilityInfo.announceForAccessibility(text);
}

/**
 * Native feedback. Errors that block get an Alert; successes are already visible on screen,
 * so they get a short toast (Android) or a screen reader announcement (iOS).
 */
export const appToast = {
  show(title: string, options?: AppToastOptions) {
    announce(join(title, options?.message));
  },
  success(title: string, message?: string) {
    announce(join(title, message));
  },
  error(title: string, message?: string) {
    if (Platform.OS === 'web') {
      (globalThis as { alert?: (text: string) => void }).alert?.(
        message ? `${title}\n\n${message}` : title,
      );
      return;
    }
    Alert.alert(title, message);
  },
  hide() {
    // Native toasts and Alerts cannot be dismissed from code.
  },
};

export function useAppToast() {
  return appToast;
}
