import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import {
  AccessibilityInfo,
  Animated,
  Image,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
  type ImageSourcePropType,
} from 'react-native';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useA11y } from '@/a11y/preferences';
import {
  ArrowLeftIcon,
  ArrowRightIcon,
  BedIcon,
  BellIcon,
  BookOpenTextIcon,
  ClockIcon,
  DesktopIcon,
  ExamIcon,
  EyeIcon,
  HandHeartIcon,
  IdentificationCardIcon,
  LockKeyIcon,
  MapPinIcon,
  NotePencilIcon,
  PersonSimpleCircleIcon,
  PhoneCallIcon,
  PhoneIcon,
  QuotesIcon,
  UsersThreeIcon,
  type Icon,
} from '@/components/icons';
import { Logo } from '@/components/Logo';
import { AppText, Button } from '@/components/ui';
import { giv } from '@/content/site';
import { haptic } from '@/lib/haptics';
import { callGiv } from '@/lib/links';
import { pushSupported, requestPermission } from '@/lib/notifications';
import { markWelcomed } from '@/lib/welcome';
import { font, radius, space, useTheme } from '@/theme';

/*
 * First open: an introduction to Ability Connect in a few short steps (the same story as the web portal's home page,
 * pwd-frontend/src/features/landing/LandingPage.tsx), then the one permission the app needs (notifications). The app
 * asks for nothing else: calls and emails open the phone's own apps, which need no permission. Shown once per phone,
 * before sign-in. Students can swipe or use the buttons, skip to the end, or open the Accessibility settings first.
 */

type Step = {
  key: string;
  eyebrow: string;
  title: ReactNode;
  /** What a screen reader says for the title (when it's split into styled parts). */
  titleLabel: string;
  body?: string;
  image?: { source: ImageSourcePropType; alt: string };
  content?: ReactNode;
};

const photos = {
  group: require('../../assets/images/onboarding/group-discussion.webp') as ImageSourcePropType,
  speaker: require('../../assets/images/onboarding/student-speaking-mic.webp') as ImageSourcePropType,
  team: require('../../assets/images/onboarding/workshop-team.webp') as ImageSourcePropType,
};

