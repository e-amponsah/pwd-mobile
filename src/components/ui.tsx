import { forwardRef, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Ionicons from '@expo/vector-icons/Ionicons';
import { radius, space, TOUCH, useTheme } from '@/theme';

/*
 * The app's building blocks. Every control has a screen-reader role and label, touch targets are at least 48dp,
 * and text follows the phone's font-size setting (we never turn off font scaling).
 */

// ───────── Text ─────────

type TextVariant = 'title' | 'heading' | 'subheading' | 'body' | 'small' | 'label';
const textStyles: Record<TextVariant, TextStyle> = {
  title: { fontSize: 28, lineHeight: 34, fontWeight: '700', letterSpacing: -0.4 },
  heading: { fontSize: 20, lineHeight: 26, fontWeight: '700' },
  subheading: { fontSize: 17, lineHeight: 24, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 24 },
  small: { fontSize: 14, lineHeight: 20 },
  label: { fontSize: 15, lineHeight: 22, fontWeight: '600' },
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
  const isHeading = variant === 'title' || variant === 'heading' || variant === 'subheading';
  return (
    <Text
      accessibilityRole={isHeading ? 'header' : undefined}
      style={[textStyles[variant], { color: color ?? (muted ? t.muted : t.ink) }, style]}
      {...rest}
    >
      {children}
    </Text>
  );
}

// ───────── Layout ─────────

/** A scrolling page with safe-area padding and a readable width on tablets. */
export function Screen({
  children,
  scroll = true,
  edges = ['top'],
  contentStyle,
}: {
  children: ReactNode;
  scroll?: boolean;
  edges?: ('top' | 'bottom')[];
  contentStyle?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const inner = <View style={[styles.content, contentStyle]}>{children}</View>;
  return (
    <SafeAreaView edges={edges} style={{ flex: 1, backgroundColor: t.canvas }}>
      {scroll ? (
        <ScrollView contentContainerStyle={{ paddingBottom: space.xxl }} keyboardShouldPersistTaps="handled">
          {inner}
        </ScrollView>
      ) : (
        inner
      )}
    </SafeAreaView>
  );
}

export function Card({ children, style, tone = 'surface' }: { children: ReactNode; style?: StyleProp<ViewStyle>; tone?: 'surface' | 'tint' | 'brand' }) {
  const t = useTheme();
  const bg = tone === 'tint' ? t.tint : tone === 'brand' ? t.brand : t.surface;
  return <View style={[styles.card, { backgroundColor: bg, borderColor: tone === 'surface' ? t.line : 'transparent' }, style]}>{children}</View>;
}

// ───────── Buttons ─────────

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'onBrand';

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  busy,
  disabled,
  accessibilityHint,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: ButtonVariant;
  icon?: React.ComponentProps<typeof Ionicons>['name'];
  busy?: boolean;
  disabled?: boolean;
  accessibilityHint?: string;
  style?: StyleProp<ViewStyle>;
}) {
  const t = useTheme();
  const palette: Record<ButtonVariant, { bg: string; fg: string; border: string }> = {
    primary: { bg: t.primary, fg: t.onPrimary, border: t.primary },
    secondary: { bg: t.surface, fg: t.primary, border: t.primary },
    ghost: { bg: 'transparent', fg: t.primary, border: 'transparent' },
    danger: { bg: 'transparent', fg: t.danger, border: t.danger },
    onBrand: { bg: t.gold, fg: '#13251c', border: t.gold },
  };
  const c = palette[variant];
  const off = disabled || busy;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!off, busy: !!busy }}
      disabled={off}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: c.bg, borderColor: c.border, opacity: off ? 0.6 : pressed ? 0.85 : 1 },
        style,
      ]}
    >
      {busy ? <ActivityIndicator color={c.fg} /> : icon ? <Ionicons name={icon} size={20} color={c.fg} /> : null}
      <Text style={[textStyles.label, { color: c.fg }]}>{label}</Text>
    </Pressable>
  );
}

/** A full-width row that opens something (a request, a page). */
export function RowLink({
  title,
  subtitle,
  onPress,
  right,
  accessibilityLabel,
}: {
  title: string;
  subtitle?: string;
  onPress: () => void;
  right?: ReactNode;
  accessibilityLabel?: string;
}) {
  const t = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? [title, subtitle].filter(Boolean).join(', ')}
      onPress={onPress}
      style={({ pressed }) => [styles.row, { borderColor: t.line, backgroundColor: pressed ? t.tint : t.surface }]}
    >
      <View style={{ flex: 1, gap: space.xs }}>
        <AppText variant="label">{title}</AppText>
        {subtitle ? (
          <AppText variant="small" muted>
            {subtitle}
          </AppText>
        ) : null}
        {right}
      </View>
      <Ionicons name="chevron-forward" size={20} color={t.muted} />
    </Pressable>
  );
}

// ───────── Form fields ─────────

/** The instance a text field's ref points at (React Native 0.88 types it from the component). */
export type TextInputRef = React.ComponentRef<typeof TextInput>;

export const TextField = forwardRef<
  TextInputRef,
  { label: string; hint?: string; error?: string; optional?: boolean } & Omit<TextInputProps, 'style'>
>(function TextField({ label, hint, error, optional, multiline, ...input }, ref) {
  const t = useTheme();
  return (
    <View style={{ gap: space.xs }}>
      <AppText variant="label">
        {label}
        {optional ? <AppText variant="small" muted>{'  (optional)'}</AppText> : null}
      </AppText>
      {hint ? (
        <AppText variant="small" muted>
          {hint}
        </AppText>
      ) : null}
      <TextInput
        ref={ref}
        accessibilityLabel={label}
        accessibilityHint={[hint, error].filter(Boolean).join('. ') || undefined}
        aria-invalid={!!error}
        placeholderTextColor={t.muted}
        multiline={multiline}
        textAlignVertical={multiline ? 'top' : 'center'}
        style={[
          styles.input,
          multiline && { minHeight: 120, paddingTop: space.md },
          { color: t.ink, backgroundColor: t.surface, borderColor: error ? t.danger : t.line },
        ]}
        {...input}
      />
      {error ? <FieldError message={error} /> : null}
    </View>
  );
});

