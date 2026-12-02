import { useColorScheme } from 'react-native';

/*
 * Ability Connect colours, matching the web portal (KNUST green, crest gold only on dark green).
 * Every text/background pair used here meets WCAG AA contrast (4.5:1) in both light and dark mode.
 */

const light = {
  canvas: '#f6f8f6',
  surface: '#ffffff',
  tint: '#e6f2ec',
  ink: '#17201c',
  muted: '#55645c',
  line: '#d5ded9',
  primary: '#177455',
  onPrimary: '#ffffff',
  brand: '#0e4a36',
  onBrand: '#ffffff',
  gold: '#f2b33d',
  danger: '#b42318',
  dangerTint: '#fdecea',
  progress: '#7a5200',
  progressTint: '#fff3d6',
  done: '#116a39',
  doneTint: '#dff3e7',
  focus: '#f2b33d',
};

const dark: typeof light = {
  canvas: '#0f1513',
  surface: '#18201d',
  tint: '#16302a',
  ink: '#eef3f0',
  muted: '#b4c2bb',
  line: '#34423c',
  primary: '#6fd0aa',
  onPrimary: '#06261a',
  brand: '#0e4a36',
  onBrand: '#ffffff',
  gold: '#f2b33d',
  danger: '#ffb4ab',
  dangerTint: '#3a1a17',
  progress: '#f5d58a',
  progressTint: '#3a2f12',
  done: '#8fe0b5',
  doneTint: '#143022',
  focus: '#f2b33d',
};

export type Palette = typeof light;

export function useTheme(): Palette {
  return useColorScheme() === 'dark' ? dark : light;
}

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { sm: 8, md: 12, lg: 16, xl: 24 } as const;

/** Minimum touch target (Android's 48dp; also above iOS's 44pt). */
export const TOUCH = 48;
