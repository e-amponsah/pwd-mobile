import { useEffect, useState } from 'react';
import { useColorScheme } from 'react-native';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, router, usePathname } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { Poppins_400Regular } from '@expo-google-fonts/poppins/400Regular';
import { Poppins_500Medium } from '@expo-google-fonts/poppins/500Medium';
import { Poppins_600SemiBold } from '@expo-google-fonts/poppins/600SemiBold';
import { Poppins_700Bold } from '@expo-google-fonts/poppins/700Bold';
import { ConvexAuthProvider } from '@convex-dev/auth/react';
import { authApi, convex, tokenStorage } from '@/api/client';
import { AuthProvider, useAuth } from '@/auth/AuthProvider';
import { Loading } from '@/components/ui';
import { useNotificationRouting } from '@/lib/notificationRouting';
import { registerIfAllowed } from '@/lib/notifications';
import { hasWelcomed } from '@/lib/welcome';
import { font, useTheme } from '@/theme';

// Keep the splash screen up until Poppins is ready, so text never jumps from one font to another.
void SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const [loaded, failed] = useFonts({ Poppins_400Regular, Poppins_500Medium, Poppins_600SemiBold, Poppins_700Bold });
  const ready = loaded || !!failed;
  useEffect(() => {
    if (ready) void SplashScreen.hideAsync().catch(() => {});
  }, [ready]);
  if (!ready) return null;

  return (
    <ConvexAuthProvider client={convex} api={authApi} storage={tokenStorage} ambientSignIns={[]}>
      <AuthProvider>
        <AppTheme>
          <Routes />
        </AppTheme>
      </AuthProvider>
    </ConvexAuthProvider>
  );
}

function AppTheme({ children }: { children: React.ReactNode }) {
  const scheme = useColorScheme();
  const t = useTheme();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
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
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      {children}
    </ThemeProvider>
  );
}

/** Signed out, everything leads to Sign in; About is open too, when opened from Sign in. */
const openWhenSignedOut = (pathname: string) => pathname === '/sign-in' || (pathname === '/about' && router.canGoBack());

/** Pages a student can be on before the first-open welcome is done (the welcome itself, and where it leads). */
const openBeforeWelcome = (pathname: string) => pathname === '/welcome' || openWhenSignedOut(pathname);

function Routes() {
  const t = useTheme();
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
    <Stack
      screenOptions={{
        headerBackTitle: 'Back',
        headerShadowVisible: false,
        headerStyle: { backgroundColor: t.canvas },
        headerTintColor: t.primary,
        headerTitleStyle: { fontFamily: font.semibold, fontSize: 17, color: t.ink },
        contentStyle: { backgroundColor: t.canvas },
      }}
    >
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="requests/new" options={{ title: 'New request', presentation: 'modal' }} />
        <Stack.Screen name="requests/[id]" options={{ title: 'Request' }} />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="welcome" options={{ headerShown: false, animation: 'fade' }} />
        <Stack.Screen name="(auth)/sign-in" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Screen name="about" options={{ title: 'GIV Office' }} />
    </Stack>
  );
}
