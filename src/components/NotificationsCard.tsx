import { AppText, Button, Card, Notice } from '@/components/ui';
import { usePushNotifications } from '@/lib/notifications';

/** "Get notified": turns on phone notifications for GIV's replies and updates. Hidden where it can't work. */
export function NotificationsCard() {
  const { state, busy, error, turnOn, turnOff } = usePushNotifications();
  if (state === null || state === 'unsupported') return null;

  return (
    <Card>
      <AppText variant="heading">{state === 'on' ? 'Notifications are on' : 'Get notified'}</AppText>
      <AppText muted>
        {state === 'on'
          ? 'We will tell you on this phone when GIV replies or updates your registration.'
          : state === 'blocked'
            ? 'Notifications are turned off for Ability Connect. Turn them on in your phone’s Settings.'
            : 'Find out as soon as GIV replies or updates your registration. Notifications never show your personal details.'}
      </AppText>
      {state === 'off' ? <Button icon="notifications-outline" label={busy ? 'Turning on…' : 'Turn on notifications'} busy={busy} onPress={turnOn} /> : null}
      {state === 'on' ? <Button variant="ghost" label="Turn off on this phone" busy={busy} onPress={turnOff} /> : null}
      {error ? <Notice tone="error">{error}</Notice> : null}
    </Card>
  );
}
