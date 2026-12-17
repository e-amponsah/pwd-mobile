import { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { TEXT_SCALES, useA11y } from '@/a11y/preferences';
import { ReadAloud } from '@/a11y/ReadAloud';
import { api, ApiError, fn } from '@/api/client';
import { useLive } from '@/api/live';
import type { RegistrationRecord } from '@/api/schema';
import { useAuth } from '@/auth/AuthProvider';
import {
  ArrowSquareOutIcon,
  BellIcon,
  categoryIcon,
  ChatCircleDotsIcon,
  CheckIcon,
  InfoIcon,
  NotePencilIcon,
  PhoneIcon,
  PlusIcon,
  type Icon,
} from '@/components/icons';
import { AppText, Avatar, Badge, Button, Card, IconTile, ListRow, Loading, Notice, Screen, Section } from '@/components/ui';
import { requestStatusLabels, statusLabels } from '@/content/options';
import { haptic } from '@/lib/haptics';
import { callGiv, openPortal } from '@/lib/links';
import { usePushNotifications } from '@/lib/notifications';
import { formatDate, relativeDay } from '@/lib/dates';
import { hasNewReply, latestNote, loadSeen, needsCheckIn, NEXT_STEPS } from '@/lib/registration';
import { font, radius, shadow, space, useTheme } from '@/theme';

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

  const submitted = record.status !== 'draft';
  const note = latestNote(record);
  const open = (requests.data ?? []).filter((r) => r.status === 'open' || r.status === 'in_progress');

  return (
    <Screen
      eyebrow={`${greeting()},`}
      title={student.fullName.split(' ')[0]!}
      right={<Avatar name={student.fullName} onPress={() => router.push('/me')} />}
    >
      <StatusCard record={record} />

      {note ? (
        <Card>
          <View style={styles.noteHead}>
            <IconTile icon={ChatCircleDotsIcon} size={36} />
            <View style={{ flex: 1 }}>
              <AppText variant="label" style={{ fontFamily: font.semibold }}>
                From the GIV Office
              </AppText>
              <AppText variant="small" muted>
                {formatDate(note.at)}
              </AppText>
            </View>
          </View>
          <AppText>{note.note}</AppText>
        </Card>
      ) : null}

      {needsCheckIn(record) ? <CheckIn /> : null}

      <View style={styles.actions}>
        {submitted ? <QuickAction icon={PlusIcon} label="New request" onPress={() => router.push('/requests/new')} /> : null}
        <QuickAction icon={PhoneIcon} label="Call GIV" onPress={callGiv} hint="Calls the GIV Office" />
        {submitted ? (
          <QuickAction icon={NotePencilIcon} label="My details" onPress={() => openPortal('/register')} hint="Opens the student portal" />
        ) : (
          <QuickAction icon={InfoIcon} label="About GIV" onPress={() => router.push('/about')} />
        )}
      </View>

      <Section>
        <ListRow
          icon={ChatCircleDotsIcon}
          title="Ask a question"
          subtitle="Quick answers about GIV, support and this app"
          onPress={() => router.push('/assistant')}
        />
      </Section>

      {submitted ? <NotifyBanner /> : null}

      {submitted ? (
        <Section title="Open requests" action={open.length ? { label: 'See all', onPress: () => router.push('/requests') } : undefined}>
          {open.length ? (
            open.slice(0, 3).map((r) => {
              const isNew = hasNewReply(r);
              const lastGiv = [...r.messages].reverse().find((m) => m.from === 'giv');
              const when = lastGiv ? `Replied ${relativeDay(lastGiv.at)}` : `Sent ${relativeDay(r.createdAt)}`;
              const status = requestStatusLabels[r.status].label;
              return (
                <ListRow
                  key={r.id}
                  icon={categoryIcon[r.category]}
                  title={r.title}
                  subtitle={`${status} · ${when}`}
                  trailing={isNew ? <Badge tone="new" label="New" /> : undefined}
                  accessibilityLabel={`${r.title}. ${status}. ${when}.${isNew ? ' New reply.' : ''}`}
                  onPress={() => router.push(`/requests/${r.id}`)}
                />
              );
            })
          ) : (
            <ListRow
              icon={PlusIcon}
              title="Ask GIV for support"
              subtitle="Exam arrangements, your room, devices and more"
              onPress={() => router.push('/requests/new')}
            />
          )}
        </Section>
      ) : null}
    </Screen>
  );
}

// ───────── Registration status, with a step tracker ─────────

const STAGES = [
  { status: 'submitted', label: 'Sent' },
  { status: 'in_review', label: 'Review' },
  { status: 'contacted', label: 'Contact' },
  { status: 'support_active', label: 'Support' },
] as const;

