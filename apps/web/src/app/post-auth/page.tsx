'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createWebApiClient } from '@/lib/api';
import { getSafeInternalPath } from '@/lib/safe-route';
import { getSupabaseBrowserClient } from '@/lib/supabase/client';

/**
 * Automatic post-auth gate: sends new users to distraction-free `/onboarding`,
 * and returning users to their validated `next` destination or `/dashboard`.
 */
export default function PostAuthPage() {
  const router = useRouter();
  const [status, setStatus] = useState('Setting up your workspace…');

  useEffect(() => {
    let active = true;
    async function route() {
      const requestedNext = getSafeInternalPath(new URLSearchParams(window.location.search).get('next'));
      const destination = requestedNext ?? '/dashboard';

      const supabase = getSupabaseBrowserClient();
      if (!supabase) {
        router.replace(destination);
        return;
      }

      const { data } = await supabase.auth.getSession();
      const session = data.session;
      if (!session) {
        router.replace('/sign-in');
        return;
      }

      const { data: mfaLevel, error: mfaError } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (mfaError) {
        if (!active) return;
        setStatus('Unable to verify two-factor status. Redirecting…');
        router.replace(destination);
        return;
      }
      if (mfaLevel?.nextLevel === 'aal2' && mfaLevel.currentLevel !== 'aal2') {
        if (!active) return;
        router.replace(`/mfa?next=${encodeURIComponent(requestedNext ?? '/dashboard')}`);
        return;
      }

      const client = createWebApiClient({
        getAccessToken: () => session.access_token,
      });

      try {
        const fullName =
          typeof session.user.user_metadata?.full_name === 'string'
            ? session.user.user_metadata.full_name
            : undefined;
        const profile = await client.bootstrapProfile(fullName ? { displayName: fullName } : undefined);
        if (!active) return;
        router.replace(profile.onboardingCompletedAt ? destination : '/onboarding');
      } catch {
        if (!active) return;
        setStatus('Redirecting to dashboard…');
        router.replace(destination);
      }
    }
    void route();
    return () => {
      active = false;
    };
  }, [router]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background">
      <div className="glass border border-border rounded-lg px-lg py-md flex items-center gap-sm">
        <span className="material-symbols-outlined text-[20px] text-secondary animate-spin" aria-hidden="true">
          progress_activity
        </span>
        <span className="font-body text-body-md text-on-surface-variant">{status}</span>
      </div>
    </div>
  );
}
