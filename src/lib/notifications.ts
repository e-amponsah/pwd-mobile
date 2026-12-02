import { useCallback, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import Constants from 'expo-constants';
import { api, tokenStorage } from '@/api/client';

/*
 * Phone notifications (Expo push). The student turns them on in the app; the backend then sends a notice when GIV
 * replies or updates their registration or a request. Notices are generic ("New reply from the GIV Office"), never
 * the student's details, because lock screens can be seen by others.
 *
 * Needs an EAS project id (run `npx eas-cli init` once; it is stored in app.json under extra.eas.projectId) and a
 * real phone. Expo Go can't receive push notifications on Android, so use a development build (see README).
 */

const TOKEN_KEY = 'ac.push-token';

export type PushState = 'unsupported' | 'blocked' | 'off' | 'on';

// Show notifications while the app is open too (phones only; there are none on the web).
if (Platform.OS !== 'web') {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

const projectId = (): string | undefined =>
  (Constants.expoConfig?.extra?.eas as { projectId?: string } | undefined)?.projectId ?? Constants.easConfig?.projectId;

const supported = () => Platform.OS !== 'web' && Device.isDevice && !!projectId();

async function currentState(): Promise<PushState> {
  if (!supported()) return 'unsupported';
  const { status } = await Notifications.getPermissionsAsync();
  if (status === 'denied') return 'blocked';
  return status === 'granted' && (await tokenStorage.getItem(TOKEN_KEY)) ? 'on' : 'off';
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
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync('default', {
          name: 'Updates from the GIV Office',
          importance: Notifications.AndroidImportance.HIGH,
        });
      }
      const { status } = await Notifications.requestPermissionsAsync();
      if (status !== 'granted') return setState('blocked');
      const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId: projectId() });
      await api.saveExpoPush(token);
      await tokenStorage.setItem(TOKEN_KEY, token);
      setState('on');
    } catch {
      setError("We couldn't turn on notifications. Please try again.");
    } finally {
      setBusy(false);
    }
  }, []);

  const turnOff = useCallback(async () => {
    setBusy(true);
    try {
      await turnOffOnThisDevice();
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
