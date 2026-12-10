import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useA11y, TEXT_SCALES, type A11yPrefs } from '@/a11y/preferences';
import { ReadAloud } from '@/a11y/ReadAloud';
import { useAuth } from '@/auth/AuthProvider';
import { ArrowCounterClockwiseIcon, CircleHalfIcon, EyeIcon, LightningIcon, TextAaIcon } from '@/components/icons';
import { AppText, Button, Card, Screen, Section, Segmented, ToggleRow } from '@/components/ui';
import { haptic } from '@/lib/haptics';
import { edge, font, radius, space, useTheme } from '@/theme';

/*
 * Accessibility settings: the same as the web portal's Accessibility panel, so the app and the portal feel the same.
 * Signed in, they're saved to the student's account and apply on the web too.
 */

const SIZES: { value: A11yPrefs['textScale']; label: string }[] = [
  { value: '0', label: 'Default' },
  { value: '1', label: 'Large' },
  { value: '2', label: 'Larger' },
  { value: '3', label: 'Largest' },
];

const PREVIEW = 'Your registration has been received. An officer will read your details within five working days.';

export default function Accessibility() {
  const t = useTheme();
  const { status } = useAuth();
  const { prefs, set, reset } = useA11y();

  return (
    <Screen edges={['bottom']}>
      <AppText muted>
        {status === 'signed-in'
          ? 'Saved to your account, so they also apply on the student portal.'
          : 'Saved on this phone. Once you sign in, they are saved to your account too.'}
      </AppText>

      <Section title="Text size">
        <View style={styles.sizes} accessibilityRole="radiogroup" accessibilityLabel="Text size">
          {SIZES.map((s) => {
            const on = prefs.textScale === s.value;
            return (
              <Pressable
                key={s.value}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`${s.label} text`}
                onPress={() => {
                  if (!on) haptic.select();
                  set('textScale', s.value);
                }}
                style={[
                  styles.size,
                  { borderColor: on ? t.primary : t.line, borderWidth: on ? 2 : 1, backgroundColor: on ? t.tint : t.surface },
                ]}
              >
                {/* Plain Text: shows each size as it is, not scaled again by the current setting. */}
                <Text
                  importantForAccessibility="no"
                  style={{ color: on ? t.primary : t.ink, fontFamily: font.semibold, fontSize: 18 * TEXT_SCALES[s.value], lineHeight: 30 * TEXT_SCALES[s.value] }}
                >
                  A
                </Text>
                <AppText variant="caption" importantForAccessibility="no" color={on ? t.primary : t.muted}>
                  {s.label}
                </AppText>
              </Pressable>
            );
          })}
        </View>
        <View style={[styles.preview, { borderTopColor: t.line }]}>
          <AppText variant="caption" muted>
            Preview
          </AppText>
          <AppText>{PREVIEW}</AppText>
          <ReadAloud text={PREVIEW} label="Try read aloud" />
        </View>
      </Section>

      <View style={{ gap: space.sm }}>
        <AppText variant="caption" muted style={{ paddingHorizontal: space.xs }} accessibilityRole="header">
          Appearance
        </AppText>
        <Segmented
          label="Appearance"
          value={prefs.colorScheme}
          onChange={(v) => set('colorScheme', v)}
          options={[
            { value: 'system', label: 'Phone' },
            { value: 'light', label: 'Light' },
            { value: 'dark', label: 'Dark' },
          ]}
        />
        <AppText variant="small" muted style={{ paddingHorizontal: space.xs }}>
          "Phone" follows your phone's light or dark setting.
        </AppText>
      </View>

      <Section title="Reading and seeing">
        <ToggleRow
          icon={CircleHalfIcon}
          title="High contrast"
          subtitle="Black and white with strong outlines"
          value={prefs.contrast === 'high'}
          onChange={(on) => set('contrast', on ? 'high' : 'normal')}
        />
        <ToggleRow
          icon={TextAaIcon}
          title="Easy-read font"
          subtitle="Atkinson Hyperlegible, designed for low vision"
          value={prefs.font === 'readable'}
          onChange={(on) => set('font', on ? 'readable' : 'default')}
        />
        <ToggleRow
          icon={EyeIcon}
          title="Wider spacing"
          subtitle="More space between lines and letters"
          value={prefs.spacing === 'wide'}
          onChange={(on) => set('spacing', on ? 'wide' : 'normal')}
        />
        <ToggleRow
          title="Underline links"
          subtitle="So links stand out without colour"
          value={prefs.links === 'underline'}
          onChange={(on) => set('links', on ? 'underline' : 'default')}
        />
        <ToggleRow
          icon={LightningIcon}
          title="Reduce motion"
          subtitle="Turn off sliding and zooming animations"
          value={prefs.motion === 'reduce'}
          onChange={(on) => set('motion', on ? 'reduce' : 'normal')}
        />
      </Section>

      <Card tone="tint" style={edge(t)}>
        <AppText variant="label" style={{ fontFamily: font.semibold }}>
          Also on your phone
        </AppText>
        <AppText variant="small">
          The app works with TalkBack and VoiceOver, follows your phone's own text size, and you can speak instead of
          typing with the microphone on your keyboard.
        </AppText>
      </Card>

      <Button
        variant="ghost"
        icon={ArrowCounterClockwiseIcon}
        label="Reset to the defaults"
        onPress={() => {
          haptic.tap();
          reset();
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  sizes: { flexDirection: 'row', gap: space.sm, padding: space.md, flexWrap: 'wrap' },
  size: { flexGrow: 1, flexBasis: '20%', minHeight: 88, borderRadius: radius.md, alignItems: 'center', justifyContent: 'flex-end', paddingVertical: space.sm, gap: 2 },
  preview: { borderTopWidth: StyleSheet.hairlineWidth, padding: space.lg, gap: space.sm },
});