export default function Welcome() {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const { reduceMotion } = useA11y();
  const askNotifications = pushSupported();
  // Which step, and which way the student last moved (for the slide).
  const [{ index, direction }, setPosition] = useState({ index: 0, direction: 1 });
  const [busy, setBusy] = useState(false);

  const steps = useMemo<Step[]>(() => {
    const list: Step[] = [
      {
        key: 'welcome',
        eyebrow: 'Welcome to Ability Connect',
        titleLabel: "Tell us what you need. We'll help you get it.",
        title: (
          <>
            Tell us what you need.{'\n'}
            <Text style={{ color: t.gold }}>{"We'll help you get it."}</Text>
          </>
        ),
        body: `If you have a disability or a chronic health condition, register with the KNUST ${giv.name} (GIV). It takes about ten minutes, and it means support is ready before you need it, from exam arrangements to an accessible room.`,
        image: { source: photos.group, alt: 'Students, including a wheelchair user, talk together in a small group at the Ability Connect Workshop.' },
      },
      {
        key: 'principle',
        eyebrow: 'Our principle',
        titleLabel: 'Nothing about us without us.',
        title: '“Nothing about us without us.”',
        body: 'Ability Connect was shaped with students with disabilities at the Ability Connect Workshop at KNUST. You describe your needs in your own words, and the GIV Office plans support with you, not for you.',
        image: { source: photos.speaker, alt: 'A student speaks into a microphone during the Ability Connect Workshop.' },
      },
      {
        key: 'how',
        eyebrow: 'How it works',
        titleLabel: 'Three steps, and you can stop and come back at any time',
        title: 'Three steps, and you can stop and come back at any time',
        content: (
          <View style={styles.points}>
            <Point
              step={1}
              icon={IdentificationCardIcon}
              title="Sign in with your student ID"
              body="Use the same Student ID and password as the KNUST student portal. We fill in your programme and level for you."
            />
            <Point
              step={2}
              icon={NotePencilIcon}
              title="Tell us about your needs"
              body="Answer a few questions about what is hard for you and what would help. The form opens from this app, and your answers save as you go."
            />
            <Point
              step={3}
              icon={PhoneCallIcon}
              title="GIV gets in touch"
              body="A GIV officer contacts you the way you prefer, by call, WhatsApp, email or in person, to plan your support."
            />
          </View>
        ),
      },
      {
        key: 'support',
        eyebrow: 'Support available',
        titleLabel: 'What registering can help with',
        title: 'What registering can help with',
        content: (
          <View style={styles.points}>
            <Point icon={BookOpenTextIcon} title="In lectures" body="Notes ahead of class, interpreters, captions, accessible venues." />
            <Point icon={ExamIcon} title="In exams" body="Extra time, a separate room, a scribe or reader, large print or braille." />
            <Point icon={BedIcon} title="Where you live" body="Ground-floor rooms, accessible bathrooms, space for an assistant." />
            <Point icon={DesktopIcon} title="Assistive technology" body="Access to devices and training on screen readers and more." />
            <Point icon={HandHeartIcon} title="Wellbeing" body="Counselling, health services and mentoring." />
            <Point icon={UsersThreeIcon} title="Community" body="Mentors, peer groups, and events like the Ability Connect Workshop." />
          </View>
        ),
      },
      {
        key: 'privacy',
        eyebrow: 'Your information',
        titleLabel: 'Only what the GIV Office needs to support you',
        title: 'Only what the GIV Office needs to support you',
        body: 'You will not be asked for a diagnosis. We ask what is difficult for you day to day, because that is what shapes the support you get.',
        content: (
          <View style={styles.points}>
            <Point icon={LockKeyIcon} title="Protected by law" body="Your details are protected under Ghana's Data Protection Act, 2012 (Act 843)." />
            <Point
              icon={EyeIcon}
              title="Shared only when needed"
              body="The GIV Office sees your answers. Your department, lecturers or hall are told only what they need to arrange your support."
            />
            <Point icon={NotePencilIcon} title="Yours to change" body="Your needs can change each semester. Update your answers, or withdraw them, at any time." />
          </View>
        ),
      },
      {
        key: 'giv',
        eyebrow: 'Meet the GIV Office',
        titleLabel: 'The team behind your support',
        title: 'The team behind your support',
        body: giv.intro,
        image: { source: photos.team, alt: 'Organisers and guests of the Ability Connect Workshop together in workshop T-shirts.' },
        content: (
          <View style={{ gap: space.lg }}>
            <View style={{ gap: space.sm }}>
              <Detail icon={MapPinIcon} text={giv.location} />
              <Detail icon={ClockIcon} text={giv.hours} />
            </View>
            <Button variant="onBrand" icon={PhoneIcon} label={`Call ${giv.phone}`} onPress={callGiv} accessibilityHint="Calls the GIV Office" />
          </View>
        ),
      },
    ];
    if (askNotifications) {
      list.push({
        key: 'notifications',
        eyebrow: 'One last thing',
        titleLabel: 'Know when GIV replies',
        title: 'Know when GIV replies',
        body: "We'll only tell you about your registration and your requests. Notifications never show your personal details.",
        content: (
          <View style={[styles.bell, { backgroundColor: 'rgba(255,255,255,0.1)' }]} importantForAccessibility="no-hide-descendants">
            <BellIcon size={56} color={t.gold} weight="duotone" />
          </View>
        ),
      });
    }
    return list;
  }, [t.gold, askNotifications]);

  const total = steps.length;
  const step = steps[index]!;
  const last = index === total - 1;
  const onNotifications = step.key === 'notifications';

  // A short fade and slide between steps (none with reduce motion).
  const [fade] = useState(() => new Animated.Value(1));
  const [slide] = useState(() => new Animated.Value(0));
  useEffect(() => {
    AccessibilityInfo.announceForAccessibility(`Step ${index + 1} of ${total}. ${step.titleLabel}`);
    if (reduceMotion) return;
    fade.setValue(0);
    slide.setValue(24 * direction);
    Animated.parallel([
      Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: true }),
      Animated.timing(slide, { toValue: 0, duration: 260, useNativeDriver: true }),
    ]).start();
  }, [index, direction, total, step.titleLabel, reduceMotion, fade, slide]);

  const finish = async () => {
    await markWelcomed();
    router.replace('/sign-in');
  };

  const goTo = useCallback(
    (next: number) => {
      if (next < 0 || next >= total || next === index) return;
      haptic.tap();
      setPosition({ index: next, direction: next > index ? 1 : -1 });
    },
    [index, total],
  );
  const next = () => (last ? void finish() : goTo(index + 1));
  const back = () => goTo(index - 1);
  const skip = () => (askNotifications ? goTo(total - 1) : void finish());

  // Swipe left or right between steps. Only clearly sideways drags count, so scrolling a long step still works.
  // Swiping past the last step does nothing: leaving the introduction is always a button press.
  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponderCapture: (_, g) => Math.abs(g.dx) > 24 && Math.abs(g.dx) > Math.abs(g.dy) * 2,
        onPanResponderRelease: (_, g) => {
          if (g.dx < -60) goTo(index + 1);
          else if (g.dx > 60) goTo(index - 1);
        },
      }),
    [goTo, index],
  );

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

      {/* Progress, Accessibility settings and Skip */}
      <View style={[styles.top, { paddingTop: insets.top + space.md }]}>
        <View style={styles.progress}>
          <Logo size={36} />
          <View accessible accessibilityLabel={`Step ${index + 1} of ${total}`} style={styles.dots}>
            {steps.map((s, i) => (
              <View
                key={s.key}
                style={[styles.dot, { backgroundColor: i === index ? t.gold : i < index ? 'rgba(255,255,255,0.6)' : 'rgba(255,255,255,0.25)', width: i === index ? 22 : 8 }]}
              />
            ))}
          </View>
        </View>
        <View style={styles.topActions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Accessibility settings"
            accessibilityHint="Text size, contrast, easy-read font and more"
            onPress={() => router.push('/accessibility' as never)}
            hitSlop={4}
            style={({ pressed }) => [styles.round, { backgroundColor: pressed ? 'rgba(255,255,255,0.24)' : 'rgba(255,255,255,0.14)' }]}
          >
            <PersonSimpleCircleIcon size={24} color={t.onBrand} weight="bold" />
          </Pressable>
          {!onNotifications && !last ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Skip the introduction"
              onPress={skip}
              hitSlop={4}
              style={({ pressed }) => [styles.skip, { backgroundColor: pressed ? 'rgba(255,255,255,0.14)' : 'transparent' }]}
            >
              <AppText variant="label" color={t.onBrand} style={{ fontFamily: font.semibold }}>
                Skip
              </AppText>
            </Pressable>
          ) : null}
        </View>
      </View>

      {/* The step */}
      <View style={{ flex: 1 }} {...pan.panHandlers}>
        <ScrollView key={step.key} contentContainerStyle={styles.scroll} bounces={false}>
          <Animated.View style={[styles.body, { opacity: fade, transform: [{ translateX: slide }] }]}>
            {step.image ? <Photo source={step.image.source} alt={step.image.alt} /> : null}
            <View style={{ gap: space.sm }}>
              <AppText variant="caption" color={t.gold} style={styles.eyebrow}>
                {step.eyebrow}
              </AppText>
              {step.key === 'principle' ? <QuotesIcon size={36} color={t.gold} weight="fill" /> : null}
              <AppText variant="display" color={t.onBrand} accessibilityLabel={step.titleLabel}>
                {step.title}
              </AppText>
              {step.body ? <AppText color={t.onBrandMuted}>{step.body}</AppText> : null}
            </View>
            {step.content}
          </Animated.View>
        </ScrollView>
      </View>

      {/* Back and Next */}
      <View style={[styles.footer, { paddingBottom: insets.bottom + space.lg, borderTopColor: 'rgba(255,255,255,0.12)' }]}>
        {onNotifications ? (
          <>
            <Button variant="gold" icon={BellIcon} label={busy ? 'Asking your phone…' : 'Allow notifications'} busy={busy} onPress={() => void allow()} />
            <Button variant="onBrand" label="Not now" onPress={() => void finish()} accessibilityHint="You can turn them on later under Me" />
          </>
        ) : (
          <View style={styles.row}>
            {index > 0 ? <Button variant="onBrand" compact icon={ArrowLeftIcon} label="Back" onPress={back} style={{ minHeight: 52, alignSelf: 'auto' }} /> : null}
            <View style={{ flex: 1 }}>
              <NextButton label={index === 0 ? 'Get started' : last ? 'Sign in' : 'Next'} onPress={next} />
            </View>
          </View>
        )}
      </View>
    </View>
  );
}

