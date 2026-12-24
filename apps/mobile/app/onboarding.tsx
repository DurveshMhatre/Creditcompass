import { useCallback, useEffect, useRef } from 'react';
import { Redirect, useRouter } from 'expo-router';
import { LoadingState, Screen } from '../src/components/stitch';
import { useMobileApiClient } from '../src/lib/api';
import { useAuth } from '../src/lib/auth-context';

/**
 * Compatibility coordinator for legacy `/onboarding` deep links. Routes to the
 * correct discrete Stitch onboarding step while preserving existing state.
 */
export default function OnboardingScreen() {
  const router = useRouter();
  const { session, loading } = useAuth();
  const client = useMobileApiClient();
  const loadSeq = useRef(0);

  const load = useCallback(async () => {
    if (!session) return;
    const seq = ++loadSeq.current;
    try {
      const state = await client.getOnboarding();
      if (seq !== loadSeq.current) return;
      if (state.completedAt) {
        router.replace('/dashboard');
      } else if (state.goals.length === 0) {
        router.replace('/onboarding-intro');
      } else if (!state.creditSituation) {
        router.replace('/onboarding-profile');
      } else {
        router.replace('/onboarding-complete');
      }
    } catch {
      if (seq === loadSeq.current) router.replace('/onboarding-intro');
    }
  }, [client, router, session]);

  useEffect(() => {
    void load();
  }, [load]);

  if (loading) {
    return (
      <Screen scroll={false} contentStyle={{ justifyContent: 'center' }}>
        <LoadingState label="Preparing onboarding…" skeleton={false} />
      </Screen>
    );
  }
  if (!session) return <Redirect href="/sign-in" />;
  return (
    <Screen scroll={false} contentStyle={{ justifyContent: 'center' }}>
      <LoadingState label="Preparing onboarding…" skeleton={false} />
    </Screen>
  );
}
