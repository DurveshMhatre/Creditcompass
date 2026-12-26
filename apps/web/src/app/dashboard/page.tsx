import { redirect } from 'next/navigation';
import { DashboardOverview } from '@/components/DashboardOverview';
import { getSupabaseServerClient } from '@/lib/supabase/server';

export default async function DashboardPage() {
  const supabase = await getSupabaseServerClient();
  let email: string | null = null;

  if (supabase) {
    const { data, error } = await supabase.auth.getClaims();
    const claims = data?.claims;
    if (error || typeof claims?.sub !== 'string') {
      redirect('/sign-in');
    }
    email = typeof claims.email === 'string' ? claims.email : null;
  }

  return <DashboardOverview email={email} />;
}