/** Gold, with the arrow after the words (the shared Button puts icons first). */
function NextButton({ label, onPress }: { label: string; onPress: () => void }) {
  const t = useTheme();
  const { reduceMotion } = useA11y();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      android_ripple={{ color: 'rgba(0,0,0,0.1)' }}
      style={({ pressed }) => [styles.next, { backgroundColor: t.gold, transform: [{ scale: pressed && !reduceMotion ? 0.98 : 1 }] }]}
    >
      <AppText variant="label" color={t.onGold} style={{ fontFamily: font.semibold }}>
        {label}
      </AppText>
      <ArrowRightIcon size={20} color={t.onGold} weight="bold" />
    </Pressable>
  );
}

function Photo({ source, alt }: { source: ImageSourcePropType; alt: string }) {
  const { width, height } = useWindowDimensions();
  // A wide frame, kept small on short screens (and with large text) so the words come first.
  const frame = Math.min(Math.min(width, 560) - space.xl * 2, 520) * 0.6;
  return (
    <View style={[styles.photo, { height: Math.min(frame, height * 0.28) }]}>
      <Image source={source} accessible accessibilityRole="image" accessibilityLabel={alt} resizeMode="cover" style={{ width: '100%', height: '100%' }} />
    </View>
  );
}

function Point({ icon: I, title, body, step }: { icon: Icon; title: string; body: string; step?: number }) {
  const t = useTheme();
  return (
    <View accessible accessibilityLabel={`${step ? `Step ${step}: ` : ''}${title}. ${body}`} style={styles.point}>
      <View style={[styles.pointIcon, { backgroundColor: 'rgba(255,255,255,0.1)' }]}>
        <I size={24} color={t.gold} weight="duotone" />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        {step ? (
          <AppText variant="caption" color={t.gold}>
            Step {step}
          </AppText>
        ) : null}
        <AppText variant="label" color={t.onBrand} style={{ fontFamily: font.semibold }}>
          {title}
        </AppText>
        <AppText variant="small" color={t.onBrandMuted}>
          {body}
        </AppText>
      </View>
    </View>
  );
}

