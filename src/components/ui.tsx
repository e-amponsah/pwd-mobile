import { Children, forwardRef, Fragment, isValidElement, useState, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type PressableProps,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { haptic } from '@/lib/haptics';
import { useA11y } from '@/a11y/preferences';
import { edge, font, radius, shadow, space, TOUCH, useTextStyle, useTheme, type Palette } from '@/theme';
import {
  ArrowSquareOutIcon,
  CaretRightIcon,
  CheckCircleIcon,
  CheckIcon,
  InfoIcon,
  PlusIcon,
  WarningCircleIcon,
  type Icon,
} from './icons';

/*
 * The app's building blocks. Every control has a screen-reader role and label, touch targets are at least 48dp,
 * and text follows the phone's font-size setting (font scaling is never turned off), so layouts wrap instead of
 * clipping.
 */

// ───────── Text ─────────

type TextVariant = 'display' | 'title' | 'heading' | 'body' | 'label' | 'small' | 'caption';
const textStyles: Record<TextVariant, TextStyle> = {
  display: { fontSize: 28, lineHeight: 36, fontFamily: font.semibold, letterSpacing: -0.4 },
  title: { fontSize: 22, lineHeight: 30, fontFamily: font.semibold, letterSpacing: -0.2 },
  heading: { fontSize: 18, lineHeight: 26, fontFamily: font.semibold },
  body: { fontSize: 16, lineHeight: 24, fontFamily: font.regular },
  label: { fontSize: 15, lineHeight: 22, fontFamily: font.medium },
  small: { fontSize: 14, lineHeight: 20, fontFamily: font.regular },
  caption: { fontSize: 13, lineHeight: 18, fontFamily: font.medium },
};

export function AppText({
  variant = 'body',
  muted,
  color,
  style,
  children,
  ...rest
}: {
  variant?: TextVariant;
  muted?: boolean;
  color?: string;
  style?: StyleProp<TextStyle>;
  children: ReactNode;
} & Omit<React.ComponentProps<typeof Text>, 'style'>) {
  const t = useTheme();
  const text = useTextStyle();
  const isHeading = variant === 'display' || variant === 'title' || variant === 'heading';
  return (
    <Text
      accessibilityRole={isHeading ? 'header' : undefined}
      style={[styles.text, { color: color ?? (muted ? t.muted : t.ink) }, text([textStyles[variant], style])]}
      {...rest}
    >
      {children}
    </Text>
  );
}

// ───────── Layout ─────────

/**
 * A page. `title` gives it a large, left-aligned heading (tab pages); stack pages use the navigation header instead.
 * `footer` stays pinned to the bottom, above the keyboard and the home indicator (for a page's main action).
 */
export function Screen({
  children,
  title,
  eyebrow,
  right,
  scroll = true,
  edges = ['top'],
  footer,
  contentStyle,
  bottomSpace = space.xxl,
}: {
  children: ReactNode;
  title?: string;
  eyebrow?: string;
  right?: ReactNode;
  scroll?: boolean;
  edges?: ('top' | 'bottom')[];
  footer?: ReactNode;
  contentStyle?: StyleProp<ViewStyle>;
  bottomSpace?: number;
}) {
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const inner = (
    <View style={[styles.content, contentStyle]}>
      {title ? (
        <View style={styles.pageHeader}>
          <View style={{ flex: 1, gap: 2 }}>
            {eyebrow ? (
              <AppText variant="label" muted>
                {eyebrow}
              </AppText>
            ) : null}
            <AppText variant="display">{title}</AppText>
          </View>
          {right}
        </View>
      ) : null}
      {children}
    </View>
  );
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: t.canvas }}>
      {scroll ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{ paddingBottom: bottomSpace }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          {inner}
        </ScrollView>
      ) : (
        <View style={{ flex: 1 }}>{inner}</View>
      )}
      {footer ? (
        <View
          style={[
            styles.footer,
            { backgroundColor: t.surface, borderTopColor: t.line, paddingBottom: edges.includes('bottom') ? space.md : Math.max(insets.bottom, space.md) },
          ]}
        >
          {footer}
        </View>
      ) : null}
    </SafeAreaView>
  );
}

