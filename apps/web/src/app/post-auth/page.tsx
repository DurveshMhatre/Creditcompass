'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createApiClient } from '@creditcompass/api-client';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://127.0.0.1:4000';

/**
 * Automatic post-auth gate: sends new users to distraction-free `/onboarding`,
 * and returning users directly to `/dashboard`.
 */
export default function PostAuthPage() {
  const router = useRouter();
  const [status, setStatus] = useState('Setting up your workspace…');

  useEffect(() => {
    let active = true;
    async function route() {
      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        router.replace('/dashboard');
        return;
      }

      const { data } = await supabase.auth.getSession();
      const session = data.session;
      if (!session) {
        router.replace('/sign-in');
        return;
      }

      const client = createApiClient({
        baseUrl: API_BASE_URL,
        timeoutMs: 10_000,
        getAccessToken: () => session.access_token,
      });

      try {
        const fullName =
          typeof session.user.user_metadata?.full_name === 'string'
            ? session.user.user_metadata.full_name
            : undefined;
        const profile = await client.bootstrapProfile(fullName ? { displayName: fullName } : undefined);
        if (!active) return;
        router.replace(profile.onboardingCompletedAt ? '/dashboard' : '/onboarding');
      } catch {
        if (!active) return;
        setStatus('Redirecting to dashboard…');
        router.replace('/dashboard');
      }
    }
    void route();
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="bg-surface border border-border rounded-lg px-lg py-md flex items-center gap-sm">
        <span className="material-symbols-outlined text-[20px] text-secondary animate-spin" aria-hidden="true">
          progress_activity
        </span>
        <span className="font-body text-body-md text-on-surface-variant">{status}</span>
      </div>
    </div>
  );
}
