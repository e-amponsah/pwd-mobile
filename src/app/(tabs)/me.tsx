import { Alert, Linking, Platform, Pressable, StyleSheet, Switch, View } from 'react-native';
import { router } from 'expo-router';
import { useAuth } from '@/auth/AuthProvider';
import {
  BellIcon,
  BellSlashIcon,
  EnvelopeIcon,
  InfoIcon,
  NotePencilIcon,
  PhoneIcon,
  SignOutIcon,
} from '@/components/icons';
import { AppText, Avatar, IconTile, InfoRow, ListRow, Screen, Section } from '@/components/ui';
import { giv, rail } from '@/content/site';
import { haptic } from '@/lib/haptics';
import { callGiv, emailGiv, openPortal } from '@/lib/links';
import { usePushNotifications } from '@/lib/notifications';
import { space, TOUCH, useTheme } from '@/theme';

export default function Me() {
  const { student, logout } = useAuth();
  if (!student) return null;

  const signOut = () => {
    const go = () => void logout();
    if (Platform.OS === 'web') {
      if (globalThis.confirm?.('Sign out of Ability Connect?')) go();
      return;
    }
    Alert.alert('Sign out?', 'You can sign in again any time with your Student ID.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: go },
    ]);
  };

  return (
    <Screen>
      <View style={styles.profile}>
        <Avatar name={student.fullName} size={72} />
        <View style={{ alignItems: 'center', gap: 2 }}>
          <AppText variant="title" style={{ textAlign: 'center' }}>
            {student.fullName}
          </AppText>
          <AppText muted style={{ textAlign: 'center' }}>
            {student.programme}
          </AppText>
        </View>
      </View>

      <Section title="Student record">
        <InfoRow label="Student ID" value={student.studentId} />
        <InfoRow label="College" value={student.college} />
        <InfoRow label="Level" value={student.level} />
        <InfoRow label="University email" value={student.universityEmail} />
      </Section>

      <NotificationsSection />

      <Section title="Your registration">
        <ListRow
          icon={NotePencilIcon}
          title="View or change your details"
          subtitle="Opens the student portal"
          external
          onPress={() => openPortal('/profile')}
        />
      </Section>

      <Section title="GIV Office" note={giv.hours}>
        <ListRow icon={PhoneIcon} title="Call" subtitle={giv.phone} external onPress={callGiv} accessibilityLabel={`Call the GIV Office, ${giv.phone}`} />
        <ListRow icon={EnvelopeIcon} title="Email" subtitle={giv.email} external onPress={emailGiv} accessibilityLabel={`Email the GIV Office, ${giv.email}`} />
        <ListRow icon={InfoIcon} title="About the GIV Office" onPress={() => router.push('/about')} />
      </Section>

      <Section>
        <ListRow icon={SignOutIcon} title="Sign out" danger onPress={signOut} />
      </Section>

      <AppText variant="caption" muted style={{ textAlign: 'center' }}>
        Ability Connect · {rail.name}, KNUST
      </AppText>
    </Screen>
  );
}

/** An on/off switch for phone notifications. Hidden where they can't work (the web, or a phone without push). */
function NotificationsSection() {
  const t = useTheme();
  const { state, busy, error, turnOn, turnOff } = usePushNotifications();
  if (state === null || state === 'unsupported') return null;

  if (state === 'blocked') {
    return (
      <Section title="Notifications">
        <ListRow
          icon={BellSlashIcon}
          iconTone="neutral"
          title="Turned off in your phone's settings"
          subtitle="Tap to open Settings and allow notifications"
          external
          onPress={() => void Linking.openSettings()}
        />
      </Section>
    );
  }

  const on = state === 'on';
  const toggle = () => {
    if (busy) return;
    haptic.select();
    void (on ? turnOff() : turnOn());
  };
  return (
    <Section title="Notifications" note={error || 'Notifications never show your personal details.'}>
      <Pressable
        accessibilityRole="switch"
        accessibilityLabel="Notify me when GIV replies"
        accessibilityState={{ checked: on, busy }}
        onPress={toggle}
        android_ripple={{ color: t.tintStrong }}
        style={styles.switchRow}
      >
        <IconTile icon={BellIcon} />
        <View style={{ flex: 1, gap: 2 }}>
          <AppText variant="label">Notify me when GIV replies</AppText>
          <AppText variant="small" muted>
            {on ? 'On for this phone' : 'Off'}
          </AppText>
        </View>
        <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden pointerEvents="none">
          <Switch
            value={on}
            disabled={busy}
            trackColor={{ true: t.primary, false: t.lineStrong }}
            thumbColor={Platform.OS === 'android' ? t.surface : undefined}
            ios_backgroundColor={t.lineStrong}
          />
        </View>
      </Pressable>
    </Section>
  );
}

const styles = StyleSheet.create({
  profile: { alignItems: 'center', gap: space.md, paddingTop: space.lg },
  switchRow: { minHeight: TOUCH + 16, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
});