function StatusCard({ record }: { record: RegistrationRecord }) {
  const t = useTheme();
  const { prefs } = useA11y();
  // With larger text, four labels don't fit side by side: show the dots, then one line saying where they are.
  const roomy = TEXT_SCALES[prefs.textScale] < 1.25;
  if (record.status === 'draft') {
    return (
      <View style={[styles.hero, { backgroundColor: t.brand }]}>
        <AppText variant="caption" color={t.onBrandMuted}>
          Your registration
        </AppText>
        <AppText variant="title" color={t.onBrand}>
          Finish registering with GIV
        </AppText>
        <AppText variant="small" color={t.onBrandMuted}>
          About ten minutes, on the web. Your answers save as you go.
        </AppText>
        <Button variant="gold" icon={ArrowSquareOutIcon} label="Register on the web" onPress={() => openPortal('/register')} accessibilityHint="Opens the student portal" />
      </View>
    );
  }

  const current = STAGES.findIndex((s) => s.status === record.status);
  const label = statusLabels[record.status].label;
  return (
    <View style={[styles.hero, { backgroundColor: t.brand }]}>
      <AppText variant="caption" color={t.onBrandMuted}>
        Your registration
      </AppText>
      <AppText variant="title" color={t.onBrand} accessibilityLiveRegion="polite">
        {label}
      </AppText>

      <View accessible accessibilityLabel={`Step ${current + 1} of ${STAGES.length}: ${label}`} style={styles.tracker}>
        {STAGES.map((s, i) => {
          const done = i < current;
          const now = i === current;
          return (
            <View key={s.status} style={styles.stage}>
              <View style={styles.stageLine}>
                <View style={[styles.bar, { backgroundColor: i === 0 ? 'transparent' : i <= current ? t.gold : 'rgba(255,255,255,0.22)' }]} />
                <View
                  style={[
                    styles.dot,
                    done && { backgroundColor: t.gold, borderColor: t.gold },
                    now && { backgroundColor: t.onBrand, borderColor: t.gold, borderWidth: 3 },
                    !done && !now && { backgroundColor: 'transparent', borderColor: 'rgba(255,255,255,0.4)' },
                  ]}
                >
                  {done ? <CheckIcon size={12} color={t.onGold} weight="bold" /> : null}
                </View>
                <View style={[styles.bar, { backgroundColor: i === STAGES.length - 1 ? 'transparent' : i < current ? t.gold : 'rgba(255,255,255,0.22)' }]} />
              </View>
              {roomy ? (
                <AppText variant="caption" color={i <= current ? t.onBrand : t.onBrandMuted} style={{ textAlign: 'center', fontFamily: now ? font.semibold : font.medium }}>
                  {s.label}
                </AppText>
              ) : null}
            </View>
          );
        })}
      </View>

      {!roomy ? (
        <AppText variant="caption" color={t.onBrand} importantForAccessibility="no">
          Step {current + 1} of {STAGES.length}: {STAGES[current]?.label}
        </AppText>
      ) : null}
      {NEXT_STEPS[record.status] ? (
        <AppText variant="small" color={t.onBrandMuted}>
          {NEXT_STEPS[record.status]}
        </AppText>
      ) : null}
      <ReadAloud variant="onBrand" text={`Your registration: ${label}. ${NEXT_STEPS[record.status] ?? ''}`} />
    </View>
  );
}

function QuickAction({ icon, label, onPress, hint }: { icon: Icon; label: string; onPress: () => void; hint?: string }) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={hint}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      android_ripple={{ color: t.tintStrong }}
      style={({ pressed }) => [styles.action, { backgroundColor: pressed ? t.tint : t.surface }, shadow(t)]}
    >
      <IconTile icon={icon} size={44} />
      <AppText variant="caption" style={{ textAlign: 'center', fontFamily: font.semibold }}>
        {label}
      </AppText>
    </Pressable>
  );
}

/** A small prompt to turn on notifications; it disappears once they're on (they're managed under Me). */
function NotifyBanner() {
  const t = useTheme();
  const { state, busy, error, turnOn } = usePushNotifications();
  if (state !== 'off') return null;
  return (
    <View style={[styles.banner, { backgroundColor: t.tint }]}>
      <BellIcon size={24} color={t.primary} weight="duotone" />
      <View style={{ flex: 1, gap: space.sm }}>
        <AppText variant="small">Get a notification when GIV replies. It never shows your personal details.</AppText>
        {error ? <AppText variant="small" color={t.danger}>{error}</AppText> : null}
        <Button compact label={busy ? 'Turning on…' : 'Turn on'} busy={busy} onPress={turnOn} />
      </View>
    </View>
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
      <AppText variant="heading">New semester check-in</AppText>
      <AppText variant="small">Have your needs changed since you last told GIV?</AppText>
      <View style={{ gap: space.sm }}>
        <Button
          label="No, they're the same"
          busy={busy}
          onPress={async () => {
            setBusy(true);
            setError('');
            try {
              await api.confirmNeeds();
              haptic.success();
              setDone(true);
            } catch (e) {
              setError(e instanceof ApiError ? e.message : 'Please try again.');
            } finally {
              setBusy(false);
            }
          }}
        />
        <Button variant="ghost" icon={ArrowSquareOutIcon} label="Yes, update my details" onPress={() => openPortal('/register?step=review')} />
      </View>
      {error ? <Notice tone="error">{error}</Notice> : null}
    </Card>
  );
}

const styles = StyleSheet.create({
  hero: { borderRadius: radius.xl, padding: space.xl, gap: space.md },
  tracker: { flexDirection: 'row', marginVertical: space.xs },
  stage: { flex: 1, alignItems: 'center', gap: 6 },
  stageLine: { flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch' },
  bar: { flex: 1, height: 3, borderRadius: 2 },
  dot: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  noteHead: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  actions: { flexDirection: 'row', gap: space.md },
  action: { flex: 1, minHeight: 104, borderRadius: radius.lg, alignItems: 'center', justifyContent: 'center', gap: space.sm, padding: space.md, overflow: 'hidden' },
  banner: { flexDirection: 'row', gap: space.md, borderRadius: radius.lg, padding: space.lg },
});
