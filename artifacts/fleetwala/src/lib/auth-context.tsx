import { createContext, useContext, useEffect, useState, useCallback, useRef, type ReactNode } from 'react';
import { useLocation } from 'wouter';
import { useQueryClient } from '@tanstack/react-query';
import type { Session, User } from '@supabase/supabase-js';
import { getSupabase, signOut, supabaseConfigured } from './supabase';
import { resolveUserRoleStatus, type UserRoleStatus } from './repo';

export const SESSION_RESET_EVENT = 'fleetwala:session-reset';

export interface AuthContextValue {
  session: Session | null;
  user: User | null;
  status: 'initializing' | 'authenticated' | 'unauthenticated' | 'error';
  ready: boolean;
  roleResolved: boolean;
  roleError: boolean;
  authError: string | null;
  roleStatus: UserRoleStatus;
  refreshRole: () => Promise<UserRoleStatus>;
  logout: () => Promise<void>;
}

const defaultRoleStatus: UserRoleStatus = {
  role: 'worker',
  onboarded: false,
  isAdmin: false,
  isEmployer: false,
  isWorker: false,
  phoneVerified: false,
  verifiedPhoneMasked: null,
  preproductionAuthorized: true,
};

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [, navigate] = useLocation();
  const queryClient = useQueryClient();
  const [session, setSession] = useState<Session | null>(null);
  const [status, setStatus] = useState<AuthContextValue['status']>(supabaseConfigured ? 'initializing' : 'unauthenticated');
  const [ready, setReady] = useState(!supabaseConfigured);
  const [roleResolved, setRoleResolved] = useState(!supabaseConfigured);
  const [roleError, setRoleError] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [roleStatus, setRoleStatus] = useState<UserRoleStatus>(defaultRoleStatus);
  const lastUserIdRef = useRef<string | null>(null);

  const roleRequest = useRef(0);
  const refreshRole = useCallback(async (): Promise<UserRoleStatus> => {
    const expectedUid = lastUserIdRef.current;
    const request = ++roleRequest.current;
    if (!expectedUid) {
      setRoleResolved(true);
      setRoleError(false);
      return defaultRoleStatus;
    }
    try {
      const res = await resolveUserRoleStatus();
      if (lastUserIdRef.current === expectedUid && request === roleRequest.current) {
        setRoleStatus(res);
        setRoleResolved(true);
        setRoleError(false);
      }
      return res;
    } catch (err: any) {
      console.warn('[AuthProvider] Failed to resolve role status:', err);
      if (lastUserIdRef.current === expectedUid && request === roleRequest.current) {
        setRoleResolved(false);
        setRoleError(true);
      }
      return defaultRoleStatus;
    }
  }, []);

  useEffect(() => {
    const c = getSupabase();
    if (!c) {
      setReady(true);
      setStatus('unauthenticated');
      return;
    }

    let isMounted = true;
    let receivedChange = false;
    let roleTimer: ReturnType<typeof setTimeout> | undefined;

    // Timeout guard: never hang on infinite loading screen, and never misclassify an unresolved session as a worker.
    const timeoutTimer = setTimeout(() => {
      if (!isMounted) return;
      if (lastUserIdRef.current) {
        setRoleResolved(false);
        setRoleError(true);
      } else {
        setStatus('unauthenticated');
        setRoleResolved(true);
      }
      setReady(true);
    }, 12000);

    c.auth.getSession()
      .then(async ({ data, error }) => {
        if (!isMounted || receivedChange) return;
        clearTimeout(timeoutTimer);
        if (error) {
          console.warn('[AuthProvider] getSession error:', error.message);
          setAuthError(error.message);
          setSession(null);
          setRoleResolved(true);
          setRoleError(false);
          setStatus('error');
        } else {
          lastUserIdRef.current = data.session?.user?.id ?? null;
          setSession(data.session);
          setStatus(data.session ? 'authenticated' : 'unauthenticated');
          if (data.session) {
            setRoleResolved(false);
            setRoleError(false);
            await refreshRole();
          } else {
            setRoleResolved(true);
            setRoleError(false);
          }
        }
        if (isMounted && !receivedChange) setReady(true);
      })
      .catch((err) => {
        if (!isMounted || receivedChange) return;
        clearTimeout(timeoutTimer);
        setAuthError(err instanceof Error ? err.message : String(err));
        setSession(null);
        setStatus('unauthenticated');
        setRoleResolved(true);
        setRoleError(false);
        setReady(true);
      });

    // Keep the Supabase listener synchronous. refreshRole calls auth.getUser()
    // and must run after the auth operation has released its lock.
    const { data: authSub } = c.auth.onAuthStateChange((event, s) => {
      if (!isMounted || event === 'INITIAL_SESSION') return;
      receivedChange = true;
      clearTimeout(timeoutTimer);
      clearTimeout(roleTimer);
      const nextUid = s?.user?.id ?? null;
      const previousUid = lastUserIdRef.current;
      const userChanged = previousUid !== nextUid;
      lastUserIdRef.current = nextUid;
      setSession(s);
      setStatus(s ? 'authenticated' : 'unauthenticated');
      setAuthError(null);
      if (!s) {
        setRoleResolved(true);
        setRoleError(false);
        setReady(true);
      } else if (userChanged) {
        setRoleResolved(false);
        setRoleError(false);
        setReady(false);
      }

      if (event === 'SIGNED_OUT' || (previousUid !== null && userChanged)) {
        roleRequest.current++;
        queryClient.clear();
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event(SESSION_RESET_EVENT));
        }
        setRoleStatus(defaultRoleStatus);
      }

      if (s) {
        roleTimer = setTimeout(() => {
          if (!isMounted || lastUserIdRef.current !== nextUid) return;
          void refreshRole().then(() => {
            if (isMounted && lastUserIdRef.current === nextUid) setReady(true);
          });
        }, 0);
      }
    });

    return () => {
      isMounted = false;
      clearTimeout(roleTimer);
      clearTimeout(timeoutTimer);
      authSub?.subscription?.unsubscribe();
    };
  }, [refreshRole, queryClient]);

  const logout = useCallback(async () => {
    lastUserIdRef.current = null;
    queryClient.clear();
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new Event(SESSION_RESET_EVENT));
      if ('serviceWorker' in navigator && navigator.serviceWorker.controller) {
        navigator.serviceWorker.controller.postMessage({ type: 'CLEAR_CACHES' });
      }
      if ('caches' in window) {
        caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))).catch(() => undefined);
      }
    }
    setAuthError(null);
    setSession(null);
    setStatus('unauthenticated');
    setRoleStatus(defaultRoleStatus);
    setRoleResolved(true);
    setRoleError(false);
    await signOut();
    navigate('/download');
  }, [queryClient, navigate]);

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        status,
        ready,
        roleResolved,
        roleError,
        authError,
        roleStatus,
        refreshRole,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