export function Card({
  children,
  style,
  tone = 'surface',
}: {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  tone?: 'surface' | 'tint' | 'brand';
}) {
  const t = useTheme();
  const bg = tone === 'tint' ? t.tint : tone === 'brand' ? t.brand : t.surface;
  return <View style={[styles.card, { backgroundColor: bg }, tone === 'surface' ? shadow(t) : edge(t), style]}>{children}</View>;
}

/** A titled group of rows on one rounded surface, like a phone's settings list. */
export function Section({
  title,
  action,
  children,
  note,
}: {
  title?: string;
  action?: { label: string; onPress: () => void };
  children: ReactNode;
  note?: string;
}) {
  const t = useTheme();
  const rows = Children.toArray(children).filter(isValidElement);
  return (
    <View style={{ gap: space.sm }}>
      {title || action ? (
        <View style={styles.sectionHeader}>
          {title ? (
            <AppText variant="caption" muted accessibilityRole="header" style={{ flex: 1 }}>
              {title}
            </AppText>
          ) : (
            <View style={{ flex: 1 }} />
          )}
          {action ? <TextLink label={action.label} onPress={action.onPress} /> : null}
        </View>
      ) : null}
      <View style={[styles.group, { backgroundColor: t.surface }, shadow(t)]}>
        {rows.map((row, i) => (
          <Fragment key={row.key ?? i}>
            {i > 0 ? <View style={[styles.divider, { backgroundColor: t.line }]} /> : null}
            {row}
          </Fragment>
        ))}
      </View>
      {note ? (
        <AppText variant="small" muted style={{ paddingHorizontal: space.xs }}>
          {note}
        </AppText>
      ) : null}
    </View>
  );
}

// ───────── Icons in a soft square ─────────

type IconTone = 'primary' | 'danger' | 'gold' | 'neutral';

const SIMPLE_ICONS = new Set<Icon>([PlusIcon, CheckIcon]);

function iconColors(t: Palette, tone: IconTone) {
  return {
    primary: { bg: t.tint, fg: t.primary },
    danger: { bg: t.dangerTint, fg: t.danger },
    gold: { bg: t.progressTint, fg: t.progress },
    neutral: { bg: t.canvas, fg: t.muted },
  }[tone];
}

export function IconTile({ icon: I, tone = 'primary', size = 40 }: { icon: Icon; tone?: IconTone; size?: number }) {
  // Simple marks (plus, check) read better solid; others use the softer two-tone style.
  const simple = SIMPLE_ICONS.has(I);
  const t = useTheme();
  const c = iconColors(t, tone);
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      style={{ width: size, height: size, borderRadius: size * 0.32, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}
    >
      <I size={size * 0.55} color={c.fg} weight={simple ? 'bold' : 'duotone'} />
    </View>
  );
}

// ───────── Rows ─────────

/** One row of a Section. With onPress it is a button that opens something; without, it just shows a value. */
export function ListRow({
  icon,
  iconTone,
  title,
  subtitle,
  trailing,
  onPress,
  external,
  danger,
  accessibilityLabel,
  accessibilityHint,
}: {
  icon?: Icon;
  iconTone?: IconTone;
  title: string;
  subtitle?: string;
  trailing?: ReactNode;
  onPress?: () => void;
  /** Opens outside the app (browser, phone, email): shows an "open" arrow instead of a chevron. */
  external?: boolean;
  danger?: boolean;
  accessibilityLabel?: string;
  accessibilityHint?: string;
}) {
  const t = useTheme();
  const body = (
    <>
      {icon ? <IconTile icon={icon} tone={iconTone ?? (danger ? 'danger' : 'primary')} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="label" color={danger ? t.danger : undefined}>
          {title}
        </AppText>
        {subtitle ? (
          <AppText variant="small" muted>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      {trailing}
      {onPress && !danger ? (
        external ? (
          <ArrowSquareOutIcon size={20} color={t.muted} />
        ) : (
          <CaretRightIcon size={18} color={t.muted} weight="bold" />
        )
      ) : null}
    </>
  );
  const label = accessibilityLabel ?? [title, subtitle].filter(Boolean).join(', ');
  if (!onPress) {
    return (
      <View accessible accessibilityLabel={label} style={styles.row}>
        {body}
      </View>
    );
  }
  return (
    <Pressable
      accessibilityRole={external ? 'link' : 'button'}
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      onPress={onPress}
      android_ripple={{ color: t.tintStrong }}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: t.tint }]}
    >
      {body}
    </Pressable>
  );
}

