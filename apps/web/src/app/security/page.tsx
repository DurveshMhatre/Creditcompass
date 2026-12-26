import { redirect } from 'next/navigation';
import { AppShell } from '@/components/AppShell';
import { SecurityPrivacyPanel } from '@/components/SecurityPrivacyPanel';
import { getSupabaseServerClient } from '@/lib/supabase/server';

export const metadata = {
  title: 'Security & Privacy · CreditCompass',
};

export default async function SecurityPage() {
  const supabase = await getSupabaseServerClient();
  let email: string | null = null;

  if (supabase) {
    const { data, error } = await supabase.auth.getClaims();
    const claims = data?.claims;
    if (error || typeof claims?.sub !== 'string') {
      redirect('/sign-in?next=/security');
    }
    email = typeof claims.email === 'string' ? claims.email : null;
  }

  return (
    <AppShell
      title="Security & Privacy"
      subtitle="Protection, authentication and active sessions for your CreditCompass account."
    >
      <SecurityPrivacyPanel email={email} />
    </AppShell>
  );
}
