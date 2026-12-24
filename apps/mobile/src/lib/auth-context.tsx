import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import * as SecureStore from 'expo-secure-store';
import type { Session, User } from '@supabase/supabase-js';
import { getSupabaseMobileClient } from './supabase';

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  loading: boolean;
  configured: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  session: null,
  user: null,
  loading: true,
  configured: false,
  signOut: async () => undefined,
});

async function verifySecureStorage(): Promise<void> {
  if (!(await SecureStore.isAvailableAsync())) {
    throw new Error('Secure storage is unavailable');
  }
  const key = `cc-storage-check-${Date.now().toString(36)}`;
  const marker = 'creditcompass-secure-storage-ok';
  try {
    await SecureStore.setItemAsync(key, marker);
    if ((await SecureStore.getItemAsync(key)) !== marker) {
      throw new Error('Secure storage verification failed');
    }
  } finally {
    await SecureStore.deleteItemAsync(key).catch(() => undefined);
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const supabase = getSupabaseMobileClient();
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(Boolean(supabase));

  useEffect(() => {
    if (!supabase) {
      setLoading(false);
      setSession(null);
      return;
    }

    let mounted = true;
    void (async () => {
      try {
        await verifySecureStorage();
        const { data, error } = await supabase.auth.getSession();
        if (error) throw error;
        if (mounted) setSession(data.session ?? null);
      } catch {
        // Fail closed only when secure storage itself is broken; never fall back
        // to unencrypted storage or log access/session data. Transient errors
        // (for example offline refresh) must NOT destroy the stored session —
        // leave it untouched so the next foreground/launch can restore it.
        if (!(await SecureStore.isAvailableAsync().catch(() => false))) {
          await supabase.auth.signOut({ scope: 'local' }).catch(() => undefined);
        }
        if (mounted) setSession(null);
      } finally {
        if (mounted) setLoading(false);
      }
    })();

    const { data: listener } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession ?? null);
    });

    return () => {
      mounted = false;
      listener.subscription.unsubscribe();
    };
  }, [supabase]);

  async function signOut() {
    await supabase?.auth.signOut({ scope: 'local' });
    setSession(null);
  }

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        loading,
        configured: Boolean(supabase),
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
