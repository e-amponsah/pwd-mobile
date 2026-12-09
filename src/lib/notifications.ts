import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { api, tokenStorage } from '@/api/client';

/*
 * Phone notifications (Expo push). The student allows them on first open (app/welcome.tsx) or later under Me; the
 * backend then sends a notice when GIV replies or updates their registration or a request. Notices are generic
 * ("New reply from the GIV Office"), never the student's details, because lock screens can be seen by others.
 *
 * Needs an EAS project id (app.json, extra.eas.projectId) and a real phone. On Android it also needs Firebase Cloud
 * Messaging: google-services.json in the build (see app.config.js) and the FCM key uploaded to EAS (see README).
 */

const TOKEN_KEY = 'ac.push-token';
/** Set when the student turns notifications off in the app, so we don't turn them back on by ourselves. */
const OFF_KEY = 'ac.push-off';

export type PushState = 'unsupported' | 'blocked' | 'off' | 'on';

// Show notifications while the app is open too (phones only; there are none on the web).
if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

const projectId = (): string | undefined =>
  (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)?.projectId ?? Constants.easConfig?.projectId;

export const pushSupported = () => Platform.OS !== 'web' && Device.isDevice && !!projectId();

async function currentState(): Promise<PushState> {
  if (!pushSupported()) return 'unsupported';
  const { status } = await Notifications.getPermissionsAsync();
  if (status === 'denied') return 'blocked';
  return status === 'granted' && (await tokenStorage.getItem(TOKEN_KEY)) ? 'on' : 'off';
}

/**
 * Asks the phone for permission (the system pop-up). Android only shows it once a notification channel exists,
 * so the channel is made first. Works before sign-in. Returns whether notifications are allowed.
 */
export async function requestPermission(): Promise<boolean> {
  if (!pushSupported()) return false;
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('default', {
      name: 'Updates from the GIV Office',
      importance: Notifications.AndroidImportance.HIGH,
    });
  }
  const current = await Notifications.getPermissionsAsync();
  if (current.status === 'granted') return true;
  if (current.status === 'denied' && !current.canAskAgain) return false;
  const { status } = await Notifications.requestPermissionsAsync();
  return status === 'granted';
}

/** A message the student can act on, for each way turning notifications on can fail. */
function reasonFor(e: unknown): string {
  const text = e instanceof Error ? e.message : String(e);
  if (/firebase|fcm|google-services|messaging/i.test(text)) {
    return "Notifications aren't set up in this version of the app yet. GIV's replies will still appear here.";
  }
  if (/network|fetch|timed? ?out|offline/i.test(text)) return 'You seem to be offline. Connect to the internet and try again.';
  return "We couldn't turn on notifications. Please try again.";
}

/** Gets this phone's push address and gives it to the backend (needs a signed-in student). */
async function register(): Promise<void> {
  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: projectId() });
  await api.saveExpoPush(token);
  await tokenStorage.setItem(TOKEN_KEY, token);
  await tokenStorage.removeItem(OFF_KEY);
}

/**
 * After sign-in: if the student already allowed notifications (on first open), connect this phone without asking
 * again. Skipped if they turned notifications off in the app.
 */
export async function registerIfAllowed(): Promise<void> {
  if (!pushSupported()) return;
  if ((await tokenStorage.getItem(TOKEN_KEY)) || (await tokenStorage.getItem(OFF_KEY))) return;
  const { status } = await Notifications.getPermissionsAsync();
  if (status !== 'granted') return;
  try {
    await register();
  } catch (e) {
    console.warn('Push registration failed:', e);
  }
}

/** Turns notifications off on this phone (also done when signing out). */
export async function turnOffOnThisDevice() {
  const token = await tokenStorage.getItem(TOKEN_KEY);
  if (!token) return;
  await api.removePush(token).catch(() => {});
  await tokenStorage.removeItem(TOKEN_KEY);
}

export function usePushNotifications() {
  const [state, setState] = useState<PushState | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    void currentState().then(setState);
  }, []);

  const turnOn = useCallback(async () => {
    setBusy(true);
    setError('');
    try {
      if (!(await requestPermission())) return setState('blocked');
      await register();
      setState('on');
    } catch (e) {
      console.warn('Turning on notifications failed:', e);
      setError(reasonFor(e));
    } finally {
      setBusy(false);
    }
  }, []);

  const turnOff = useCallback(async () => {
    setBusy(true);
    try {
      await turnOffOnThisDevice();
      await tokenStorage.setItem(OFF_KEY, '1');
      setState('off');
    } finally {
      setBusy(false);
    }
  }, []);

  return { state, busy, error, turnOn, turnOff };
}

/**
 * The page a notification is about, as an app route. The backend uses the web portal's paths
 * (/dashboard, /requests/REQ-0001); the app's home is "/".
 */
export function routeFor(url: unknown): string {
  if (typeof url !== 'string' || !url.startsWith('/')) return '/';
  if (/^\/requests\/REQ-\d+$/.test(url)) return url;
  return '/';
}
