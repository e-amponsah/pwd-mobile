import { useState } from 'react';
import { AccessibilityInfo, ScrollView, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { BellIcon, ChatsCircleIcon, ListChecksIcon, ShieldCheckIcon, type Icon } from '@/components/icons';
import { Logo } from '@/components/Logo';
import { AppText, Button } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { pushSupported, requestPermission } from '@/lib/notifications';
import { markWelcomed } from '@/lib/welcome';
import { radius, space, useTheme } from '@/theme';

/*
 * First open: what the app is for, then the one permission it needs (notifications). The app asks for nothing
 * else: calls and emails open the phone's own apps, which need no permission. Shown once per phone, before sign-in.
 */
export default function Welcome() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const askNotifications = pushSupported();
  const [step, setStep] = useState<'intro' | 'notifications'>('intro');
  const [busy, setBusy] = useState(false);
  const total = askNotifications ? 2 : 1;

  const finish = async () => {
    await markWelcomed();
    router.replace('/sign-in');
  };

  const next = () => {
    if (askNotifications) {
      setStep('notifications');
      AccessibilityInfo.announceForAccessibility('Step 2 of 2. Notifications.');
    } else void finish();
  };

  const allow = async () => {
    setBusy(true);
    try {
      const ok = await requestPermission();
      if (ok) haptic.success();
    } catch {
      // They can turn notifications on later under Me.
    } finally {
      setBusy(false);
      void finish();
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: t.brand }}>
      <StatusBar style="light" />
      <ScrollView contentContainerStyle={[styles.page, { paddingTop: insets.top + space.xxl, paddingBottom: insets.bottom + space.xl }]} bounces={false}>
        <View style={styles.top}>
          <AppText variant="caption" color={t.onBrandMuted} accessibilityLabel={`Step ${step === 'intro' ? 1 : 2} of ${total}`}>
            {total > 1 ? `${step === 'intro' ? 1 : 2} of ${total}` : ' '}
          </AppText>
          {total > 1 ? (
            <View style={styles.dots} importantForAccessibility="no-hide-descendants">
              {[0, 1].map((i) => (
                <View
                  key={i}
                  style={[styles.dot, { backgroundColor: (step === 'intro' ? 0 : 1) === i ? t.gold : 'rgba(255,255,255,0.3)', width: (step === 'intro' ? 0 : 1) === i ? 22 : 8 }]}
                />
              ))}
            </View>
          ) : null}
        </View>

        {step === 'intro' ? (
          <View style={styles.body}>
            <Logo size={64} />
            <View style={{ gap: space.sm }}>
              <AppText variant="display" color={t.onBrand}>
                Welcome to Ability Connect
              </AppText>
              <AppText color={t.onBrandMuted}>Your link to the KNUST GIV Office, in your pocket.</AppText>
            </View>
            <View style={styles.points}>
              <Point icon={ListChecksIcon} title="Follow your registration" body="See where it is up to, step by step." />
              <Point icon={ChatsCircleIcon} title="Ask for support" body="Exam arrangements, your room, devices and more." />
              <Point icon={ShieldCheckIcon} title="Private and accessible" body="Works with your screen reader and your phone's text size." />
            </View>
          </View>
        ) : (
          <View style={styles.body}>
            <View style={[styles.bell, { backgroundColor: 'rgba(255,255,255,0.1)' }]} importantForAccessibility="no-hide-descendants">
              <BellIcon size={56} color={t.gold} weight="duotone" />
            </View>
            <View style={{ gap: space.sm }}>
              <AppText variant="display" color={t.onBrand}>
                Know when GIV replies
              </AppText>
              <AppText color={t.onBrandMuted}>
                We'll only tell you about your registration and your requests. Notifications never show your personal details.
              </AppText>
            </View>
          </View>
        )}

        <View style={{ gap: space.sm }}>
          {step === 'intro' ? (
            <Button variant="gold" label="Get started" onPress={next} />
          ) : (
            <>
              <Button variant="gold" icon={BellIcon} label={busy ? 'Asking your phone…' : 'Allow notifications'} busy={busy} onPress={() => void allow()} />
              <Button variant="onBrand" label="Not now" onPress={() => void finish()} accessibilityHint="You can turn them on later under Me" />
            </>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

function Point({ icon: I, title, body }: { icon: Icon; title: string; body: string }) {
  const t = useTheme();
  return (
    <View accessible accessibilityLabel={`${title}. ${body}`} style={styles.point}>
      <View style={[styles.pointIcon, { backgroundColor: 'rgba(255,255,255,0.1)' }]}>
        <I size={24} color={t.gold} weight="duotone" />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="label" color={t.onBrand} style={{ fontWeight: '600' }}>
          {title}
        </AppText>
        <AppText variant="small" color={t.onBrandMuted}>
          {body}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flexGrow: 1, width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: space.xl, gap: space.xxl, justifyContent: 'space-between' },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 24 },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { height: 8, borderRadius: 4 },
  body: { gap: space.xl },
  points: { gap: space.lg, marginTop: space.sm },
  point: { flexDirection: 'row', gap: space.md, alignItems: 'center' },
  pointIcon: { width: 48, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  bell: { width: 104, height: 104, borderRadius: 52, alignItems: 'center', justifyContent: 'center' },
});
