import { Platform, StyleSheet, useColorScheme, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import { TEXT_SCALES, useA11y } from '@/a11y/preferences';

/*
 * Ability Connect design tokens, matching the web portal (pwd-frontend/src/styles/index.css): Poppins, KNUST green
 * #177455, deep green #0e4a36, crest gold only on dark green. Every text/background pair used here meets WCAG AA
 * contrast (4.5:1) in light and dark mode.
 */

const light = {
  scheme: 'light' as 'light' | 'dark',
  /** High contrast: borders on every surface, no soft tints. */
  high: false,
  canvas: '#f4f6f5',
  surface: '#ffffff',
  raised: '#ffffff',
  tint: '#eef7f3',
  tintStrong: '#d5ece2',
  ink: '#17201c',
  muted: '#4a5751',
  line: '#e1e7e3',
  lineStrong: '#c4cfc9',
  primary: '#177455',
  onPrimary: '#ffffff',
  brand: '#0e4a36',
  brandDeep: '#0a3727',
  onBrand: '#ffffff',
  onBrandMuted: '#c9e4d8',
  gold: '#f2b33d',
  onGold: '#13251c',
  danger: '#b42318',
  dangerTint: '#fef3f2',
  progress: '#7a5200',
  progressTint: '#fff3d6',
  done: '#116a39',
  doneTint: '#e3f5ea',
  focus: '#f2b33d',
};

const dark: typeof light = {
  scheme: 'dark',
  high: false,
  canvas: '#0d1311',
  surface: '#161e1b',
  raised: '#1d2724',
  tint: '#142a21',
  tintStrong: '#1b3a2d',
  ink: '#eef3f0',
  muted: '#b4c2bb',
  line: '#26322d',
  lineStrong: '#3b4a43',
  primary: '#6fd0aa',
  onPrimary: '#06261a',
  brand: '#0e4a36',
  brandDeep: '#0a3727',
  onBrand: '#ffffff',
  onBrandMuted: '#c9e4d8',
  gold: '#f2b33d',
  onGold: '#13251c',
  danger: '#ff8a80',
  dangerTint: '#2b1513',
  progress: '#f5d58a',
  progressTint: '#3a2f12',
  done: '#8fe0b5',
  doneTint: '#10261c',
  focus: '#f2b33d',
};

/* High contrast, matching the web portal's (pure black and white, strong borders, solid brand colours). */
const lightHigh: typeof light = {
  ...light,
  high: true,
  canvas: '#ffffff',
  surface: '#ffffff',
  raised: '#ffffff',
  tint: '#ffffff',
  tintStrong: '#e0e0e0',
  ink: '#000000',
  muted: '#1a1a1a',
  line: '#000000',
  lineStrong: '#000000',
  primary: '#003d28',
  brand: '#003d28',
  onBrandMuted: '#ffffff',
  danger: '#8a0000',
  dangerTint: '#ffffff',
  progress: '#4d3300',
  progressTint: '#ffffff',
  done: '#003d28',
  doneTint: '#ffffff',
  focus: '#000000',
};

const darkHigh: typeof light = {
  ...dark,
  high: true,
  canvas: '#000000',
  surface: '#000000',
  raised: '#000000',
  tint: '#000000',
  tintStrong: '#333333',
  ink: '#ffffff',
  muted: '#ffffff',
  line: '#ffffff',
  lineStrong: '#ffffff',
  primary: '#7dffc8',
  onPrimary: '#000000',
  brand: '#000000',
  onBrandMuted: '#ffffff',
  gold: '#ffff00',
  onGold: '#000000',
  danger: '#ff9e94',
  dangerTint: '#000000',
  progress: '#ffe08a',
  progressTint: '#000000',
  done: '#7dffc8',
  doneTint: '#000000',
  focus: '#ffff00',
};

export type Palette = typeof light;

/** Light or dark (the student's choice, or the phone's), and normal or high contrast. */
export function useTheme(): Palette {
  const system = useColorScheme();
  const { prefs } = useA11y();
  const isDark = prefs.colorScheme === 'system' ? system === 'dark' : prefs.colorScheme === 'dark';
  if (prefs.contrast === 'high') return isDark ? darkHigh : lightHigh;
  return isDark ? dark : light;
}

/** A visible edge for surfaces in high contrast (normally they're set apart by a soft shadow instead). */
export const edge = (t: Palette): ViewStyle => (t.high ? { borderWidth: 1.5, borderColor: t.line } : {});

/** Poppins, loaded in app/_layout.tsx. Custom fonts on Android need one family per weight, so weights map here. */
export const font = {
  regular: 'Poppins_400Regular',
  medium: 'Poppins_500Medium',
  semibold: 'Poppins_600SemiBold',
  bold: 'Poppins_700Bold',
} as const;

export const fontFor = (weight?: string | number): string => {
  const w = Number(weight ?? 400);
  return w >= 700 ? font.bold : w >= 600 ? font.semibold : w >= 500 ? font.medium : font.regular;
};

/** The easy-read font (Atkinson Hyperlegible, made for low-vision readers). It has two weights. */
const readable: Record<string, string> = {
  [font.regular]: 'AtkinsonHyperlegible_400Regular',
  [font.medium]: 'AtkinsonHyperlegible_700Bold',
  [font.semibold]: 'AtkinsonHyperlegible_700Bold',
  [font.bold]: 'AtkinsonHyperlegible_700Bold',
};

/**
 * Applies the student's text settings to a text style: text size, the easy-read font and wider spacing. Use it for
 * every piece of text (AppText does), so all of the app responds to the Accessibility settings.
 */
export function useTextStyle() {
  const { prefs } = useA11y();
  const scale = TEXT_SCALES[prefs.textScale];
  const easy = prefs.font === 'readable';
  const wide = prefs.spacing === 'wide';
  return (style: StyleProp<TextStyle>): TextStyle => {
    const flat = { ...(StyleSheet.flatten(style) ?? {}) };
    // Custom fonts on Android ignore fontWeight (or fall back to the system font), so a weight picks the family.
    if (flat.fontWeight) {
      flat.fontFamily = fontFor(flat.fontWeight);
      delete flat.fontWeight;
    }
    const family = flat.fontFamily ?? font.regular;
    flat.fontFamily = easy ? (readable[family] ?? family) : family;
    if (flat.fontSize) flat.fontSize = flat.fontSize * scale;
    if (flat.lineHeight) flat.lineHeight = flat.lineHeight * scale * (wide ? 1.3 : 1);
    if (wide) flat.letterSpacing = (flat.letterSpacing ?? 0) + 0.6;
    return flat;
  };
}

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 } as const;

/** Minimum touch target (Android's 48dp; also above iOS's 44pt). */
export const TOUCH = 48;

/** A soft lift for cards and floating buttons (none in dark mode, where surfaces are lighter instead; a border in high contrast). */
export function shadow(t: Palette, level: 1 | 2 = 1): ViewStyle {
  if (t.scheme === 'dark' || t.high) return edge(t);
  return Platform.select<ViewStyle>({
    android: { elevation: level === 1 ? 1 : 6 },
    default: {
      shadowColor: '#0e2a1f',
      shadowOpacity: level === 1 ? 0.06 : 0.16,
      shadowRadius: level === 1 ? 8 : 16,
      shadowOffset: { width: 0, height: level === 1 ? 2 : 6 },
    },
  })!;
}