/** A row with an on/off switch. The whole row is one switch for screen readers, and tapping anywhere on it toggles. */
export function ToggleRow({
  icon,
  title,
  subtitle,
  value,
  onChange,
  disabled,
}: {
  icon?: Icon;
  title: string;
  subtitle?: string;
  value: boolean;
  onChange: (next: boolean) => void;
  disabled?: boolean;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel={title}
      accessibilityHint={subtitle}
      accessibilityState={{ checked: value, disabled: !!disabled }}
      disabled={disabled}
      onPress={() => {
        haptic.select();
        onChange(!value);
      }}
      android_ripple={{ color: t.tintStrong }}
      style={styles.row}
    >
      {icon ? <IconTile icon={icon} /> : null}
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="label">{title}</AppText>
        {subtitle ? (
          <AppText variant="small" muted>
            {subtitle}
          </AppText>
        ) : null}
      </View>
      <View importantForAccessibility="no-hide-descendants" accessibilityElementsHidden pointerEvents="none">
        <Switch
          value={value}
          disabled={disabled}
          trackColor={{ true: t.primary, false: t.lineStrong }}
          thumbColor={Platform.OS === 'android' ? (t.high ? t.canvas : '#ffffff') : undefined}
          ios_backgroundColor={t.lineStrong}
        />
      </View>
    </Pressable>
  );
}

/** A label above a value (student record details). The value can be selected and copied. */
export function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <View accessible accessibilityLabel={`${label}: ${value}`} style={[styles.row, { minHeight: TOUCH + 12 }]}>
      <View style={{ flex: 1, gap: 2 }}>
        <AppText variant="small" muted>
          {label}
        </AppText>
        <AppText variant="label" selectable>
          {value}
        </AppText>
      </View>
    </View>
  );
}

// ───────── Buttons ─────────

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'gold' | 'onBrand';

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon: I,
  busy,
  disabled,
  accessibilityHint,
  compact,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: Icon;
  busy?: boolean;
  disabled?: boolean;
  accessibilityHint?: string;
  /** Sized to its words instead of the full width. */
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const text = useTextStyle();
  const { reduceMotion } = useA11y();
  const c: { bg: string; fg: string; ripple: string } = {
    primary: { bg: t.primary, fg: t.onPrimary, ripple: 'rgba(255,255,255,0.2)' },
    secondary: { bg: t.tint, fg: t.primary, ripple: t.tintStrong },
    ghost: { bg: 'transparent', fg: t.primary, ripple: t.tint },
    danger: { bg: t.dangerTint, fg: t.danger, ripple: 'rgba(180,35,24,0.12)' },
    gold: { bg: t.gold, fg: t.onGold, ripple: 'rgba(0,0,0,0.1)' },
    onBrand: { bg: 'rgba(255,255,255,0.14)', fg: t.onBrand, ripple: 'rgba(255,255,255,0.2)' },
  }[variant];
  const off = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      disabled={off}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      android_ripple={{ color: c.ripple }}
      style={({ pressed }) => [
        styles.button,
        compact ? styles.buttonCompact : styles.buttonFull,
        { backgroundColor: c.bg, opacity: off ? 0.6 : 1, transform: [{ scale: pressed && !reduceMotion ? 0.98 : 1 }] },
        variant !== 'primary' && variant !== 'ghost' && edge(t),
        style,
      ]}
    >
      {busy ? <ActivityIndicator color={c.fg} /> : I ? <I size={20} color={c.fg} weight="bold" /> : null}
      <Text style={[styles.text, { color: c.fg }, text([textStyles.label, { fontFamily: font.semibold }])]}>{label}</Text>
    </Pressable>
  );
}