function Detail({ icon: I, text }: { icon: Icon; text: string }) {
  const t = useTheme();
  return (
    <View style={styles.detail}>
      <I size={20} color={t.gold} weight="bold" />
      <AppText variant="small" color={t.onBrand} style={{ flex: 1 }}>
        {text}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.xl, paddingBottom: space.sm, gap: space.md },
  progress: { flexDirection: 'row', alignItems: 'center', gap: space.md, flexShrink: 1 },
  dots: { flexDirection: 'row', gap: 6, flexWrap: 'wrap' },
  dot: { height: 8, borderRadius: 4 },
  topActions: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  round: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  skip: { minHeight: 48, paddingHorizontal: space.md, borderRadius: radius.pill, justifyContent: 'center' },
  scroll: { flexGrow: 1, width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: space.xl, paddingTop: space.md, paddingBottom: space.xl },
  body: { gap: space.xl },
  eyebrow: { textTransform: 'uppercase', letterSpacing: 1 },
  photo: { width: '100%', borderRadius: radius.lg, overflow: 'hidden', backgroundColor: 'rgba(255,255,255,0.08)' },
  points: { gap: space.lg },
  point: { flexDirection: 'row', gap: space.md, alignItems: 'flex-start' },
  pointIcon: { width: 48, height: 48, borderRadius: radius.md, alignItems: 'center', justifyContent: 'center' },
  detail: { flexDirection: 'row', gap: space.sm, alignItems: 'center' },
  bell: { width: 104, height: 104, borderRadius: 52, alignItems: 'center', justifyContent: 'center' },
  footer: { width: '100%', maxWidth: 560, alignSelf: 'center', paddingHorizontal: space.xl, paddingTop: space.md, gap: space.sm, borderTopWidth: StyleSheet.hairlineWidth },
  row: { flexDirection: 'row', gap: space.sm, alignItems: 'center' },
  next: { minHeight: 52, borderRadius: radius.md, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, paddingHorizontal: space.xl, overflow: 'hidden' },
});
