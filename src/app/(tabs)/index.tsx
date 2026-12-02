import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, View } from 'react-native';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { api, ApiError, fn, PORTAL_URL } from '@/api/client';
import { useLive } from '@/api/live';
import { useAuth } from '@/auth/AuthProvider';
import { AppText, Badge, Button, Card, Loading, Notice, RowLink, Screen } from '@/components/ui';
import { NotificationsCard } from '@/components/NotificationsCard';
import { RequestStatusBadge } from '@/components/RequestStatusBadge';
import { statusLabels } from '@/content/options';
import { formatDate } from '@/lib/dates';
import { hasNewReply, latestNote, loadSeen, needsCheckIn, NEXT_STEPS } from '@/lib/registration';
import { space } from '@/theme';

const greeting = () => {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
};

export default function Home() {
  const { student } = useAuth();
  // Live: GIV's status changes and replies show up here by themselves.
  const registration = useLive(fn.getRegistration, {});
  const requests = useLive(fn.listRequests, {});
  const [, refresh] = useState(0);
  useEffect(() => void loadSeen().then(() => refresh((n) => n + 1)), []);

  // Announce a status change that arrives while the app is open.
  const lastStatus = useRef<string | null>(null);
  const record = registration.data;
  useEffect(() => {
    if (!record) return;
    if (lastStatus.current && lastStatus.current !== record.status) {
      AccessibilityInfo.announceForAccessibility(`Update from GIV: your registration is now ${statusLabels[record.status].label}.`);
    }
    lastStatus.current = record.status;
  }, [record]);

  if (!record || !student) return <Loading label="Loading your registration" />;

  const name = student.fullName.split(' ')[0];
  const submitted = record.status !== 'draft';
  const note = latestNote(record);
  const open = (requests.data ?? []).filter((r) => r.status === 'open' || r.status === 'in_progress');

  return (
    <Screen>
      <View style={{ gap: space.xs }}>
        <AppText variant="title">
          {greeting()}, {name}
        </AppText>
        <AppText muted>{submitted ? 'Here is where your registration is up to.' : 'Register with the GIV Office to get support in place.'}</AppText>
      </View>

      <Card>
        <AppText variant="small" muted style={{ fontWeight: '600', letterSpacing: 0.5 }}>
          YOUR REGISTRATION
        </AppText>
        <AppText variant="heading">{submitted ? statusLabels[record.status].label : "You haven't sent your registration yet"}</AppText>
        <AppText muted>
          {submitted
            ? statusLabels[record.status].description
            : 'It takes about ten minutes, on the web. Your answers are saved as you go.'}
        </AppText>
        {submitted && NEXT_STEPS[record.status] ? (
          <Notice title="What happens next">{NEXT_STEPS[record.status]!}</Notice>
        ) : null}
        {note ? (
          <Card tone="tint">
            <AppText variant="label">Message from GIV · {formatDate(note.at)}</AppText>
            <AppText>{note.note}</AppText>
          </Card>
        ) : null}
        <Button
          variant={submitted ? 'secondary' : 'primary'}
          icon="open-outline"
          label={submitted ? 'Update my details' : 'Register on the web'}
          accessibilityHint="Opens the student portal in your browser"
          onPress={() => void WebBrowser.openBrowserAsync(`${PORTAL_URL}/register`)}
        />
      </Card>

      {needsCheckIn(record) ? <CheckIn /> : null}

      {submitted ? (
        <Card>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
            <AppText variant="heading">Support requests</AppText>
            <Button variant="ghost" label="View all" onPress={() => router.push('/requests')} />
          </View>
          {open.length ? (
            <View>
              {open.slice(0, 3).map((r) => (
                <RowLink
                  key={r.id}
                  title={r.title}
                  onPress={() => router.push(`/requests/${r.id}`)}
                  accessibilityLabel={`${r.title}${hasNewReply(r) ? ', new reply' : ''}`}
                  right={
                    <View style={{ flexDirection: 'row', gap: space.sm, flexWrap: 'wrap' }}>
                      <RequestStatusBadge status={r.status} />
                      {hasNewReply(r) ? <Badge tone="new" icon="chatbubble-ellipses" label="New reply" /> : null}
                    </View>
                  }
                />
              ))}
            </View>
          ) : (
            <AppText muted>Need something this semester? Ask GIV and follow the reply here.</AppText>
          )}
          <Button icon="add" label="New request" onPress={() => router.push('/requests/new')} />
        </Card>
      ) : null}

      {submitted ? <NotificationsCard /> : null}
    </Screen>
  );
}

/** Once a semester: "my needs haven't changed". */
function CheckIn() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  if (done) return <Notice tone="success">Thank you. GIV knows your needs are the same this semester.</Notice>;
  return (
    <Card tone="tint">
      <AppText variant="heading">New semester</AppText>
      <AppText>Have your needs changed since you last told GIV?</AppText>
      <Button
        label="No, they're the same"
        icon="checkmark-circle-outline"
        busy={busy}
        onPress={async () => {
          setBusy(true);
          setError('');
          try {
            await api.confirmNeeds();
            setDone(true);
          } catch (e) {
            setError(e instanceof ApiError ? e.message : 'Please try again.');
          } finally {
            setBusy(false);
          }
        }}
      />
      <Button
        variant="secondary"
        label="Yes, update my details"
        icon="open-outline"
        onPress={() => void WebBrowser.openBrowserAsync(`${PORTAL_URL}/register?step=review`)}
      />
      {error ? <Notice tone="error">{error}</Notice> : null}
    </Card>
  );
}