/** A small text-only action, e.g. "See all". */
export function TextLink({ label, onPress, accessibilityLabel }: { label: string; onPress: () => void; accessibilityLabel?: string }) {
  const t = useTheme();
  const { prefs } = useA11y();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => ({ minHeight: 32, justifyContent: 'center', opacity: pressed ? 0.6 : 1 })}
    >
      <AppText
        variant="label"
        color={t.primary}
        style={{ fontFamily: font.semibold, textDecorationLine: prefs.links === 'underline' ? 'underline' : 'none' }}
      >
        {label}
      </AppText>
    </Pressable>
  );
}

/** A round button with an icon only. The label is read by screen readers. */
export function IconButton({
  icon: I,
  label,
  onPress,
  tone = 'primary',
  disabled,
  busy,
  ...rest
}: { icon: Icon; label: string; onPress: () => void; tone?: 'primary' | 'plain'; disabled?: boolean; busy?: boolean } & Pick<PressableProps, 'accessibilityHint'>) {
  const t = useTheme();
  const filled = tone === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!(disabled || busy), busy: !!busy }}
      disabled={disabled || busy}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      style={({ pressed }) => [
        styles.iconButton,
        { backgroundColor: filled ? t.primary : 'transparent', opacity: disabled ? 0.45 : pressed ? 0.8 : 1 },
      ]}
      {...rest}
    >
      {busy ? <ActivityIndicator color={filled ? t.onPrimary : t.primary} /> : <I size={22} color={filled ? t.onPrimary : t.ink} weight="bold" />}
    </Pressable>
  );
}

/** The floating "New …" button on list pages: an icon and words, so it is clear for everyone. */
export function Fab({ label, icon: I, onPress }: { label: string; icon: Icon; onPress: () => void }) {
  const t = useTheme();
  const text = useTextStyle();
  const { reduceMotion } = useA11y();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
      android_ripple={{ color: 'rgba(255,255,255,0.2)', borderless: false }}
      style={({ pressed }) => [styles.fab, { backgroundColor: t.primary, transform: [{ scale: pressed && !reduceMotion ? 0.97 : 1 }] }, shadow(t, 2)]}
    >
      <I size={22} color={t.onPrimary} weight="bold" />
      <Text style={[styles.text, { color: t.onPrimary }, text([textStyles.label, { fontFamily: font.semibold }])]}>{label}</Text>
    </Pressable>
  );
}

// ───────── Form fields ─────────

/** The instance a text field's ref points at (React Native 0.88 types it from the component). */
export type TextInputRef = React.ComponentRef<typeof TextInput>;

export const TextField = forwardRef<
  TextInputRef,
  { label: string; hint?: string; error?: string; optional?: boolean; trailing?: ReactNode } & Omit<TextInputProps, 'style'>
>(function TextField({ label, hint, error, optional, multiline, trailing, onFocus, onBlur, ...input }, ref) {
  const t = useTheme();
  const text = useTextStyle();
  const [focused, setFocused] = useState(false);
  return (
    <View style={{ gap: 6 }}>
      <AppText variant="label">
        {label}
        {optional ? <AppText variant="small" muted>{'  Optional'}</AppText> : null}
      </AppText>
      {hint ? (
        <AppText variant="small" muted>
          {hint}
        </AppText>
      ) : null}
      <View
        style={[
          styles.inputWrap,
          multiline && { minHeight: 128, alignItems: 'flex-start' },
          { backgroundColor: t.surface, borderColor: error ? t.danger : focused ? t.primary : t.lineStrong, borderWidth: focused || error ? 2 : 1.5 },
        ]}
      >
        <TextInput
          ref={ref}
          accessibilityLabel={label}
          accessibilityHint={[hint, error].filter(Boolean).join('. ') || undefined}
          aria-invalid={!!error}
          placeholderTextColor={t.muted}
          multiline={multiline}
          textAlignVertical={multiline ? 'top' : 'center'}
          onFocus={(e) => {
            setFocused(true);
            onFocus?.(e);
          }}
          onBlur={(e) => {
            setFocused(false);
            onBlur?.(e);
          }}
          style={[text(styles.input), multiline && { paddingTop: space.md, paddingBottom: space.md }, { color: t.ink }]}
          {...input}
        />
        {trailing}
      </View>
      {error ? <FieldError message={error} /> : null}
    </View>
  );
});