export function FieldError({ message }: { message: string }) {
  const t = useTheme();
  return (
    <View style={{ flexDirection: 'row', gap: space.xs, alignItems: 'flex-start' }} accessibilityLiveRegion="polite">
      <Ionicons name="alert-circle" size={18} color={t.danger} style={{ marginTop: 1 }} />
      <AppText variant="small" color={t.danger} style={{ flex: 1, fontWeight: '600' }}>
        {message}
      </AppText>
    </View>
  );
}

/** One-choice list as large tappable cards (screen readers hear "radio button, selected"). */
export function ChoiceGroup({
  label,
  options,
  value,
  onChange,
  error,
}: {
  label: string;
  options: { value: string; label: string; hint?: string }[];
  value: string | undefined;
  onChange: (v: string) => void;
  error?: string;
}) {
  const t = useTheme();
  return (
    <View style={{ gap: space.sm }} accessibilityRole="radiogroup" accessibilityLabel={label}>
      <AppText variant="label">{label}</AppText>
      {options.map((o) => {
        const selected = value === o.value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: selected }}
            accessibilityLabel={[o.label, o.hint].filter(Boolean).join('. ')}
            onPress={() => onChange(o.value)}
            style={[
              styles.choice,
              { borderColor: selected ? t.primary : t.line, backgroundColor: selected ? t.tint : t.surface, borderWidth: selected ? 2 : 1 },
            ]}
          >
            <Ionicons name={selected ? 'radio-button-on' : 'radio-button-off'} size={22} color={selected ? t.primary : t.muted} />
            <View style={{ flex: 1 }}>
              <AppText variant="label">{o.label}</AppText>
              {o.hint ? (
                <AppText variant="small" muted>
                  {o.hint}
                </AppText>
              ) : null}
            </View>
          </Pressable>
        );
      })}
      {error ? <FieldError message={error} /> : null}
    </View>
  );
}

// ───────── Status and notices ─────────

export function Badge({ label, tone, icon }: { label: string; tone: 'neutral' | 'progress' | 'done' | 'muted' | 'new'; icon?: React.ComponentProps<typeof Ionicons>['name'] }) {
  const t = useTheme();
  const c = {
    neutral: { bg: t.canvas, fg: t.ink, border: t.line },
    progress: { bg: t.progressTint, fg: t.progress, border: 'transparent' },
    done: { bg: t.doneTint, fg: t.done, border: 'transparent' },
    muted: { bg: t.canvas, fg: t.muted, border: t.line },
    new: { bg: t.primary, fg: t.onPrimary, border: t.primary },
  }[tone];
  return (
    <View style={[styles.badge, { backgroundColor: c.bg, borderColor: c.border }]}>
      {icon ? <Ionicons name={icon} size={14} color={c.fg} /> : null}
      <Text style={[textStyles.small, { color: c.fg, fontWeight: '600' }]}>{label}</Text>
    </View>
  );
}

export function Notice({ tone = 'info', title, children }: { tone?: 'info' | 'success' | 'error'; title?: string; children: ReactNode }) {
  const t = useTheme();
  const c = {
    info: { bg: t.tint, fg: t.ink, icon: 'information-circle' as const, accent: t.primary },
    success: { bg: t.doneTint, fg: t.ink, icon: 'checkmark-circle' as const, accent: t.done },
    error: { bg: t.dangerTint, fg: t.ink, icon: 'alert-circle' as const, accent: t.danger },
  }[tone];
  return (
    <View
      accessibilityRole={tone === 'error' ? 'alert' : undefined}
      accessibilityLiveRegion="polite"
      style={[styles.notice, { backgroundColor: c.bg }]}
    >
      <Ionicons name={c.icon} size={22} color={c.accent} />
      <View style={{ flex: 1, gap: 2 }}>
        {title ? <AppText variant="label">{title}</AppText> : null}
        {typeof children === 'string' ? <AppText color={c.fg}>{children}</AppText> : children}
      </View>
    </View>
  );
}

export function Loading({ label }: { label: string }) {
  const t = useTheme();
  return (
    <View style={styles.loading} accessibilityLabel={label} accessibilityRole="progressbar">
      <ActivityIndicator size="large" color={t.primary} />
      <AppText muted>{label}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  content: { width: '100%', maxWidth: 720, alignSelf: 'center', paddingHorizontal: space.lg, paddingTop: space.lg, gap: space.lg },
  card: { borderRadius: radius.lg, borderWidth: 1, padding: space.lg, gap: space.md },
  button: {
    minHeight: TOUCH,
    borderRadius: radius.md,
    borderWidth: 2,
    paddingHorizontal: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  row: { minHeight: TOUCH + 16, flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderBottomWidth: 1 },
  input: { minHeight: TOUCH, borderWidth: 1.5, borderRadius: radius.md, paddingHorizontal: space.md, fontSize: 16 },
  choice: { minHeight: TOUCH + 8, flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, borderRadius: radius.md },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, alignSelf: 'flex-start', borderRadius: 999, borderWidth: 1, paddingHorizontal: 10, paddingVertical: 3 },
  notice: { flexDirection: 'row', gap: space.md, borderRadius: radius.md, padding: space.lg },
  loading: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: space.md, padding: space.xxl },
});
