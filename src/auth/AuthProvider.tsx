import { createContext, useCallback, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useConvexAuth } from 'convex/react';
import { useAuthActions } from '@convex-dev/auth/react';
import { useSignInWithUsernamePassword } from '@convex-dev/auth/methods/username-password/react';
import { ApiError, convex, fn } from '@/api/client';
import { useLive } from '@/api/live';
import type { StudentRecord } from '@/api/schema';
import { turnOffOnThisDevice } from '@/lib/notifications';

/*
 * Sign-in, on Convex Auth (the same accounts as the student web portal). Students sign in with their Student ID and
 * password today. KNUST single sign-on: add a "Sign in with KNUST" button that starts the SSO method's sign-in (see
 * pwd-giv-backend/convex/auth.ts); the provider adopts the session the same way and nothing else changes.
 */

type AuthState = {
  student: StudentRecord | null;
  status: 'loading' | 'signed-in' | 'signed-out';
  login: (studentId: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);
const BAD_LOGIN = 'That Student ID and password do not match. Check them and try again.';

export function AuthProvider({ children }: { children: ReactNode }) {
  const { isLoading, isAuthenticated } = useConvexAuth();
  const { signOut } = useAuthActions();
  const { signIn } = useSignInWithUsernamePassword({ signInWithUsernamePassword: fn.signIn });

  // Live: if the session ends (or the account isn't a student account), this errors and we sign out.
  const me = useLive(fn.me, isAuthenticated ? {} : null);
  const student = isAuthenticated ? (me.data?.student ?? null) : null;
  useEffect(() => {
    if (isAuthenticated && me.error?.status === 401) void signOut();
  }, [isAuthenticated, me.error, signOut]);

  const login = useCallback(
    async (studentId: string, password: string) => {
      const result = await signIn({ username: studentId, password });
      if (result.status !== 'complete') {
        const e = result.userError;
        if (e.error === 'RATE_LIMITED') {
          const minutes = Math.max(1, Math.ceil(e.retryAfterMs / 60_000));
          throw new ApiError(`Too many sign-in attempts. Please wait ${minutes} minute${minutes === 1 ? '' : 's'} and try again.`, 429);
        }
        if (e.error === 'OTHER_ERROR') throw new ApiError("We couldn't reach the server. Check your internet connection and try again.", 0);
        throw new ApiError(BAD_LOGIN, 401);
      }
      try {
        await convex.query(fn.me, {});
      } catch {
        await signOut();
        throw new ApiError(BAD_LOGIN, 401);
      }
    },
    [signIn, signOut],
  );

  const logout = useCallback(async () => {
    // Stop this phone getting this student's notifications, then end the session on the server.
    await turnOffOnThisDevice().catch(() => {});
    await signOut();
  }, [signOut]);

  const status: AuthState['status'] =
    isLoading || (isAuthenticated && !student && !me.error) ? 'loading' : isAuthenticated && student ? 'signed-in' : 'signed-out';

  const value = useMemo(() => ({ student, status, login, logout }), [student, status, login, logout]);
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>');
  return ctx;
}
