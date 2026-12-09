import { Platform, useColorScheme, type ViewStyle } from 'react-native';

/*
 * Ability Connect design tokens, matching the web portal (pwd-frontend/src/styles/index.css): Poppins, KNUST green
 * #177455, deep green #0e4a36, crest gold only on dark green. Every text/background pair used here meets WCAG AA
 * contrast (4.5:1) in light and dark mode.
 */

const light = {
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

export type Palette = typeof light;

export function useTheme(): Palette {
  return useColorScheme() === 'dark' ? dark : light;
}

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

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 10, md: 14, lg: 20, xl: 28, pill: 999 } as const;

/** Minimum touch target (Android's 48dp; also above iOS's 44pt). */
export const TOUCH = 48;

/** A soft lift for cards and floating buttons (none in dark mode, where surfaces are lighter instead). */
export function shadow(t: Palette, level: 1 | 2 = 1): ViewStyle {
  if (t === dark) return {};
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
