import { useEffect, useState } from 'react';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, router, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { Poppins_400Regular } from '@expo-google-fonts/poppins/400Regular';
import { Poppins_500Medium } from '@expo-google-fonts/poppins/500Medium';
import { Poppins_600SemiBold } from '@expo-google-fonts/poppins/600SemiBold';
import { Poppins_700Bold } from '@expo-google-fonts/poppins/700Bold';
import { AtkinsonHyperlegible_400Regular } from '@expo-google-fonts/atkinson-hyperlegible/400Regular';
import { AtkinsonHyperlegible_700Bold } from '@expo-google-fonts/atkinson-hyperlegible/700Bold';
import { ConvexAuthProvider } from '@convex-dev/auth/react';
import { A11yProvider, PreferenceSync, useA11y } from '@/a11y/preferences';
import { authApi, convex, tokenStorage } from '@/api/client';
import { AuthProvider, useAuth } from '@/auth/AuthProvider';
import { Loading } from '@/components/ui';
import { useNotificationRouting } from '@/lib/notificationRouting';
import { registerIfAllowed } from '@/lib/notifications';
import { hasWelcomed } from '@/lib/welcome';
import { font, useTextStyle, useTheme } from '@/theme';

// Keep the splash screen up until Poppins is ready, so text never jumps from one font to another.
void SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [loaded, failed] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
    AtkinsonHyperlegible_400Regular,
    AtkinsonHyperlegible_700Bold,
  });
  const ready = loaded || !!failed;
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync().catch(() => {});
  }, [ready]);
  if (!ready) return null;

  return (
    <A11yProvider>
      <ConvexAuthProvider client={convex} api={authApi} storage={tokenStorage} ambientSignIns={[]}>
        <AuthProvider>
          <AppTheme>
            <Routes />
          </AppTheme>
        </AuthProvider>
      </ConvexAuthProvider>
    </A11yProvider>
  );
}

function AppTheme({ children }: { children: React.ReactNode }) {
  const t = useTheme();
  const base = t.scheme === 'dark' ? DarkTheme : DefaultTheme;
  return (
    <ThemeProvider
      value={{
        ...base,
        colors: { ...base.colors, primary: t.primary, background: t.canvas, card: t.canvas, text: t.ink, border: t.line },
        fonts: {
          regular: { fontFamily: font.regular, fontWeight: '400' },
          medium: { fontFamily: font.medium, fontWeight: '500' },
          bold: { fontFamily: font.semibold, fontWeight: '600' },
          heavy: { fontFamily: font.bold, fontWeight: '700' },
        },
      }}
    >
      <StatusBar style={t.scheme === 'dark' ? 'light' : 'dark'} />
      {children}
    </ThemeProvider>
  );
}

/** Signed out, everything leads to Sign in; About and Accessibility are open too, when opened from Sign in. */
const openWhenSignedOut = (pathname: string) =>
  pathname === '/sign-in' || ((pathname === '/about' || pathname === '/accessibility') && router.canGoBack());

/** Pages a student can be on before the first-open welcome is done (the welcome itself, and where it leads). */
const openBeforeWelcome = (pathname: string) => pathname === '/welcome' || openWhenSignedOut(pathname);

function Routes() {
  const t = useTheme();
  const text = useTextStyle();
  const { reduceMotion } = useA11y();
  const { status } = useAuth();
  const pathname = usePathname();
  const signedIn = status === 'signed-in';
  useNotificationRouting(signedIn);
  // First open on this phone: the welcome, which also asks for notifications.
  const [welcomed, setWelcomed] = useState<boolean | null>(null);
  useEffect(() => void hasWelcomed().then(setWelcomed), []);
  useEffect(() => {
    if (status !== 'signed-out' || welcomed === null) return;
    if (!welcomed && !openBeforeWelcome(pathname)) router.replace('/welcome' as never);
    else if (welcomed && !openWhenSignedOut(pathname)) router.replace('/sign-in');
  }, [status, pathname, welcomed]);
  // Allowed notifications on the welcome (or earlier)? Connect this phone once signed in, without asking again.
  useEffect(() => {
    if (signedIn) void registerIfAllowed();
  }, [signedIn]);
  if (status === 'loading' || welcomed === null) return <Loading label="Checking your sign-in" />;

  return (
    <>
    {signedIn ? <PreferenceSync /> : null}
    <Stack
      screenOptions={{
        headerBackTitle: 'Back',
        headerShadowVisible: false,
        headerStyle: { backgroundColor: t.canvas },
        headerTintColor: t.primary,
        headerTitleStyle: { ...text({ fontFamily: font.semibold, fontSize: 17 }), color: t.ink } as { fontFamily: string; fontSize: number; color: string },
        contentStyle: { backgroundColor: t.canvas },
        animation: reduceMotion ? 'none' : 'default',
      }}
    >
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="requests/new" options={{ title: 'New request', presentation: 'modal', animation: reduceMotion ? 'none' : undefined }} />
        <Stack.Screen name="requests/[id]" options={{ title: 'Request' }} />
        <Stack.Screen name="assistant" options={{ title: 'Ask a question' }} />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="welcome" options={{ headerShown: false, animation: reduceMotion ? 'none' : 'fade' }} />
        <Stack.Screen name="(auth)/sign-in" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Screen name="about" options={{ title: 'GIV Office' }} />
      <Stack.Screen name="accessibility" options={{ title: 'Accessibility' }} />
    </Stack>
    </>
  );
}
