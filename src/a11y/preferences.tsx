import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { AccessibilityInfo } from 'react-native';
import { api, tokenStorage } from '@/api/client';

/*
 * Accessibility settings, the same ones (same names and values) as the web portal's Accessibility panel
 * (pwd-frontend/src/a11y/preferences.tsx). Saved on the phone, and to the student's account once they sign in, so
 * a student who needs large text or high contrast gets it on the phone and on the web without setting it twice.
 */
export type A11yPrefs = {
  textScale: '0' | '1' | '2' | '3';
  /** 'system' follows the phone's light/dark setting. */
  colorScheme: 'system' | 'light' | 'dark';
  contrast: 'normal' | 'high';
  font: 'default' | 'readable';
  spacing: 'normal' | 'wide';
  links: 'default' | 'underline';
  motion: 'normal' | 'reduce';
};

const STORAGE_KEY = 'ac.a11y';
/** Set when the student changes a setting on this phone; cleared once the account has it. */
const CHANGED_KEY = 'ac.a11y.changed';

const ALLOWED: { [K in keyof A11yPrefs]: readonly A11yPrefs[K][] } = {
  textScale: ['0', '1', '2', '3'],
  colorScheme: ['system', 'light', 'dark'],
  contrast: ['normal', 'high'],
  font: ['default', 'readable'],
  spacing: ['normal', 'wide'],
  links: ['default', 'underline'],
  motion: ['normal', 'reduce'],
};

export const DEFAULTS: A11yPrefs = {
  textScale: '0',
  colorScheme: 'system',
  contrast: 'normal',
  font: 'default',
  spacing: 'normal',
  links: 'default',
  motion: 'normal',
};

/** Keep only known keys with valid values (settings saved by the web portal may hold others). */
function sanitize(input: unknown): Partial<A11yPrefs> {
  const out: Partial<Record<keyof A11yPrefs, string>> = {};
  if (input && typeof input === 'object') {
    for (const key of Object.keys(ALLOWED) as (keyof A11yPrefs)[]) {
      const v = (input as Record<string, unknown>)[key];
      if (typeof v === 'string' && (ALLOWED[key] as readonly string[]).includes(v)) out[key] = v;
    }
  }
  return out as Partial<A11yPrefs>;
}

/** How much bigger text is at each size, on top of the phone's own font size setting. */
export const TEXT_SCALES = { '0': 1, '1': 1.125, '2': 1.25, '3': 1.5 } as const;

type Ctx = {
  prefs: A11yPrefs;
  /** Reduce motion: the student's choice here, or the phone's own "remove animations" setting. */
  reduceMotion: boolean;
  set: <K extends keyof A11yPrefs>(key: K, value: A11yPrefs[K]) => void;
  replace: (saved: Partial<A11yPrefs>) => void;
  reset: () => void;
};

const A11yContext = createContext<Ctx | null>(null);

const persist = (prefs: A11yPrefs, changedHere: boolean) => {
  void Promise.resolve(tokenStorage.setItem(STORAGE_KEY, JSON.stringify(prefs))).catch(() => {});
  if (changedHere) void Promise.resolve(tokenStorage.setItem(CHANGED_KEY, '1')).catch(() => {});
};

export function A11yProvider({ children }: { children: ReactNode }) {
  const [prefs, setPrefs] = useState<A11yPrefs | null>(null);
  const [osReduceMotion, setOsReduceMotion] = useState(false);

  useEffect(() => {
    void (async () => {
      let saved: Partial<A11yPrefs> = {};
      try {
        saved = sanitize(JSON.parse((await tokenStorage.getItem(STORAGE_KEY)) ?? '{}'));
      } catch {
        // Start from the defaults.
      }
      setPrefs({ ...DEFAULTS, ...saved });
    })();
    void AccessibilityInfo.isReduceMotionEnabled().then(setOsReduceMotion).catch(() => {});
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setOsReduceMotion);
    return () => sub.remove();
  }, []);

  const set = useCallback<Ctx['set']>((key, value) => {
    setPrefs((prev) => {
      const next = { ...(prev ?? DEFAULTS), [key]: value };
      persist(next, true);
      return next;
    });
  }, []);

  const replace = useCallback((saved: Partial<A11yPrefs>) => {
    setPrefs((prev) => {
      const next = { ...(prev ?? DEFAULTS), ...sanitize(saved) };
      persist(next, false);
      return next;
    });
  }, []);

  const reset = useCallback(() => {
    persist(DEFAULTS, true);
    setPrefs(DEFAULTS);
  }, []);

  const value = useMemo(
    () => (prefs ? { prefs, reduceMotion: prefs.motion === 'reduce' || osReduceMotion, set, replace, reset } : null),
    [prefs, osReduceMotion, set, replace, reset],
  );
  // Wait for the saved settings (a moment) so large text or high contrast never flashes in late.
  if (!value) return null;
  return <A11yContext.Provider value={value}>{children}</A11yContext.Provider>;
}

export function useA11y() {
  const ctx = useContext(A11yContext);
  if (!ctx) throw new Error('useA11y must be used inside <A11yProvider>');
  return ctx;
}

/**
 * While a student is signed in, keeps their settings in their account (shared with the web portal).
 * On sign-in: if the student changed settings on this phone (for example large text, so they could read the sign-in
 * screen), those win and are saved to the account. If not, the account's settings apply here.
 * After that, each change is saved.
 */
export function PreferenceSync() {
  const { prefs, replace } = useA11y();
  const loaded = useRef(false);
  const lastSent = useRef('');

  const save = (p: A11yPrefs) =>
    api
      .savePreferences(p)
      .then(() => void Promise.resolve(tokenStorage.removeItem(CHANGED_KEY)).catch(() => {}))
      .catch(() => {
        // Offline: the phone keeps them (still marked as changed); the next sign-in or change saves them.
      });

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const changedHere = (await tokenStorage.getItem(CHANGED_KEY)) === '1';
        const { preferences } = await api.getPreferences();
        if (cancelled) return;
        const fromAccount = sanitize(preferences ?? {});
        if (!changedHere && Object.keys(fromAccount).length) {
          lastSent.current = JSON.stringify({ ...prefs, ...fromAccount });
          replace(fromAccount);
        } else {
          lastSent.current = JSON.stringify(prefs);
          void save(prefs);
        }
      } catch {
        // Offline: keep this phone's settings.
      } finally {
        loaded.current = true;
      }
    })();
    return () => {
      cancelled = true;
    };
    // Once per sign-in.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!loaded.current) return;
    const body = JSON.stringify(prefs);
    if (body === lastSent.current) return;
    const t = setTimeout(() => {
      lastSent.current = body;
      void save(prefs);
    }, 800);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [prefs]);

  return null;
}
