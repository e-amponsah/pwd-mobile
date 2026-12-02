import { useEffect } from 'react';
import { useColorScheme } from 'react-native';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, router, usePathname } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { ConvexAuthProvider } from '@convex-dev/auth/react';
import { authApi, convex, tokenStorage } from '@/api/client';
import { AuthProvider, useAuth } from '@/auth/AuthProvider';
import { Loading } from '@/components/ui';
import { useNotificationRouting } from '@/lib/notificationRouting';
import { useTheme } from '@/theme';

export default function RootLayout() {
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
    <ThemeProvider value={{ ...base, colors: { ...base.colors, primary: t.primary, background: t.canvas, card: t.surface, text: t.ink, border: t.line } }}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      {children}
    </ThemeProvider>
  );
}

/** Signed out, everything leads to Sign in; About is open too, when opened from Sign in. */
const openWhenSignedOut = (pathname: string) => pathname === '/sign-in' || (pathname === '/about' && router.canGoBack());

function Routes() {
  const { status } = useAuth();
  const pathname = usePathname();
  const signedIn = status === 'signed-in';
  useNotificationRouting(signedIn);
  useEffect(() => {
    if (status === 'signed-out' && !openWhenSignedOut(pathname)) router.replace('/sign-in');
  }, [status, pathname]);
  if (status === 'loading') return <Loading label="Checking your sign-in" />;

  return (
    <Stack screenOptions={{ headerBackTitle: 'Back', headerTitleStyle: { fontWeight: '600' } }}>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="requests/new" options={{ title: 'New request', presentation: 'modal' }} />
        <Stack.Screen name="requests/[id]" options={{ title: 'Support request' }} />
      </Stack.Protected>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="(auth)/sign-in" options={{ headerShown: false }} />
      </Stack.Protected>
      <Stack.Screen name="about" options={{ title: 'About the GIV Office' }} />
    </Stack>
  );
}
