import { useEffect } from 'react';
import { router } from 'expo-router';
import * as Notifications from 'expo-notifications';
import { routeFor } from './notifications';

/** Opens the page a tapped notification is about, also when the tap started the app (phones). */
export function useNotificationRouting(signedIn: boolean) {
  const last = Notifications.useLastNotificationResponse();
  useEffect(() => {
    if (!signedIn || !last) return;
    router.push(routeFor(last.notification.request.content.data?.url) as never);
  }, [signedIn, last]);
}