export function FieldError({ message }: { message: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: 6, alignItems: 'flex-start' }} accessibilityLiveRegion="polite">
      <WarningCircleIcon size={18} color={t.danger} weight="fill" style={{ marginTop: 1 }} />
      <AppText variant="small" color={t.danger} style={{ flex: 1, fontFamily: font.medium }}>
        {message}
      </AppText>
    </View>
  );
}

/**
 * A row of equal choices. As `tab` it switches what a page shows (Open / Finished); as `radio` it is a form answer.
 */
export function Segmented<V extends string>({
  label,
  options,
  value,
  onChange,
  role = 'radio',
}: {
  label: string;
  options: { value: V; label: string }[];
  value: V | undefined;
  onChange: (v: V) => void;
  role?: 'radio' | 'tab';
}) {
  const t = useTheme();
  return (
    <View
      accessibilityRole={role === 'tab' ? 'tablist' : 'radiogroup'}
      accessibilityLabel={label}
      style={[styles.segmented, { backgroundColor: t.high ? t.surface : t.line }, edge(t)]}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole={role}
            accessibilityState={role === 'tab' ? { selected: on } : { checked: on }}
            accessibilityLabel={o.label}
            onPress={() => {
              if (!on) haptic.select();
              onChange(o.value);
            }}
            style={[styles.segment, on && (t.high ? { backgroundColor: t.primary } : [{ backgroundColor: t.raised }, shadow(t)])]}
          >
            <AppText variant="label" color={on ? (t.high ? t.onPrimary : t.ink) : t.muted} style={{ fontFamily: on ? font.semibold : font.medium, textAlign: 'center' }}>
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

// ───────── Status and notices ─────────

export type BadgeTone = 'neutral' | 'progress' | 'done' | 'muted' | 'new';

export function Badge({ label, tone, icon: I }: { label: string; tone: BadgeTone; icon?: Icon }) {
  const t = useTheme();
  const text = useTextStyle();
  const c = {
    neutral: { bg: t.tint, fg: t.primary },
    progress: { bg: t.progressTint, fg: t.progress },
    done: { bg: t.doneTint, fg: t.done },
    muted: { bg: t.canvas, fg: t.muted },
    new: { bg: t.primary, fg: t.onPrimary },
  }[tone];
  return (
    <View style={[styles.badge, { backgroundColor: c.bg }, tone !== 'new' && t.high && { borderWidth: 1, borderColor: c.fg }]}>
      {I ? <I size={14} color={c.fg} weight="bold" /> : null}
      <Text style={[styles.text, { color: c.fg }, text([textStyles.caption, { fontFamily: font.semibold }])]}>{label}</Text>
    </View>
  );
}

export function Notice({
  tone = 'info',
  title,
  children,
  icon,
}: {
  tone?: 'info' | 'success' | 'error';
  title?: string;
  children: ReactNode;
  icon?: Icon;
}) {
  const t = useTheme();
  const c = {
    info: { bg: t.tint, icon: InfoIcon, accent: t.primary },
    success: { bg: t.doneTint, icon: CheckCircleIcon, accent: t.done },
    error: { bg: t.dangerTint, icon: WarningCircleIcon, accent: t.danger },
  }[tone];
  const I = icon ?? c.icon;
  return (
    <View
      accessibilityRole={tone === 'error' ? 'alert' : undefined}
      accessibilityLiveRegion="polite"
      style={[styles.notice, { backgroundColor: c.bg }, edge(t)]}
    >
      <I size={22} color={c.accent} weight="fill" />
      <View style={{ flex: 1, gap: 2 }}>
        {title ? <AppText variant="label" style={{ fontFamily: font.semibold }}>{title}</AppText> : null}
        {typeof children === 'string' ? <AppText variant="small">{children}</AppText> : children}
      </View>
    </View>
  );
}

export function EmptyState({ icon: I, title, body, action }: { icon: Icon; title: string; body: string; action?: ReactNode }) {
  const t = useTheme();
  return (
    <View style={styles.empty}>
      <View style={[styles.emptyIcon, { backgroundColor: t.tint }]} importantForAccessibility="no-hide-descendants">
        <I size={36} color={t.primary} weight="duotone" />
      </View>
      <AppText variant="heading" style={{ textAlign: 'center' }}>
        {title}
      </AppText>
      <AppText muted style={{ textAlign: 'center' }}>
        {body}
      </AppText>
      {action}
    </View>
  );
}

export function Avatar({ name, size = 44, onPress }: { name: string; size?: number; onPress?: () => void }) {
  const t = useTheme();
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  const circle = (
    <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: t.brand, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={[styles.text, { color: t.onBrand, fontFamily: font.semibold, fontSize: size * 0.36 }]} allowFontScaling={false}>
        {initials}
      </Text>
    </View>
  );
  if (!onPress) return <View importantForAccessibility="no-hide-descendants">{circle}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="Your profile" onPress={onPress} hitSlop={6}>
      {circle}
    </Pressable>
  );
}

export function Loading({ label }: { label: string }) {
  const t = useTheme();
  return (
    <View style={[styles.loading, { backgroundColor: t.canvas }]} accessibilityLabel={label} accessibilityRole="progressbar">
      <ActivityIndicator size="large" color={t.primary} />
      <AppText muted>{label}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  text: { includeFontPadding: false },
  content: { width: '100%', maxWidth: 680, alignSelf: 'center', paddingHorizontal: space.lg, paddingTop: space.md, gap: space.xl },
  pageHeader: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: space.sm },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: space.lg, paddingTop: space.md, gap: space.sm },
  card: { borderRadius: radius.lg, padding: space.lg, gap: space.md },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.xs, minHeight: 24 },
  group: { borderRadius: radius.lg, overflow: 'hidden' },
  divider: { height: StyleSheet.hairlineWidth, marginLeft: space.lg },
  row: { minHeight: TOUCH + 16, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.lg, paddingVertical: space.md },
  button: { minHeight: 52, borderRadius: radius.md, paddingHorizontal: space.xl, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.sm, overflow: 'hidden' },
  buttonFull: { alignSelf: 'stretch' },
  buttonCompact: { alignSelf: 'flex-start', minHeight: TOUCH, paddingHorizontal: space.lg },
  iconButton: { width: TOUCH, height: TOUCH, borderRadius: TOUCH / 2, alignItems: 'center', justifyContent: 'center' },
  fab: {
    position: 'absolute',
    right: space.lg,
    bottom: space.lg,
    minHeight: 56,
    borderRadius: radius.pill,
    paddingHorizontal: space.xl,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    overflow: 'hidden',
  },
  inputWrap: { minHeight: 52, borderRadius: radius.md, flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.md },
  input: { flex: 1, minHeight: 48, fontSize: 16, fontFamily: font.regular, includeFontPadding: false },
  segmented: { flexDirection: 'row', borderRadius: radius.md, padding: 4, gap: 4 },
  segment: { flex: 1, minHeight: 44, borderRadius: radius.sm, alignItems: 'center', justifyContent: 'center', paddingHorizontal: space.sm, paddingVertical: 6 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 4 },
  notice: { flexDirection: 'row', gap: space.md, borderRadius: radius.md, padding: space.lg },
  empty: { alignItems: 'center', gap: space.sm, paddingVertical: space.xxl, paddingHorizontal: space.lg },
  emptyIcon: { width: 80, height: 80, borderRadius: 40, alignItems: 'center', justifyContent: 'center', marginBottom: space.sm },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md, padding: space.xxl },
});
